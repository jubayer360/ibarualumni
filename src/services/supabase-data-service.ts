import { 
  getSupabase, 
  isSupabaseConfigured, 
  getActiveSupabaseUrl,
  runSupabaseDiagnostics,
  SupabaseHealthReport,
  SUPABASE_FIX_PERMISSIONS_SQL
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
  ProfileSubmission
} from '../types/database.types';
import { ComprehensiveAlumniRecord } from '../data/mock-dataset';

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
    return isSupabaseConfigured && client !== null;
  }

  public getStatus(): SupabaseServiceStatus {
    return {
      ...this.lastStatus,
      isConfigured: isSupabaseConfigured,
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

  public async fetchAllProfiles(): Promise<ComprehensiveAlumniRecord[]> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return [];

    try {
      const { data, error } = await client
        .from('alumni_profiles')
        .select(`
          *,
          batch:batches(id, batch_number, display_name, admission_year, graduation_year, is_active),
          employment:employment_records(
            id, profile_id, company_id, custom_company_name, custom_job_title, 
            location_text, start_date, end_date, is_current, description,
            company:companies(id, name, slug, website_url, logo_path)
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
          )
        `)
        .eq('profile_state', 'active')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[Supabase] Error fetching alumni profiles:', error.message, error.code);
        this.lastStatus.lastErrorCode = error.code;
        this.lastStatus.lastErrorMessage = error.message;
        if (error.code === '42501' || error.message.toLowerCase().includes('permission denied')) {
          this.lastStatus.isPermissionDenied = true;
        }
        return [];
      }

      if (!data) return [];

      this.lastStatus.isPermissionDenied = false;
      this.lastStatus.lastErrorMessage = undefined;
      return data.map((row: any) => this.mapSupabaseRowToRecord(row));
    } catch (err: any) {
      console.warn('[Supabase] Unexpected error fetching profiles:', err);
      this.lastStatus.lastErrorMessage = err?.message;
      return [];
    }
  }

  public async fetchProfileBySlug(slug: string): Promise<ComprehensiveAlumniRecord | null> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return null;

    try {
      const { data, error } = await client
        .from('alumni_profiles')
        .select(`
          *,
          batch:batches(id, batch_number, display_name, admission_year, graduation_year, is_active),
          employment:employment_records(
            id, profile_id, company_id, custom_company_name, custom_job_title, 
            location_text, start_date, end_date, is_current, description,
            company:companies(id, name, slug, website_url, logo_path)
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
          )
        `)
        .eq('public_slug', slug)
        .eq('profile_state', 'active')
        .single();

      if (error || !data) return null;
      return this.mapSupabaseRowToRecord(data);
    } catch {
      return null;
    }
  }

  public async saveProfile(record: ComprehensiveAlumniRecord): Promise<{ success: boolean; error?: string }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return { success: false, error: 'Supabase client not initialized' };

    try {
      const { profile, employment, education, socials, activities } = record;

      // Ensure a valid program_id
      let validProgramId = profile.program_id;
      if (!validProgramId) {
        const { data: prog } = await client.from('academic_programs').select('id').limit(1).maybeSingle();
        if (prog?.id) {
          validProgramId = prog.id;
        }
      }

      // 1. Upsert Profile
      const profilePayload: any = {
        id: profile.id,
        public_slug: profile.slug,
        full_name: profile.official_name || profile.display_name,
        preferred_name: profile.display_name,
        batch_id: profile.batch_id,
        student_id_registry_id: profile.student_id_registry_id || null,
        profile_photo_path: profile.avatar_url || null,
        bio: profile.bio || null,
        division: profile.division || null,
        district: profile.district || null,
        upazila: profile.upazila || null,
        union_name: profile.union_name || null,
        contact_email: profile.private_email || null,
        phone_local: profile.phone || null,
        academic_status: profile.headline?.includes('Student') ? 'Undergraduate Student' : 'Graduated',
        career_status: profile.current_job_title || 'Professional',
        profile_state: 'active',
        publication_status: profile.profile_status || 'published',
        verification_status: profile.verification_status || 'unverified',
        source_type: 'alumni_self_submission',
        updated_at: new Date().toISOString()
      };

      if (validProgramId) {
        profilePayload.program_id = validProgramId;
      }

      const { error: profileError } = await client
        .from('alumni_profiles')
        .upsert(profilePayload, { onConflict: 'id' });

      if (profileError) {
        console.warn('[Supabase] Error upserting profile:', profileError.message);
        if (profileError.code === '42501') {
          this.lastStatus.isPermissionDenied = true;
        }
        return { success: false, error: profileError.message };
      }

      // 2. Sync Employment Records
      if (employment && employment.length > 0) {
        await client.from('employment_records').delete().eq('profile_id', profile.id);
        const empPayloads = employment.map((e, idx) => ({
          profile_id: profile.id,
          company_id: e.organization_id && e.organization_id.includes('-') && e.organization_id.length > 30 ? e.organization_id : null,
          custom_company_name: e.organization_id || null,
          custom_job_title: e.job_title,
          location_text: e.location_city || null,
          start_date: e.start_date ? `${e.start_date}-01-01` : null,
          end_date: e.end_date ? `${e.end_date}-01-01` : null,
          is_current: e.is_current,
          description: e.description || null,
          sort_order: idx
        }));
        await client.from('employment_records').insert(empPayloads);
      }

      // 3. Sync Education Records
      if (education && education.length > 0) {
        await client.from('education_history').delete().eq('profile_id', profile.id);
        const eduPayloads = education.map((ed, idx) => ({
          profile_id: profile.id,
          custom_institution_name: ed.institution,
          degree: ed.degree,
          field_of_study: ed.field_of_study || null,
          start_year: ed.start_year || null,
          end_year: ed.end_year || null,
          description: ed.description || null,
          sort_order: idx
        }));
        await client.from('education_history').insert(eduPayloads);
      }

      // 4. Sync Social Links
      if (socials && socials.length > 0) {
        await client.from('profile_social_links').delete().eq('profile_id', profile.id);
        const socPayloads = socials.map((s, idx) => ({
          profile_id: profile.id,
          platform: s.platform,
          url: s.url,
          label: s.platform,
          sort_order: idx
        }));
        await client.from('profile_social_links').insert(socPayloads);
      }

      return { success: true };
    } catch (err: any) {
      console.warn('[Supabase] Failed to save profile:', err);
      return { success: false, error: err?.message };
    }
  }

  // =========================================================================
  // 2. BATCHES & INSTITUTIONAL COHORTS
  // =========================================================================

  public async fetchBatches(): Promise<Batch[]> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return [];

    try {
      const { data, error } = await client
        .from('batches')
        .select('*')
        .eq('is_active', true)
        .order('batch_number', { ascending: true });

      if (error) {
        if (error.code === '42501') this.lastStatus.isPermissionDenied = true;
        return [];
      }

      if (!data) return [];

      return data.map((b: any) => ({
        id: b.id,
        program_id: b.program_id,
        batch_number: b.batch_number,
        name: b.display_name,
        code: `BB${b.batch_number}`,
        admission_year: b.admission_year,
        graduation_year: b.graduation_year,
        status: b.graduation_year ? 'graduated' : 'current',
        description: b.graduation_year 
          ? `Alumni cohort of BBA ${String(b.batch_number).padStart(2, '0')}.` 
          : `Undergraduate student cohort of BBA ${String(b.batch_number).padStart(2, '0')}.`,
        is_active: b.is_active,
        created_at: b.created_at,
        updated_at: b.updated_at
      }));
    } catch {
      return [];
    }
  }

  // =========================================================================
  // 3. COMPANIES & INDUSTRIES
  // =========================================================================

  public async fetchCompanies(): Promise<Organization[]> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return [];

    try {
      // First try 'companies' table
      const { data, error } = await client
        .from('companies')
        .select('*, industry:industries(*)')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (error) {
        if (error.code === '42501') this.lastStatus.isPermissionDenied = true;
        return [];
      }

      if (!data) return [];

      return data.map((c: any) => ({
        id: c.id,
        industry_id: c.industry_id,
        name: c.name,
        normalized_name: c.normalized_name,
        slug: c.slug,
        website: c.website_url,
        website_url: c.website_url,
        logo_url: c.logo_path,
        country: 'Bangladesh',
        headquarters_city: c.headquarters || 'Dhaka',
        description: c.description || undefined,
        is_active: c.is_active,
        is_verified: true,
        created_at: c.created_at,
        updated_at: c.updated_at
      }));
    } catch {
      return [];
    }
  }

  public async fetchIndustries(): Promise<Industry[]> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return [];

    try {
      const { data, error } = await client
        .from('industries')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (error || !data) return [];

      return data.map((ind: any) => ({
        id: ind.id,
        name: ind.name,
        slug: ind.slug,
        description: ind.description,
        is_active: ind.is_active,
        created_at: ind.created_at
      }));
    } catch {
      return [];
    }
  }

  public async saveCompany(org: Organization): Promise<boolean> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return false;

    try {
      const payload: any = {
        name: org.name,
        normalized_name: org.normalized_name || org.name.toLowerCase().trim(),
        slug: org.slug,
        website_url: org.website || org.website_url || null,
        logo_path: org.logo_url || null,
        industry_id: (org.industry_id && org.industry_id.length > 25) ? org.industry_id : null,
        description: org.description || null,
        headquarters: org.headquarters_city ? `${org.headquarters_city}, ${org.country || 'Bangladesh'}` : (org.country || 'Bangladesh'),
        is_active: org.is_active ?? true,
        updated_at: new Date().toISOString()
      };

      const { error } = await client
        .from('companies')
        .upsert(payload, { onConflict: 'slug' });

      if (error) {
        console.warn('[Supabase] Error saving company:', error.message);
        if (error.code === '42501') this.lastStatus.isPermissionDenied = true;
        return false;
      }
      return true;
    } catch (err) {
      console.warn('[Supabase] Failed to save company:', err);
      return false;
    }
  }

  public async deleteCompany(companyId: string): Promise<boolean> {
    const client = getSupabase();
    if (!this.isConnected() || !client) return false;

    try {
      const { error } = await client
        .from('companies')
        .delete()
        .eq('id', companyId);

      return !error;
    } catch {
      return false;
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
  // 5. SEED / SYNC LOCAL DATA TO SUPABASE
  // =========================================================================

  public async syncAllDataToSupabase(
    batches: Batch[],
    companies: Organization[],
    profiles: ComprehensiveAlumniRecord[]
  ): Promise<{
    success: boolean;
    syncedBatches: number;
    syncedCompanies: number;
    syncedProfiles: number;
    error?: string;
  }> {
    const client = getSupabase();
    if (!this.isConnected() || !client) {
      return {
        success: false,
        syncedBatches: 0,
        syncedCompanies: 0,
        syncedProfiles: 0,
        error: 'Supabase client is not connected'
      };
    }

    let syncedBatches = 0;
    let syncedCompanies = 0;
    let syncedProfiles = 0;

    try {
      // 1. Ensure Academic Program exists
      let programId = 'bba-iba-ru';
      const { data: existingProg } = await client
        .from('academic_programs')
        .select('id')
        .limit(1)
        .maybeSingle();

      if (existingProg?.id) {
        programId = existingProg.id;
      } else {
        const { data: newProg, error: progErr } = await client
          .from('academic_programs')
          .insert({
            name: 'Bachelor of Business Administration (BBA)',
            slug: 'bba',
            is_active: true
          })
          .select('id')
          .maybeSingle();

        if (newProg?.id) programId = newProg.id;
        else if (progErr && progErr.code === '42501') {
          return {
            success: false,
            syncedBatches: 0,
            syncedCompanies: 0,
            syncedProfiles: 0,
            error: 'Permission Denied (42501): Please run the SQL Grant Script in Supabase SQL Editor.'
          };
        }
      }

      // 2. Sync Batches
      for (const b of batches) {
        const batchPayload = {
          batch_number: b.batch_number,
          display_name: b.name,
          admission_year: b.admission_year || 2020,
          graduation_year: b.graduation_year || null,
          is_active: b.is_active ?? true,
          program_id: programId
        };

        const { error } = await client
          .from('batches')
          .upsert(batchPayload, { onConflict: 'program_id,batch_number' });

        if (!error) syncedBatches++;
      }

      // 3. Sync Companies
      for (const c of companies) {
        const companyPayload = {
          name: c.name,
          normalized_name: c.normalized_name || c.name.toLowerCase().trim(),
          slug: c.slug,
          website_url: c.website || c.website_url || null,
          logo_path: c.logo_url || null,
          headquarters: c.headquarters_city ? `${c.headquarters_city}, ${c.country || 'Bangladesh'}` : (c.country || 'Bangladesh'),
          is_active: true
        };

        const { error } = await client
          .from('companies')
          .upsert(companyPayload, { onConflict: 'slug' });

        if (!error) syncedCompanies++;
      }

      // 4. Sync Profiles
      for (const rec of profiles) {
        const res = await this.saveProfile(rec);
        if (res.success) syncedProfiles++;
      }

      return {
        success: true,
        syncedBatches,
        syncedCompanies,
        syncedProfiles
      };
    } catch (err: any) {
      return {
        success: false,
        syncedBatches,
        syncedCompanies,
        syncedProfiles,
        error: err?.message || 'Sync failed'
      };
    }
  }

  // =========================================================================
  // HELPER MAPPERS
  // =========================================================================

  private mapSupabaseRowToRecord(row: any): ComprehensiveAlumniRecord {
    const currentEmp = row.employment?.find((e: any) => e.is_current) || row.employment?.[0];
    const companyName = currentEmp?.company?.name || currentEmp?.custom_company_name;

    const profile: AlumniProfile = {
      id: row.id,
      user_id: row.user_id || null,
      batch_member_id: row.student_id_registry_id || null,
      batch_id: row.batch_id,
      slug: row.public_slug,
      official_name: row.full_name,
      display_name: row.preferred_name || row.full_name,
      headline: row.career_status || row.academic_status || '',
      bio: row.bio || '',
      avatar_url: row.profile_photo_path || '',
      
      current_job_title: currentEmp?.custom_job_title || undefined,
      current_organization_id: currentEmp?.company_id || undefined,
      current_organization_name: companyName || undefined,

      division: row.division || undefined,
      district: row.district || undefined,
      upazila: row.upazila || undefined,
      union_name: row.union_name || undefined,

      location_city: row.district || row.location_city || 'Rajshahi',
      location_country: 'Bangladesh',

      is_email_public: false,
      is_phone_public: false,
      is_directory_visible: row.profile_state === 'active' && row.publication_status === 'published',
      private_email: row.contact_email || undefined,
      phone: row.phone_local || undefined,

      profile_status: row.publication_status === 'published' ? 'published' : 'pending_review',
      verification_status: (row.verification_status as any) || 'unverified',
      
      created_at: row.created_at,
      updated_at: row.updated_at
    };

    const employment: EmploymentHistory[] = (row.employment || []).map((e: any) => ({
      id: e.id,
      profile_id: row.id,
      organization_id: e.company_id || e.company?.id || e.custom_company_name || 'org-general',
      job_title: e.custom_job_title || 'Alumnus',
      employment_type: 'full_time',
      location_city: e.location_text || row.district || 'Rajshahi',
      location_country: 'Bangladesh',
      start_date: e.start_date ? String(e.start_date).slice(0, 4) : '2023',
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

    const activities: ProfileActivity[] = (row.activities || []).map((a: any) => ({
      id: a.id,
      profile_id: row.id,
      activity_type: 'Club',
      name: a.custom_activity_name || 'Campus Activity',
      role: a.role_title || undefined,
      start_date: a.start_date || undefined,
      end_date: a.end_date || undefined,
      description: a.description || undefined,
      verification_status: 'verified',
      created_at: row.created_at
    }));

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
