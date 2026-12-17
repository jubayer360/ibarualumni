import { getCurrentAppRole } from '../lib/access';
import { batchCode, programLabel, publicBatchName } from '../lib/batch-label';
import { formatHeadquarters, splitHeadquarters } from '../lib/location';
import { adminAuthService } from './admin-auth-service';
import {
  getSupabase,
  profilePhotoPublicUrl,
  isSupabaseConfigured, 
  getActiveSupabaseUrl,
  runSupabaseDiagnostics,
  SupabaseHealthReport,
  STORAGE_BUCKETS,
  companyLogoPublicUrl
} from '../lib/supabase';
import { 
  AlumniProfile, 
  EmploymentHistory, 
  EducationHistory, 
  ProfileActivity, 
  SocialLink,
  Batch,
  Organization,
  Industry,
  JobRole,
  EmploymentType,
  EMPLOYMENT_TYPE_LABELS} from '../types/database.types';
import { ComprehensiveAlumniRecord } from '../data/mock-dataset';
import { isValidUUID } from '../lib/uuid';
import { clearStudentSession } from '../lib/session';
import { countryOrDefault, DEFAULT_COUNTRY } from '../lib/countries';

/** employment_types.slug ('full-time', 'founder', …) to the app's EmploymentType. */
function employmentTypeFromSlug(slug?: string | null): EmploymentType | undefined {
  const key = String(slug || '').trim().toLowerCase().replace(/-/g, '_');
  return key in EMPLOYMENT_TYPE_LABELS ? key as EmploymentType : undefined;
}

export interface RemoteFetch<T> {
  ok: boolean;
  data: T;
}

export interface PublicDirectoryStats {
  totalAlumni: number;
  organizationCount: number;
  alumniByCompany: Record<string, number>;
}

function dataUrlToBytes(dataUrl: string): { bytes: Blob; contentType: string; extension: string } | null {
  const match = dataUrl.match(/^data:([^;,]+)?(;base64)?,([\s\S]*)$/);
  if (!match) return null;

  const contentType = match[1] || 'image/png';
  const payload = match[3] || '';
  const binary = match[2]
    ? Uint8Array.from(atob(payload), (char) => char.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(payload));
  const extension = contentType.includes('svg')
    ? 'svg'
    : contentType.includes('jpeg') || contentType.includes('jpg')
      ? 'jpg'
      : contentType.includes('webp')
        ? 'webp'
        : contentType.includes('gif')
          ? 'gif'
          : 'png';

  return { bytes: new Blob([binary], { type: contentType }), contentType, extension };
}

export interface SupabaseServiceStatus {
  isConfigured: boolean;
  projectUrl: string;
  isConnected: boolean;
  lastErrorCode?: string;
  lastErrorMessage?: string;
  isPermissionDenied: boolean;
  lastChecked?: string;
}

export class SupabaseDataService {
  private static instance: SupabaseDataService;
  private lastStatus: SupabaseServiceStatus = {
    isConfigured: false,
    projectUrl: '',
    isConnected: false,
    isPermissionDenied: false
  };

  public static getInstance(): SupabaseDataService {
    if (!SupabaseDataService.instance) {
      SupabaseDataService.instance = new SupabaseDataService();
    }
    return SupabaseDataService.instance;
  }

  public isConnected(): boolean {
    const client = getSupabase();
    return isSupabaseConfigured() && client !== null;
  }

  /** Signed-in application role from public.user_roles. Null when anonymous or blocked by RLS. */
  public getCurrentRole() {
    return getCurrentAppRole();
  }

  public getStatus(): SupabaseServiceStatus {
    return {
      ...this.lastStatus,
      isConfigured: isSupabaseConfigured(),
      projectUrl: getActiveSupabaseUrl(),
      isConnected: this.isConnected() && !this.lastStatus.isPermissionDenied
    };
  }

