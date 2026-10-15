import { ComprehensiveAlumniRecord } from '../data/mock-dataset';
import { AlumniProfile, EmploymentHistory, EducationHistory, ProfileActivity, SocialLink } from '../types/database.types';
import { isValidUUID } from '../lib/uuid';
import { organizationService } from './organization-service';
import { supabaseDataService } from './supabase-data-service';

export interface DirectoryFilterParams {
  query?: string;
  batchId?: string;
  organizationId?: string;
  industryId?: string;
  city?: string;
  country?: string;
  hasEmployment?: boolean;
}

const STORAGE_KEY = 'iba_alumni_dynamic_records_v3';
// Older caches could hold browser-only profiles that never existed in Supabase.
const RETIRED_STORAGE_KEYS = ['iba_alumni_dynamic_records_v2'];

class ProfileService {
  private records: ComprehensiveAlumniRecord[] = [];
  private listeners: Set<() => void> = new Set();
  private isHydrated: boolean = false;

  constructor() {
    this.initRecords();
  }

  private initRecords() {
    // 1. Hydrate from local browser cache if available.
    // Only rows that exist in Supabase (UUID ids) are kept; Supabase is the source of truth.
    try {
      if (typeof localStorage !== 'undefined') {
        RETIRED_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached) as ComprehensiveAlumniRecord[];
          this.records = parsed.filter((record) => isValidUUID(record.profile?.id ?? ''));
        }
      }
    } catch (e) {
      console.warn('[ProfileService] Could not parse cached records:', e);
    }

    // 2. Hydrate from Supabase PostgreSQL if configured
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
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.records));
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
        && record.profile.updated_at === other.profile.updated_at
        && record.employment.length === other.employment.length
        && record.education.length === other.education.length
        && record.socials.length === other.socials.length
        && record.activities.length === other.activities.length;
    });
  }

  public async syncFromSupabase(): Promise<void> {
    if (!supabaseDataService.isConnected()) return;

    try {
      const remote = await supabaseDataService.fetchAllProfiles();
      if (!remote.ok) return;

      // Supabase is the source of truth. Browser-only rows are never shown.
      const next = remote.data;
      if (this.sameRecords(this.records, next)) return;

      this.records = next;
      this.isHydrated = true;
      this.notify();
    } catch (err) {
      console.warn('[ProfileService] Supabase sync error:', err);
    }
  }

  private isPublicProfile(profile: AlumniProfile): boolean {
    return profile.is_directory_visible && profile.profile_status === 'published';
  }

  public getAllProfiles(): AlumniProfile[] {
    return this.records
      .map(r => this.sanitizePublicProfile(r.profile))
      .filter(p => this.isPublicProfile(p));
  }

  public getAllFullRecords(): ComprehensiveAlumniRecord[] {
    return [...this.records];
  }

  // Strict Privacy Masking
  private sanitizePublicProfile(profile: AlumniProfile): AlumniProfile {
    return {
      ...profile,
      private_email: profile.is_email_public ? profile.private_email : undefined,
      phone: profile.is_phone_public ? profile.phone : undefined
      // student_id is stored in batch_members and never on alumni_profiles
    };
  }

  /** Find a public profile by its URL key: the student ID (/directories/<student_id>) or, failing that, the slug. */
  public getFullRecordBySlug(slug: string): ComprehensiveAlumniRecord | undefined {
    const key = slug.trim();
    const record = this.records.find(r => r.profile.student_id === key)
      ?? this.records.find(r => r.profile.slug === key);
    if (!record || !this.isPublicProfile(record.profile)) return undefined;

    return {
      ...record,
      profile: this.sanitizePublicProfile(record.profile)
    };
  }

  public getFullRecordById(profileId: string): ComprehensiveAlumniRecord | undefined {
    return this.records.find(r => r.profile.id === profileId);
  }

  public getEditableRecordById(profileId: string): ComprehensiveAlumniRecord | undefined {
    return this.records.find(r => r.profile.id === profileId);
  }

  public updateComprehensiveRecord(profileId: string, updates: Partial<ComprehensiveAlumniRecord>, options?: { approved?: boolean }): void {
    const idx = this.records.findIndex(r => r.profile.id === profileId);
    if (idx !== -1) {
      const current = this.records[idx];
      let nextProfile = {
        ...current.profile,
        ...(updates.profile || {}),
        updated_at: new Date().toISOString()
      };

      if (current.profile.profile_status === 'published' && !options?.approved) {
        nextProfile = {
          ...nextProfile,
          headline: current.profile.headline,
          bio: current.profile.bio,
          current_job_title: current.profile.current_job_title,
          current_organization_id: current.profile.current_organization_id,
          current_organization_name: current.profile.current_organization_name,
          location_city: current.profile.location_city,
          location_country: current.profile.location_country,
          profile_status: current.profile.profile_status,
          is_directory_visible: current.profile.is_directory_visible,
          phone: current.profile.phone,
          private_email: current.profile.private_email
        };
      }

      const updatedRecord: ComprehensiveAlumniRecord = {
        ...current,
        ...updates,
        profile: nextProfile
      };

      this.records[idx] = updatedRecord;
      this.notify();

      // Persist to Supabase if configured
      if (supabaseDataService.isConnected()) {
        supabaseDataService.saveProfile(updatedRecord);
      }
    }
  }

  public getProfileById(profileId: string): AlumniProfile | undefined {
    const record = this.records.find(r => r.profile.id === profileId);
    return record ? this.sanitizePublicProfile(record.profile) : undefined;
  }

  public getAlumniByOrganization(orgId: string): AlumniProfile[] {
    const org = organizationService.getOrganizationById(orgId) || organizationService.getOrganizationBySlug(orgId);
    const orgName = org?.name.toLowerCase();
    const orgSlug = org?.slug.toLowerCase();

    return this.records
      .filter(r => {
        if (!this.isPublicProfile(r.profile)) return false;

        // 1. Direct profile organization pointer
        if (r.profile.current_organization_id === orgId) return true;
        if (org && r.profile.current_organization_id === org.id) return true;
        if (orgName && r.profile.current_organization_name?.toLowerCase() === orgName) return true;

        // 2. Employment records match
        return r.employment.some(e => {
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
        });
      })
      .map(r => this.sanitizePublicProfile(r.profile));
  }

  public getAlumniByBatch(batchId: string): AlumniProfile[] {
    return this.records
      .filter(r => this.isPublicProfile(r.profile) && r.profile.batch_id === batchId)
      .map(r => this.sanitizePublicProfile(r.profile));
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

  // Create or Update Profile
  public createProfile(record: ComprehensiveAlumniRecord) {
    const existingIdx = this.records.findIndex(r => r.profile.id === record.profile.id || r.profile.slug === record.profile.slug);
    if (existingIdx !== -1) {
      this.records[existingIdx] = record;
    } else {
      this.records.unshift(record);
    }
    this.notify();

    if (supabaseDataService.isConnected()) {
      supabaseDataService.saveProfile(record);
    }
  }

  public addEmploymentRecords(profileId: string, records: EmploymentHistory[]): boolean {
    const target = this.records.find(r => r.profile.id === profileId);
    if (!target || records.length === 0) return false;

    target.employment = [...records, ...target.employment];
    const current = records.find(record => record.is_current);
    if (current) {
      target.profile.current_job_title = current.job_title;
      target.profile.current_organization_id = current.organization_id;
      target.profile.current_organization_name = current.custom_company_name;
      target.profile.updated_at = new Date().toISOString();
    }
    this.notify();

    if (supabaseDataService.isConnected()) {
      supabaseDataService.saveProfile(target);
    }
    return true;
  }

  public updateProfile(profileId: string, updates: Partial<AlumniProfile>) {
    const target = this.records.find(r => r.profile.id === profileId);
    if (target) {
      target.profile = {
        ...target.profile,
        ...updates,
        updated_at: new Date().toISOString()
      };
      this.notify();

      if (supabaseDataService.isConnected()) {
        supabaseDataService.saveProfile(target);
      }
    }
  }

  public addEmployment(profileId: string, emp: Omit<EmploymentHistory, 'id' | 'profile_id' | 'created_at'>) {
    const target = this.records.find(r => r.profile.id === profileId);
    if (target) {
      const newEmp: EmploymentHistory = {
        ...emp,
        id: `emp-${Date.now()}`,
        profile_id: profileId,
        created_at: new Date().toISOString()
      };
      target.employment.push(newEmp);

      if (newEmp.is_current) {
        const org = organizationService.getOrganizationById(newEmp.organization_id);
        target.profile.current_job_title = newEmp.job_title;
        target.profile.current_organization_id = newEmp.organization_id;
        target.profile.current_organization_name = org?.name;
      }

      this.notify();

      if (supabaseDataService.isConnected()) {
        supabaseDataService.saveProfile(target);
      }
    }
  }
}

export const profileService = new ProfileService();
