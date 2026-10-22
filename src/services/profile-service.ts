import { ComprehensiveAlumniRecord } from '../data/mock-dataset';
import { AlumniProfile, EmploymentHistory } from '../types/database.types';
import { isValidUUID } from '../lib/uuid';
import { organizationService } from './organization-service';
import { PublicDirectoryStats, supabaseDataService } from './supabase-data-service';
import { getStudentSession, MEMBER_ACCESS_KEY, SESSION_STORAGE_KEY } from '../lib/session';
import { SUPERADMIN_PATH } from '../lib/router';

function isAdminArea(): boolean {
  return typeof window !== 'undefined' && window.location.pathname.startsWith(SUPERADMIN_PATH);
}

export interface DirectoryFilterParams {
  query?: string;
  batchId?: string;
  organizationId?: string;
  industryId?: string;
  city?: string;
  country?: string;
  hasEmployment?: boolean;
}

// Only public records (no phone or email) are cached. Member records stay in memory.
const STORAGE_KEY = 'iba_alumni_public_records_v5';
// Older caches held full records (career, bio, socials) or student-ID URL keys.
const RETIRED_STORAGE_KEYS = ['iba_alumni_dynamic_records_v2', 'iba_alumni_dynamic_records_v3', 'iba_alumni_public_records_v4'];
// A sync this recent is reused instead of reloading every record when another page mounts.
const SYNC_FRESH_MS = 5000;

/** In the role now: marked current, or no end date. */
export function isCurrentRole(employment: EmploymentHistory): boolean {
  return employment.is_current || !employment.end_date;
}

export interface RoleHolder {
  profile: AlumniProfile;
  /** This person's employment records linked to the role. */
  roles: EmploymentHistory[];
  isCurrent: boolean;
}

export interface RoleSummary {
  slug: string;
  name: string;
  total: number;
  current: number;
}

/** Where the loaded records came from: the public view, the members RPC, or an admin's table read. */
export type DirectoryAccessMode = 'public' | 'member' | 'admin';