  public async runDiagnostics(): Promise<SupabaseHealthReport> {
    const report = await runSupabaseDiagnostics();
    this.lastStatus = {
      isConfigured: report.isConfigured,
      projectUrl: report.projectUrl,
      isConnected: report.overallStatus === 'connected',
      isPermissionDenied: report.hasPermissionIssues,
      lastErrorCode: report.tables.find(t => t.errorCode)?.errorCode,
      lastErrorMessage: report.tables.find(t => t.errorMessage)?.errorMessage,
      lastChecked: new Date().toISOString()
    };
    return report;
  }

  // =========================================================================
  // 1. ALUMNI PROFILES & RELATIONAL RECORDS
  // =========================================================================

  /**
   * Public directory (public_alumni_profiles view): every roster name and batch.
   * No career data and no address (migration 060).
   */
  public async fetchPublicProfiles(): Promise<RemoteFetch<ComprehensiveAlumniRecord[]>> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, data: [] };

    try {
      const { data, error } = await client
        .from('public_alumni_profiles')
        .select('*')
        .order('full_name', { ascending: true });
      if (error) {
        console.warn('[Supabase] Error fetching public profiles:', error.message, error.code);
        this.lastStatus.lastErrorCode = error.code;
        this.lastStatus.lastErrorMessage = error.message;
        return { ok: false, data: [] };
      }
      const rows = (data || []).map((row: any) => ({
        ...row,
        batch: row.batch_id
          ? {
              id: row.batch_id,
              code: row.batch_code,
              batch_number: row.batch_number,
              display_name: row.batch_display_name,
              program: { name: row.program_name, slug: row.program_slug },
            }
          : null,
      }));
      return { ok: true, data: rows.map((row: any) => this.mapSupabaseRowToRecord(row)) };
    } catch (err: any) {
      console.warn('[Supabase] Unexpected error fetching public profiles:', err);
      return { ok: false, data: [] };
    }
  }

  /**
   * Directory-card fields for logged-out visitors (public_directory_profiles RPC):
   * name, photo, batch and the current role and organization only. Bio, past jobs,
   * education, links, activities, achievements, address, phone and email stay in
   * the database until a member logs in (migration 060).
   */
  public async fetchPublicFullProfiles(): Promise<RemoteFetch<ComprehensiveAlumniRecord[]>> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, data: [] };

    try {
      const { data, error } = await client.rpc('public_directory_profiles');
      const result = (data || null) as { success?: boolean; profiles?: unknown[] } | null;
      if (error || !result?.success) return { ok: false, data: [] };
      return { ok: true, data: (result.profiles || []).map((row: any) => this.mapSupabaseRowToRecord(row)) };
    } catch (err: any) {
      console.warn('[Supabase] Unexpected error fetching public profiles:', err);
      return { ok: false, data: [] };
    }
  }

  /**
   * Full published records plus phone and email for a verified member. The database checks the
   * session token and that the caller's own profile is published and admin-verified.
   * An expired or unknown token logs the browser out.
   */
  public async fetchMemberProfiles(token: string): Promise<RemoteFetch<ComprehensiveAlumniRecord[]>> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, data: [] };

    try {
      const { data, error } = await client.rpc('member_directory_profiles', { p_token: token });
      const result = (data || null) as { success?: boolean; status?: string; profiles?: unknown[] } | null;
      if (result?.status === 'invalid_session') clearStudentSession();
      if (error || !result?.success) return { ok: false, data: [] };
      return { ok: true, data: (result.profiles || []).map((row: any) => this.mapSupabaseRowToRecord(row)) };
    } catch (err: any) {
      console.warn('[Supabase] Unexpected error fetching member profiles:', err);
      return { ok: false, data: [] };
    }
  }

  /** Counts for the public homepage. No per-person career data. */
  public async fetchPublicStats(): Promise<RemoteFetch<PublicDirectoryStats | null>> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, data: null };

    try {
      const { data, error } = await client.rpc('public_directory_stats');
      const result = (data || null) as {
        success?: boolean;
        total_alumni?: number;
        organization_count?: number;
        companies?: Array<{ company_id: string; alumni_count: number }>;
      } | null;
      if (error || !result?.success) return { ok: false, data: null };
      return {
        ok: true,
        data: {
          totalAlumni: Number(result.total_alumni || 0),
          organizationCount: Number(result.organization_count || 0),
          alumniByCompany: Object.fromEntries(
            (result.companies || []).map((row) => [String(row.company_id), Number(row.alumni_count || 0)])
          ),
        },
      };
    } catch {
      return { ok: false, data: null };
    }
  }

  /** True when the browser holds a Supabase Auth session (admins). Students log in without one. */
  public async hasAuthSession(): Promise<boolean> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return false;
    try {
      const { data } = await client.auth.getSession();
      return Boolean(data.session);
    } catch {
      return false;
    }
  }

  /** Every profile the signed-in admin may read, straight from the tables (RLS: admins only). */
  public async fetchAllProfiles(): Promise<RemoteFetch<ComprehensiveAlumniRecord[]>> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, data: [] };

    try {
      const { data, error } = await client
        .from('alumni_profiles')
        .select(`
          id, public_slug, public_uid, full_name, preferred_name, program_id, batch_id,
          contact_email, phone_local,
          profile_photo_path, bio, headline, division, district, upazila, union_name,
          academic_status, career_status, profile_state, publication_status,
          verification_status, source_type, published_at, created_at, updated_at,
          batch:batches(id, code, batch_number, display_name, admission_year, graduation_year, is_active, program:academic_programs(name, slug)),
          employment:employment_records(
            id, profile_id, company_id, job_role_id, custom_company_name, custom_job_title,
            location_text, start_date, end_date, is_current, description,
            employment_type:employment_types(slug),
            company:companies(id, name, slug, website_url, logo_path),
            job_role:job_roles(id, name, slug, is_active)
          ),
          education:education_history(
            id, profile_id, custom_institution_name, degree, field_of_study, 
            start_year, end_year, description
          ),
          socials:profile_social_links(
            id, profile_id, platform, url, label
          ),
          activities:alumni_activities(
            id, profile_id, custom_activity_name, role_title, start_date, end_date, is_current, description
          ),
          achievements(
            id, kind, title, event_name, position, organizer, company_name, year, description
          )
        `)
        .eq('profile_state', 'active')
        .eq('publication_status', 'published')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[Supabase] Error fetching alumni profiles:', error.message, error.code);
        this.lastStatus.lastErrorCode = error.code;
        this.lastStatus.lastErrorMessage = error.message;
        if (error.code === '42501' || error.message.toLowerCase().includes('permission denied')) {
          this.lastStatus.isPermissionDenied = true;
        }
        return { ok: false, data: [] };
      }

      if (!data) return { ok: true, data: [] };

      this.lastStatus.isPermissionDenied = false;
      this.lastStatus.lastErrorMessage = undefined;
      const published = data.filter((row: { publication_status?: string; profile_state?: string }) =>
        row.publication_status === 'published' && row.profile_state === 'active'
      );
      return { ok: true, data: published.map((row: any) => this.mapSupabaseRowToRecord(row)) };
    } catch (err: any) {
      console.warn('[Supabase] Unexpected error fetching profiles:', err);
      this.lastStatus.lastErrorMessage = err?.message;
      return { ok: false, data: [] };
    }
  }

  // =========================================================================
  // 2. BATCHES & INSTITUTIONAL COHORTS
  // =========================================================================

  public async fetchBatches(options?: { includeInactive?: boolean }): Promise<Batch[]> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return [];

    try {
      let query = client
        .from('batches')
        .select('*, program:academic_programs(id, name, slug)')
        .order('batch_number', { ascending: true });
      if (!options?.includeInactive) query = query.eq('is_active', true);
      const { data, error } = await query;

      if (error) {
        if (error.code === '42501') this.lastStatus.isPermissionDenied = true;
        return [];
      }

      if (!data) return [];

      return data.map((b: any) => {
        const label = programLabel(b.program) || 'BBA';
        const cohort = `${label} ${String(b.batch_number).padStart(2, '0')}`;
        return {
          id: b.id,
          program_id: b.program_id,
          program_label: label,
          batch_number: b.batch_number,
          name: publicBatchName(String(b.display_name || '')),
          code: b.code || batchCode(label, b.batch_number),
          admission_year: b.admission_year,
          graduation_year: b.graduation_year,
          status: b.graduation_year ? 'graduated' : 'current',
          description: b.graduation_year
            ? `Alumni cohort of ${cohort}.`
            : `Student cohort of ${cohort}.`,
          is_active: b.is_active,
          created_at: b.created_at,
          updated_at: b.updated_at
        };
      });
    } catch {
      return [];
    }
  }

  public async saveBatch(input: {
    id?: string | null;
    programId: string;
    batchNumber: number;
    name: string;
    admissionYear?: number | null;
    graduationYear?: number | null;
    isActive?: boolean;
  }): Promise<{ ok: boolean; error?: string; batchId?: string }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.' };
    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.' };

    const { data, error } = await client.rpc('upsert_batch', {
      p_program_id: input.programId,
      p_batch_number: input.batchNumber,
      p_display_name: input.name,
      p_is_active: input.isActive ?? true,
      p_reason: 'Updated in the admin batches screen',
      p_id: input.id || null,
      p_admission_year: input.admissionYear ?? null,
      p_graduation_year: input.graduationYear ?? null,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, batchId: data?.batch_id };
  }

  public async fetchBatchStudents(batchId: string): Promise<{ ok: boolean; error?: string; students: Array<{ id: string; student_id: string; official_name: string | null; seed_email: string | null; claim_status: string; public_uid: string | null }> }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.', students: [] };
    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.', students: [] };

    const { data, error } = await client
      .from('student_id_registry')
      .select('id, student_id, official_name, seed_email, claim_status, public_uid')
      .eq('batch_id', batchId)
      .order('student_id', { ascending: true });
    if (error) return { ok: false, error: error.message, students: [] };
    return { ok: true, students: data || [] };
  }

  public async fetchAllRegistryStudents(): Promise<{
    ok: boolean;
    error?: string;
    students: Array<{
      id: string;
      student_id: string;
      official_name: string | null;
      seed_email: string | null;
      seed_phone: string | null;
      claim_status: string;
      claimed_at: string | null;
      batch_id: string | null;
      batch_name: string | null;
    }>;
  }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.', students: [] };
    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.', students: [] };

    const { data, error } = await client
      .from('student_id_registry')
      .select('id, student_id, official_name, seed_email, seed_phone, claim_status, claimed_at, batch_id, batches(display_name)')
      .eq('enabled', true)
      .order('student_id', { ascending: true });
    if (error) return { ok: false, error: error.message, students: [] };

    const students = (data || []).map((row) => {
      const batch = row.batches as { display_name?: string } | { display_name?: string }[] | null;
      const batchName = Array.isArray(batch)
        ? batch[0]?.display_name || null
        : batch?.display_name || null;
      return {
        id: String(row.id),
        student_id: String(row.student_id),
        official_name: row.official_name ? String(row.official_name) : null,
        seed_email: row.seed_email ? String(row.seed_email) : null,
        seed_phone: row.seed_phone ? String(row.seed_phone) : null,
        claim_status: String(row.claim_status || 'available'),
        claimed_at: row.claimed_at ? String(row.claimed_at) : null,
        batch_id: row.batch_id ? String(row.batch_id) : null,
        batch_name: batchName ? publicBatchName(batchName) : null,
      };
    });
    return { ok: true, students };
  }

  public async deleteRegistryStudent(id: string): Promise<{ ok: boolean; error?: string }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.' };
    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.' };
    const { error } = await client.rpc('delete_registry_student', { p_id: id });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  public async updateRegistryStudent(
    id: string,
    studentId: string,
    batchId: string,
    officialName?: string | null,
    seedEmail?: string | null,
  ): Promise<{ ok: boolean; error?: string }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.' };
    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.' };
    const { error } = await client.rpc('update_registry_student', {
      p_id: id,
      p_student_id: studentId,
      p_batch_id: batchId,
      p_official_name: officialName ? officialName.trim() : null,
      p_seed_email: seedEmail ? seedEmail.trim().toLowerCase() : null,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  public async resetRegistryClaim(
    studentId: string,
    reason: string,
  ): Promise<{ ok: boolean; error?: string }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.' };
    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.' };
    const { error } = await client.rpc('reset_student_id_claim', {
      p_student_id: studentId,
      p_reason: reason,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  public async importStudentCsv(
    fileName: string,
    batchId: string,
    rows: Array<Record<string, string | null | undefined>>,
  ): Promise<{
    ok: boolean;
    error?: string;
    valid?: number;
    inserted?: number;
    names_taken?: number;
    emails_added?: number;
    errors?: unknown;
    duplicates?: unknown;
  }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.' };
    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.' };

    const preview = await client.rpc('preview_student_id_import', {
      p_file_name: fileName,
      p_rows: rows,
      p_batch_id: batchId,
    });
    if (preview.error) return { ok: false, error: preview.error.message };
    const report = preview.data || {};
    const valid = Number(report.valid || 0);
    if (!report.import_id || valid === 0) {
      return { ok: false, error: 'No valid student rows were found in that file.', valid, errors: report.errors, duplicates: report.duplicates };
    }
    const commit = await client.rpc('commit_student_id_import', { p_import_id: report.import_id });
    if (commit.error) return { ok: false, error: commit.error.message, valid, errors: report.errors, duplicates: report.duplicates };
    return {
      ok: true,
      valid,
      inserted: Number(commit.data?.inserted || 0),
      names_taken: Number(commit.data?.names_taken || 0),
      emails_added: Number(commit.data?.emails_added || 0),
      errors: report.errors,
      duplicates: report.duplicates,
    };
  }

  // =========================================================================
  // 3. COMPANIES & INDUSTRIES
  // =========================================================================

  public async fetchCompanies(): Promise<RemoteFetch<Organization[]>> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, data: [] };

    try {
      // First try 'companies' table
      const { data, error } = await client
        .from('companies')
        .select('*, industry:industries(*)')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (error) {
        if (error.code === '42501') this.lastStatus.isPermissionDenied = true;
        return { ok: false, data: [] };
      }

      if (!data) return { ok: true, data: [] };

      return { ok: true, data: data.map((c: any) => {
        const place = splitHeadquarters(c.headquarters);
        return {
          id: c.id,
          industry_id: c.industry_id,
          name: c.name,
          normalized_name: c.normalized_name,
          slug: c.slug,
          website: c.website_url,
          website_url: c.website_url,
          logo_url: companyLogoPublicUrl(c.logo_path),
          headquarters_city: place.city,
          country: place.country,
          description: c.description || undefined,
          is_active: c.is_active,
          is_verified: true,
          created_at: c.created_at,
          updated_at: c.updated_at
        };
      })};
    } catch {
      return { ok: false, data: [] };
    }
  }

  public async fetchIndustries(options?: { includeInactive?: boolean }): Promise<RemoteFetch<Industry[]>> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, data: [] };

    try {
      let query = client.from('industries').select('*').order('name', { ascending: true });
      if (!options?.includeInactive) query = query.eq('is_active', true);
      const { data, error } = await query;

      if (error || !data) return { ok: !error, data: [] };

      return {
        ok: true,
        data: data.map((ind: any) => ({
          id: ind.id,
          name: ind.name,
          slug: ind.slug,
          description: ind.description,
          is_active: ind.is_active,
          created_at: ind.created_at
        }))
      };
    } catch {
      return { ok: false, data: [] };
    }
  }

  public async fetchJobRoles(options?: { includeInactive?: boolean }): Promise<RemoteFetch<JobRole[]>> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, data: [] };

    try {
      let query = client.from('job_roles').select('*').order('name', { ascending: true });
      if (!options?.includeInactive) query = query.eq('is_active', true);
      const { data, error } = await query;
      if (error || !data) return { ok: !error, data: [] };

      return {
        ok: true,
        data: data.map((role: any) => ({
          id: role.id,
          name: role.name,
          normalized_name: role.normalized_name,
          slug: role.slug,
          description: role.description || undefined,
          is_active: role.is_active,
          created_at: role.created_at,
          updated_at: role.updated_at
        }))
      };
    } catch {
      return { ok: false, data: [] };
    }
  }

  public async saveCompany(org: Organization): Promise<{ ok: boolean; error?: string; logoPath?: string | null; logoUrl?: string }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.' };

    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.' };

    try {
      const logoPath = await this.uploadCompanyLogo(client, org);
      const payload = {
        id: isValidUUID(org.id) ? org.id : null,
        name: org.name,
        slug: org.slug,
        website_url: org.website || org.website_url || null,
        logo_path: logoPath,
        industry_id: org.industry_id && isValidUUID(org.industry_id) ? org.industry_id : null,
        description: org.description || null,
        headquarters: formatHeadquarters(org.headquarters_city, org.country) || null,
        is_active: org.is_active ?? true
      };

      const { error } = await client.rpc('save_directory_company', { p_payload: payload });
      if (error) {
        console.warn('[Supabase] Error saving company:', error.message);
        if (error.code === '42501') this.lastStatus.isPermissionDenied = true;
        return { ok: false, error: error.message };
      }
      return { ok: true, logoPath, logoUrl: companyLogoPublicUrl(logoPath) };
    } catch (err: any) {
      console.warn('[Supabase] Failed to save company:', err);
      return { ok: false, error: err?.message || 'Could not save the company to Supabase.' };
    }
  }

  private async uploadCompanyLogo(client: NonNullable<ReturnType<typeof getSupabase>>, org: Organization): Promise<string | null> {
    const raw = (org.logo_url || org.logo_path || '').trim();
    if (!raw) return null;

    const bucketMarker = `/storage/v1/object/public/${STORAGE_BUCKETS.COMPANY_LOGOS}/`;
    const publicIndex = raw.indexOf(bucketMarker);
    if (publicIndex >= 0) {
      return decodeURIComponent(raw.slice(publicIndex + bucketMarker.length).split('?')[0]);
    }
    if (!raw.startsWith('data:') && !raw.startsWith('http://') && !raw.startsWith('https://')) {
      return raw;
    }
    if (!raw.startsWith('data:')) return raw;

    const parsed = dataUrlToBytes(raw);
    if (!parsed) throw new Error('The logo file could not be read.');

    const objectPath = `${org.slug}.${parsed.extension}`;
    const { error } = await client.storage.from(STORAGE_BUCKETS.COMPANY_LOGOS).upload(objectPath, parsed.bytes, {
      upsert: true,
      contentType: parsed.contentType,
    });
    if (error) throw new Error(error.message);
    return objectPath;
  }

  public async saveIndustry(industry: Industry): Promise<{ ok: boolean; error?: string }> {
    return this.saveCatalogRecord('save_directory_industry', {
      id: isValidUUID(industry.id) ? industry.id : null,
      name: industry.name,
      slug: industry.slug,
      description: industry.description || null,
      is_active: industry.is_active ?? true
    });
  }

  public async deleteIndustry(id: string): Promise<{ ok: boolean; error?: string }> {
    return this.deleteCatalogRecord('delete_directory_industry', id);
  }

  public async deleteJobRole(id: string): Promise<{ ok: boolean; error?: string }> {
    return this.deleteCatalogRecord('delete_directory_job_role', id);
  }

  public async saveJobRole(role: Pick<JobRole, 'id' | 'name' | 'slug' | 'description' | 'is_active'>): Promise<{ ok: boolean; error?: string }> {
    return this.saveCatalogRecord('save_directory_job_role', {
      id: isValidUUID(role.id) ? role.id : null,
      name: role.name,
      slug: role.slug,
      description: role.description || null,
      is_active: role.is_active ?? true
    });
  }

  private async deleteCatalogRecord(fn: 'delete_directory_industry' | 'delete_directory_job_role', id: string): Promise<{ ok: boolean; error?: string }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.' };
    if (!isValidUUID(id)) return { ok: false, error: 'This record is not stored in Supabase.' };

    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.' };

    try {
      const { error } = await client.rpc(fn, { p_id: id });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Could not delete from Supabase.' };
    }
  }

  private async saveCatalogRecord(fn: 'save_directory_industry' | 'save_directory_job_role', payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.' };

    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.' };

    try {
      const { error } = await client.rpc(fn, { p_payload: payload });
      if (error) {
        if (error.code === '42501') this.lastStatus.isPermissionDenied = true;
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Could not save to Supabase.' };
    }
  }

  public async deleteCompany(companyId: string, slug?: string): Promise<{ ok: boolean; error?: string }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { ok: false, error: 'Supabase is not connected.' };

    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) return { ok: false, error: session.error || 'Supabase session is missing.' };

    try {
      const { error } = await client.rpc('delete_directory_company', {
        p_id: isValidUUID(companyId) ? companyId : null,
        p_slug: slug || null
      });
      if (error) {
        console.warn('[Supabase] Error deleting company:', error.message);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Could not delete the company from Supabase.' };
    }
  }

  // =========================================================================
  // 4. STUDENT ID CLAIM & REGISTRY
  // =========================================================================

  public async verifyStudentIdInRegistry(studentId: string): Promise<{
    found: boolean;
    registryId?: string;
    batchId?: string;
    claimStatus?: 'available' | 'claimed' | 'disabled';
  }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) {
      return { found: false };
    }

    try {
      const { data, error } = await client
        .from('student_id_registry')
        .select('*')
        .eq('student_id', studentId.trim())
        .eq('enabled', true)
        .single();

      if (error || !data) return { found: false };

      return {
        found: true,
        registryId: data.id,
        batchId: data.batch_id,
        claimStatus: data.claim_status
      };
    } catch {
      return { found: false };
    }
  }

  public async markStudentIdClaimed(registryId: string, profileId: string): Promise<boolean> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return false;

    try {
      const { error } = await client
        .from('student_id_registry')
        .update({
          claim_status: 'claimed',
          claimed_profile_id: profileId,
          claimed_at: new Date().toISOString()
        })
        .eq('id', registryId);

      return !error;
    } catch {
      return false;
    }
  }

  // =========================================================================
  // HELPER MAPPERS
  // =========================================================================

  private mapSupabaseRowToRecord(row: any): ComprehensiveAlumniRecord {
    const currentEmp = row.employment?.find((e: any) => e.is_current) || row.employment?.[0];
    const companyName = currentEmp?.company?.name || currentEmp?.custom_company_name;
    const companyId = currentEmp?.company_id || currentEmp?.company?.id;
    const profileBatchCode = row.batch
      ? (row.batch.code
        || row.batch.display_name?.match(/\(([^)]+)\)/)?.[1]
        || (row.batch.batch_number ? batchCode(programLabel(row.batch.program) || 'BBA', row.batch.batch_number) : undefined))
      : undefined;

    const profile: AlumniProfile = {
      id: row.id,
      user_id: row.user_id || null,
      batch_member_id: row.student_id_registry_id || null,
      batch_id: row.batch_id,
      batch_code: profileBatchCode,
      public_uid: row.public_uid || undefined,
      // The URL key is the public ID, never the student ID.
      slug: row.public_uid || row.public_slug,
      is_verified: row.is_verified !== false,
      official_name: row.full_name,
      display_name: row.preferred_name || row.full_name,
      headline: row.headline || row.career_status || row.academic_status || '',
      bio: row.bio || '',
      avatar_url: profilePhotoPublicUrl(row.profile_photo_path),
      
      current_job_title: currentEmp?.custom_job_title || undefined,
      current_organization_id: companyId || undefined,
      current_organization_name: companyName || undefined,

      division: row.division || undefined,
      district: row.district || undefined,
      upazila: row.upazila || undefined,
      union_name: row.union_name || undefined,

      // The home district is in Bangladesh, so it only stands in for the city of members living there.
      location_city: countryOrDefault(row.country) === DEFAULT_COUNTRY ? (row.district || row.location_city || undefined) : undefined,
      location_country: countryOrDefault(row.country),

      is_email_public: false,
      is_phone_public: false,
      is_directory_visible: row.is_verified === false || (row.profile_state === 'active' && row.publication_status === 'published'),
      private_email: row.contact_email || undefined,
      phone: row.phone_local || undefined,
      phone_is_whatsapp: row.phone_is_whatsapp !== false,

      profile_status: row.is_verified === false || row.publication_status === 'published' ? 'published' : 'pending_review',
      verification_status: (row.verification_status as any) || 'unverified',
      
      created_at: row.created_at,
      updated_at: row.updated_at
    };

    const employment: EmploymentHistory[] = (row.employment || []).map((e: any) => ({
      id: e.id,
      profile_id: row.id,
      organization_id: e.company_id || e.company?.id || e.custom_company_name || 'org-general',
      company_id: e.company_id || e.company?.id || undefined,
      custom_company_name: e.custom_company_name || e.company?.name || undefined,
      job_role_id: e.job_role_id || undefined,
      job_role_slug: e.job_role && e.job_role.is_active !== false ? e.job_role.slug || undefined : undefined,
      job_role_name: e.job_role && e.job_role.is_active !== false ? e.job_role.name || undefined : undefined,
      job_title: e.custom_job_title || 'Alumnus',
      employment_type: employmentTypeFromSlug(typeof e.employment_type === 'string' ? e.employment_type : e.employment_type?.slug),
      // Only the role's own location; the profile district is the home address.
      location_city: e.location_text || undefined,
      location_country: e.location_text ? 'Bangladesh' : undefined,
      start_date: e.start_date ? String(e.start_date).slice(0, 4) : '',
      end_date: e.end_date ? String(e.end_date).slice(0, 4) : null,
      is_current: Boolean(e.is_current),
      description: e.description || undefined,
      verification_status: 'admin_verified',
      created_at: row.created_at
    }));

    const education: EducationHistory[] = (row.education || []).map((ed: any) => ({
      id: ed.id,
      profile_id: row.id,
      institution: ed.custom_institution_name || 'Institute of Business Administration (IBA), University of Rajshahi',
      degree: ed.degree || 'Bachelor of Business Administration (BBA)',
      field_of_study: ed.field_of_study || 'Business Administration',
      start_year: ed.start_year || 2021,
      end_year: ed.end_year || null,
      description: ed.description || undefined,
      created_at: row.created_at
    }));

    const socials: SocialLink[] = (row.socials || []).map((s: any) => ({
      id: s.id,
      profile_id: row.id,
      platform: s.platform,
      url: s.url,
      is_public: true,
      created_at: row.created_at
    }));

    const activities: ProfileActivity[] = [
      ...(row.activities || []).map((a: any) => ({
        id: a.id,
        profile_id: row.id,
        activity_type: 'Club' as const,
        name: a.custom_activity_name || 'Campus Activity',
        role: a.role_title || undefined,
        start_date: a.start_date || undefined,
        end_date: a.end_date || undefined,
        description: a.description || undefined,
        verification_status: 'verified' as const,
        created_at: row.created_at
      })),
      ...(row.achievements || []).map((a: any) => {
        const kind = String(a.kind || 'other');
        const activityType = kind === 'campus_ambassador'
          ? 'Campus Ambassador'
          : kind === 'competition'
            ? 'Competition'
            : 'Other';
        return {
          id: a.id,
          profile_id: row.id,
          activity_type: activityType as ProfileActivity['activity_type'],
          name: kind === 'competition'
            ? (a.event_name || a.title || 'Competition')
            : (a.title || a.event_name || 'Achievement'),
          organization: a.organizer || a.company_name || undefined,
          role: kind === 'campus_ambassador' ? (a.title || undefined) : undefined,
          result: kind === 'competition' ? (a.position || undefined) : undefined,
          description: a.description || undefined,
          start_date: a.year ? String(a.year) : undefined,
          verification_status: 'verified' as const,
          created_at: row.created_at
        };
      }),
    ];

    return {
      profile,
      employment,
      education,
      socials,
      activities
    };
  }
}

export const supabaseDataService = SupabaseDataService.getInstance();