class ProfileService {
  /** Approved (verified) profiles. Everything career-related reads only these. */
  private records: ComprehensiveAlumniRecord[] = [];
  /** Roster names with no approved profile yet: name and batch only. */
  private roster: ComprehensiveAlumniRecord[] = [];
  private mode: DirectoryAccessMode = 'public';
  private memberProfileId: string | null = null;
  private publicStats: PublicDirectoryStats | null = null;
  private syncSeq = 0;
  /** The sync in flight and the session it loads for; callers that ask meanwhile share it. */
  private inflight: { key: string; promise: Promise<void> } | null = null;
  /** When the last sync finished, so pages that mount right after it don't load everything again. */
  private lastSync: { key: string; at: number } | null = null;
  /** Student session whose member check finished on this page load ('' = logged out). */
  private checkedSessionKey: string | null = null;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.initRecords();
  }

  private initRecords() {
    // 1. Hydrate from the public cache. Only rows that exist in Supabase (UUID ids) are kept.
    try {
      if (typeof localStorage !== 'undefined') {
        RETIRED_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const parsed = (JSON.parse(cached) as ComprehensiveAlumniRecord[])
            .filter((record) => isValidUUID(record.profile?.id ?? ''));
          this.records = parsed.filter((record) => record.profile.is_verified !== false);
          this.roster = parsed.filter((record) => record.profile.is_verified === false);
        }
      }
    } catch (e) {
      console.warn('[ProfileService] Could not parse cached records:', e);
    }

    // 2. Reload whenever a student logs in or out (here or in another tab).
    if (typeof window !== 'undefined') {
      window.addEventListener('iba-session', () => void this.syncFromSupabase());
      window.addEventListener('storage', (event) => {
        if (event.key === null || event.key === SESSION_STORAGE_KEY) void this.syncFromSupabase();
      });
    }

    // 3. Hydrate from Supabase PostgreSQL if configured
    if (supabaseDataService.isConnected()) {
      this.syncFromSupabase();
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach(fn => fn());
    if (this.mode !== 'public') return;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.records, ...this.roster]));
      }
    } catch (e) {
      console.warn('[ProfileService] Local storage write failed:', e);
    }
  }

  private sameRecords(left: ComprehensiveAlumniRecord[], right: ComprehensiveAlumniRecord[]): boolean {
    if (left.length !== right.length) return false;
    return left.every((record, index) => {
      const other = right[index];
      return record.profile.id === other.profile.id
        && record.profile.slug === other.profile.slug
        && record.profile.official_name === other.profile.official_name
        && record.profile.batch_id === other.profile.batch_id
        && record.profile.district === other.profile.district
        && record.profile.updated_at === other.profile.updated_at
        && record.employment.length === other.employment.length
        && record.education.length === other.education.length
        && record.socials.length === other.socials.length
        && record.activities.length === other.activities.length;
    });
  }

  /** Identifies the logged-in student for the member check; '' when logged out. */
  private studentSessionKey(): string {
    const session = getStudentSession();
    return session?.studentId && session.phone ? `${session.studentId}|${session.phone}` : '';
  }

  /** Remembers whether this profile passed the member check, so the next page load can render right away. */
  private rememberMemberAccess(profileId: string | null) {
    try {
      if (profileId) localStorage.setItem(MEMBER_ACCESS_KEY, profileId);
      else localStorage.removeItem(MEMBER_ACCESS_KEY);
    } catch {
      // Storage blocked: the page waits for the check instead.
    }
  }

  /** True when this profile passed the member check on an earlier page load. */
  public wasApprovedMember(profileId: string): boolean {
    try {
      return localStorage.getItem(MEMBER_ACCESS_KEY) === profileId;
    } catch {
      return false;
    }
  }

  /** A student is logged in but this page load's member check hasn't answered yet. */
  public isCheckingMemberAccess(): boolean {
    if (!supabaseDataService.isConnected()) return false;
    const key = this.studentSessionKey();
    return key !== '' && this.checkedSessionKey !== key;
  }

  /**
   * Loads the records this browser may see: full records for an approved member
   * (student ID + phone checked by the database) or a signed-in admin, otherwise
   * the public view plus homepage counts.
   *
   * A page mounts several components that each ask for a sync; they share the one
   * in flight, and one that finished in the last few seconds counts as fresh.
   * Pass force after a write so the reload starts after it.
   */
  public syncFromSupabase(options: { force?: boolean } = {}): Promise<void> {
    if (!supabaseDataService.isConnected()) return Promise.resolve();
    const key = `${isAdminArea() ? 'admin' : 'site'}|${this.studentSessionKey()}`;
    if (!options.force) {
      if (this.inflight?.key === key) return this.inflight.promise;
      if (this.lastSync?.key === key && Date.now() - this.lastSync.at < SYNC_FRESH_MS) return Promise.resolve();
    }

    const promise = this.loadFromSupabase().finally(() => {
      if (this.inflight?.promise !== promise) return;
      this.inflight = null;
      this.lastSync = { key, at: Date.now() };
    });
    this.inflight = { key, promise };
    return promise;
  }

  private async loadFromSupabase(): Promise<void> {
    const seq = ++this.syncSeq;
    const session = getStudentSession();
    const studentKey = this.studentSessionKey();

    try {
      let mode: DirectoryAccessMode = 'public';
      let memberProfileId: string | null = null;
      let remote: { ok: boolean; data: ComprehensiveAlumniRecord[] } = { ok: false, data: [] };
      let roster: ComprehensiveAlumniRecord[] = [];
      let stats: PublicDirectoryStats | null = null;

      // Every path needs the roster names, so fetch them alongside the member check.
      const publicProfilesRequest = supabaseDataService.fetchPublicProfiles();

      if (session && studentKey) {
        remote = await supabaseDataService.fetchMemberProfiles(session.studentId, session.phone);
        if (remote.ok) {
          mode = 'member';
          memberProfileId = session.profileId;
        }
      }
      // An admin login only counts inside the admin area. On the main site an admin
      // is a visitor unless they also log in as an alumnus.
      if (!remote.ok && isAdminArea() && await supabaseDataService.hasAuthSession()) {
        remote = await supabaseDataService.fetchAllProfiles();
        if (remote.ok) mode = 'admin';
      }
      if (!remote.ok) {
        // Public visitors: full profiles without phone or email, plus the roster names.
        const [fullRemote, publicRemote, publicStats] = await Promise.all([
          supabaseDataService.fetchPublicFullProfiles(),
          publicProfilesRequest,
          supabaseDataService.fetchPublicStats(),
        ]);
        stats = publicStats.data;
        roster = publicRemote.data.filter((record) => record.profile.is_verified === false);
        remote = fullRemote.ok
          ? fullRemote
          : { ok: publicRemote.ok, data: publicRemote.data.filter((record) => record.profile.is_verified !== false) };
      } else if (remote.ok) {
        // Members and admins get full records; roster-only names come from the public view.
        const publicRemote = await publicProfilesRequest;
        roster = publicRemote.ok
          ? publicRemote.data.filter((record) => record.profile.is_verified === false)
          : this.roster;
      }
      if (seq !== this.syncSeq) return;

      // The member check has answered for this session, even if the records failed to load.
      const checkChanged = this.checkedSessionKey !== studentKey;
      this.checkedSessionKey = studentKey;
      if (studentKey) this.rememberMemberAccess(memberProfileId);
      if (!remote.ok) {
        if (checkChanged) this.notify();
        return;
      }

      // Supabase is the source of truth. Browser-only rows are never shown.
      const next = remote.data;
      const modeChanged = mode !== this.mode || memberProfileId !== this.memberProfileId;
      const statsChanged = JSON.stringify(stats) !== JSON.stringify(this.publicStats);
      this.mode = mode;
      this.memberProfileId = memberProfileId;
      this.publicStats = stats;
      if (!checkChanged && !modeChanged && !statsChanged && this.sameRecords(this.records, next) && this.sameRecords(this.roster, roster)) return;

      this.records = next;
      this.roster = roster;
      this.notify();
    } catch (err) {
      console.warn('[ProfileService] Supabase sync error:', err);
      // Stop waiting on the check; the gate falls back to what the database last said.
      if (seq === this.syncSeq && this.checkedSessionKey !== studentKey) {
        this.checkedSessionKey = studentKey;
        this.notify();
      }
    }
  }

  public getAccessMode(): DirectoryAccessMode {
    return this.mode;
  }

  /** True once the members RPC has accepted this logged-in student (their own profile is approved). */
  public hasMemberAccess(profileId: string): boolean {
    return this.mode === 'member' && this.memberProfileId === profileId;
  }

  /**
   * Alumni count for a company. Public visitors get the count from
   * public_directory_stats because their records carry no employment.
   */
  public getAlumniCountByOrganization(orgId: string): number {
    if (this.mode === 'public') return this.publicStats?.alumniByCompany[orgId] ?? 0;
    return this.getAlumniByOrganization(orgId).length;
  }

  /** Homepage counts; only loaded for public visitors. */
  public getPublicStats(): PublicDirectoryStats | null {
    return this.mode === 'public' ? this.publicStats : null;
  }

  private isPublicProfile(profile: AlumniProfile): boolean {
    return profile.is_directory_visible && profile.profile_status === 'published';
  }

  /** Approved profiles only. Counts, analytics and company pages use this. */
  public getAllProfiles(): AlumniProfile[] {
    return this.records
      .map(r => this.sanitizePublicProfile(r.profile))
      .filter(p => this.isPublicProfile(p));
  }

  /** Roster names that have no approved profile yet (name and batch only). */
  public getRosterProfiles(): AlumniProfile[] {
    return this.roster.map(r => r.profile);
  }

  /** Everyone the directory lists: approved profiles first, then roster-only names. */
  public getDirectoryProfiles(): AlumniProfile[] {
    return [...this.getAllProfiles(), ...this.getRosterProfiles()];
  }

  /** Everyone a batch lists: approved profiles first, then roster-only names, each A–Z. */
  public getDirectoryProfilesByBatch(batchId: string): AlumniProfile[] {
    const byName = (a: AlumniProfile, b: AlumniProfile) => a.display_name.localeCompare(b.display_name);
    return [
      ...this.getAllProfiles().filter(p => p.batch_id === batchId).sort(byName),
      ...this.getRosterProfiles().filter(p => p.batch_id === batchId).sort(byName)
    ];
  }

  /** Roster-only names matching a name search. */
  public searchRosterByName(query: string): AlumniProfile[] {
    const needle = query.trim().toLowerCase();
    if (!needle) return this.getRosterProfiles();
    return this.getRosterProfiles().filter(p =>
      p.official_name.toLowerCase().includes(needle) || p.display_name.toLowerCase().includes(needle)
    );
  }

  // Phone and email are for approved members and admins only.
  private sanitizePublicProfile(profile: AlumniProfile): AlumniProfile {
    const canSeeContact = this.mode !== 'public';
    return {
      ...profile,
      private_email: canSeeContact ? profile.private_email : undefined,
      phone: canSeeContact ? profile.phone : undefined
    };
  }

  /** Find a profile, or a roster-only name, by its public ID (/profile/<public_uid>). */
  public getFullRecordBySlug(slug: string): ComprehensiveAlumniRecord | undefined {
    const key = slug.trim().toLowerCase();
    if (!key) return undefined;
    const record = this.records.find(r => r.profile.slug === key)
      ?? this.roster.find(r => r.profile.slug === key);
    if (!record || !this.isPublicProfile(record.profile)) return undefined;

    return {
      ...record,
      profile: this.sanitizePublicProfile(record.profile)
    };
  }

  public getFullRecordById(profileId: string): ComprehensiveAlumniRecord | undefined {
    return this.records.find(r => r.profile.id === profileId);
  }

  /** Builds a test for "this employment record is at this company" (id, name or slug). */
  private employmentAtOrganization(orgId: string): (e: EmploymentHistory) => boolean {
    const org = organizationService.getOrganizationById(orgId) || organizationService.getOrganizationBySlug(orgId);
    const orgName = org?.name.toLowerCase();
    const orgSlug = org?.slug.toLowerCase();

    return (e) => {
      if (e.organization_id === orgId || e.company_id === orgId) return true;
      if (org && (e.organization_id === org.id || e.company_id === org.id)) return true;
      if (orgName) {
        const custom = (e.custom_company_name || '').toLowerCase();
        const orgField = (e.organization_id || '').toLowerCase();
        if (custom === orgName || orgField === orgName) return true;
      }
      if (orgSlug) {
        const orgField = (e.organization_id || '').toLowerCase();
        if (orgField === orgSlug) return true;
      }
      return false;
    };
  }

  public getAlumniByOrganization(orgId: string): AlumniProfile[] {
    const org = organizationService.getOrganizationById(orgId) || organizationService.getOrganizationBySlug(orgId);
    const orgName = org?.name.toLowerCase();
    const atOrganization = this.employmentAtOrganization(orgId);

    return this.records
      .filter(r => {
        if (!this.isPublicProfile(r.profile)) return false;

        // 1. Direct profile organization pointer
        if (r.profile.current_organization_id === orgId) return true;
        if (org && r.profile.current_organization_id === org.id) return true;
        if (orgName && r.profile.current_organization_name?.toLowerCase() === orgName) return true;

        // 2. Employment records match
        return r.employment.some(atOrganization);
      })
      .map(r => this.sanitizePublicProfile(r.profile));
  }

  /** Catalog roles (/roles/<slug>) that someone held, or holds, at a company. */
  public getRolesByOrganization(orgId: string): Array<{ slug: string; name: string }> {
    const atOrganization = this.employmentAtOrganization(orgId);
    const roles = new Map<string, { slug: string; name: string }>();
    this.records
      .filter(r => this.isPublicProfile(r.profile))
      .forEach(r => {
        r.employment.forEach(e => {
          if (!e.job_role_slug || roles.has(e.job_role_slug) || !atOrganization(e)) return;
          roles.set(e.job_role_slug, { slug: e.job_role_slug, name: e.job_role_name || e.job_title });
        });
      });
    return [...roles.values()];
  }

  /**
   * Everyone who holds or held a catalog role (/roles/<slug>), with their
   * matching employment records. Current holders come first.
   */
  public getRoleHolders(roleSlug: string): RoleHolder[] {
    const slug = roleSlug.trim().toLowerCase();
    if (!slug) return [];
    return this.records
      .filter(r => this.isPublicProfile(r.profile))
      .map(r => {
        const roles = r.employment.filter(e => e.job_role_slug?.toLowerCase() === slug);
        return { profile: this.sanitizePublicProfile(r.profile), roles, isCurrent: roles.some(isCurrentRole) };
      })
      .filter(holder => holder.roles.length > 0)
      .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || a.profile.display_name.localeCompare(b.profile.display_name));
  }

  /** Catalog roles that appear on at least one profile, with holder counts. */
  public getRoleSummaries(): RoleSummary[] {
    const summaries = new Map<string, RoleSummary>();
    this.records
      .filter(r => this.isPublicProfile(r.profile))
      .forEach(r => {
        const seen = new Set<string>();
        r.employment.forEach(e => {
          if (!e.job_role_slug || seen.has(e.job_role_slug)) return;
          seen.add(e.job_role_slug);
          const holdsNow = r.employment.some(other => other.job_role_slug === e.job_role_slug && isCurrentRole(other));
          const summary = summaries.get(e.job_role_slug) ?? { slug: e.job_role_slug, name: e.job_role_name || e.job_title, total: 0, current: 0 };
          summary.total += 1;
          if (holdsNow) summary.current += 1;
          summaries.set(e.job_role_slug, summary);
        });
      });
    return [...summaries.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }

  public getFullRecordsByBatch(batchId: string): ComprehensiveAlumniRecord[] {
    return this.records.filter(r => this.isPublicProfile(r.profile) && r.profile.batch_id === batchId);
  }

  public filterDirectory(params: DirectoryFilterParams): AlumniProfile[] {
    return this.records
      .filter(record => {
        const { profile, employment } = record;

        // Visibility check
        if (!this.isPublicProfile(profile)) {
          return false;
        }

        // Batch Filter
        if (params.batchId && profile.batch_id !== params.batchId) {
          return false;
        }

        // Organization Filter
        if (params.organizationId) {
          const org = organizationService.getOrganizationById(params.organizationId) || organizationService.getOrganizationBySlug(params.organizationId);
          const orgName = org?.name.toLowerCase();
          const orgSlug = org?.slug.toLowerCase();

          const worksAtOrg = (profile.current_organization_id === params.organizationId)
            || (org && profile.current_organization_id === org.id)
            || (orgName && profile.current_organization_name?.toLowerCase() === orgName)
            || employment.some(e => {
              if (e.organization_id === params.organizationId || e.company_id === params.organizationId) return true;
              if (org && (e.organization_id === org.id || e.company_id === org.id)) return true;
              if (orgName) {
                const custom = (e.custom_company_name || '').toLowerCase();
                const orgField = (e.organization_id || '').toLowerCase();
                if (custom === orgName || orgField === orgName) return true;
              }
              if (orgSlug) {
                const orgField = (e.organization_id || '').toLowerCase();
                if (orgField === orgSlug) return true;
              }
              return false;
            });
          if (!worksAtOrg) return false;
        }

        // Industry Filter
        if (params.industryId) {
          const inIndustry = employment.some(e => {
            const orgIdentifier = e.company_id || e.organization_id || e.custom_company_name;
            const org = orgIdentifier
              ? (organizationService.getOrganizationById(orgIdentifier) || organizationService.findCanonicalOrganization(orgIdentifier))
              : undefined;
            return org?.industry_id === params.industryId;
          }) || (() => {
            const orgIdentifier = profile.current_organization_id || profile.current_organization_name;
            const org = orgIdentifier
              ? (organizationService.getOrganizationById(orgIdentifier) || organizationService.findCanonicalOrganization(orgIdentifier))
              : undefined;
            return org?.industry_id === params.industryId;
          })();
          if (!inIndustry) return false;
        }

        // City / District Filter
        if (params.city) {
          const c = params.city.toLowerCase();
          const matchCity = profile.location_city?.toLowerCase().includes(c) ||
            profile.district?.toLowerCase().includes(c) ||
            profile.upazila?.toLowerCase().includes(c) ||
            profile.division?.toLowerCase().includes(c);
          if (!matchCity) return false;
        }

        // Country Filter
        if (params.country && profile.location_country?.toLowerCase() !== params.country.toLowerCase()) {
          return false;
        }

        // Employment presence
        if (params.hasEmployment !== undefined) {
          if (params.hasEmployment && employment.length === 0) return false;
          if (!params.hasEmployment && employment.length > 0) return false;
        }

        // Search Query (Name, Headline, Organization, Role, District, Upazila)
        if (params.query && params.query.trim() !== '') {
          const q = params.query.toLowerCase().trim();
          const nameMatch = profile.official_name.toLowerCase().includes(q) || profile.display_name.toLowerCase().includes(q);
          const headlineMatch = profile.headline?.toLowerCase().includes(q);
          const geoMatch = 
            profile.district?.toLowerCase().includes(q) ||
            profile.upazila?.toLowerCase().includes(q) ||
            profile.division?.toLowerCase().includes(q) ||
            profile.union_name?.toLowerCase().includes(q);
          const roleMatch = employment.some(e => e.job_title.toLowerCase().includes(q));
          const companyMatch = 
            (profile.current_organization_name && profile.current_organization_name.toLowerCase().includes(q)) ||
            employment.some(e => {
              const org = organizationService.getOrganizationById(e.organization_id);
              return org?.name.toLowerCase().includes(q) || org?.normalized_name.includes(q);
            });

          if (!nameMatch && !headlineMatch && !roleMatch && !companyMatch && !geoMatch) {
            return false;
          }
        }

        return true;
      })
      .map(r => this.sanitizePublicProfile(r.profile));
  }
}

export const profileService = new ProfileService();
