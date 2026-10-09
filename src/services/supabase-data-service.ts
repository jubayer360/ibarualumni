import { supabase, isSupabaseConfigured } from '../lib/supabase';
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

export class SupabaseDataService {
  private static instance: SupabaseDataService;

  public static getInstance(): SupabaseDataService {
    if (!SupabaseDataService.instance) {
      SupabaseDataService.instance = new SupabaseDataService();
    }
    return SupabaseDataService.instance;
  }

  public isConnected(): boolean {
    return isSupabaseConfigured && supabase !== null;
  }

  // =========================================================================
  // 1. ALUMNI PROFILES & RELATIONAL RECORDS
  // =========================================================================

  public async fetchAllProfiles(): Promise<ComprehensiveAlumniRecord[]> {
    if (!this.isConnected() || !supabase) return [];

    try {
      const { data, error } = await supabase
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
        console.warn('[Supabase] Error fetching alumni profiles:', error.message);
        return [];
      }

      if (!data) return [];

      return data.map((row: any) => this.mapSupabaseRowToRecord(row));
    } catch (err) {
      console.warn('[Supabase] Unexpected error fetching profiles:', err);
      return [];
    }
  }

  public async fetchProfileBySlug(slug: string): Promise<ComprehensiveAlumniRecord | null> {
    if (!this.isConnected() || !supabase) return null;

    try {
      const { data, error } = await supabase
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

  public async saveProfile(record: ComprehensiveAlumniRecord): Promise<boolean> {
    if (!this.isConnected() || !supabase) return false;

    try {
      const { profile, employment, education, socials, activities } = record;

      // 1. Upsert Profile
      const profilePayload = {
        id: profile.id,
        public_slug: profile.slug,
        full_name: profile.official_name || profile.display_name,
        preferred_name: profile.display_name,
        batch_id: profile.batch_id,
        program_id: profile.program_id || '11111111-1111-1111-1111-111111111111',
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

      const { error: profileError } = await supabase
        .from('alumni_profiles')
        .upsert(profilePayload, { onConflict: 'id' });

      if (profileError) {
        console.warn('[Supabase] Error upserting profile:', profileError.message);
        return false;
      }

      // 2. Sync Employment Records
      if (employment) {
        await supabase.from('employment_records').delete().eq('profile_id', profile.id);
        if (employment.length > 0) {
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
          await supabase.from('employment_records').insert(empPayloads);
        }
      }

      // 3. Sync Education Records
      if (education) {
        await supabase.from('education_history').delete().eq('profile_id', profile.id);
        if (education.length > 0) {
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
          await supabase.from('education_history').insert(eduPayloads);
        }
      }

      // 4. Sync Social Links
      if (socials) {
        await supabase.from('profile_social_links').delete().eq('profile_id', profile.id);
        if (socials.length > 0) {
          const socPayloads = socials.map((s, idx) => ({
            profile_id: profile.id,
            platform: s.platform,
            url: s.url,
            label: s.platform,
            sort_order: idx
          }));
          await supabase.from('profile_social_links').insert(socPayloads);
        }
      }

      return true;
    } catch (err) {
      console.warn('[Supabase] Failed to save profile:', err);
      return false;
    }
  }

  // =========================================================================
  // 2. BATCHES & INSTITUTIONAL COHORTS
  // =========================================================================

  public async fetchBatches(): Promise<Batch[]> {
    if (!this.isConnected() || !supabase) return [];

    try {
      const { data, error } = await supabase
        .from('batches')
        .select('*')
        .eq('is_active', true)
        .order('batch_number', { ascending: true });

      if (error || !data) return [];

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
    if (!this.isConnected() || !supabase) return [];

    try {
      const { data, error } = await supabase
        .from('companies')
        .select('*, industry:industries(*)')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (error || !data) return [];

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
    if (!this.isConnected() || !supabase) return [];

    try {
      const { data, error } = await supabase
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

  // =========================================================================
  // 4. STUDENT ID CLAIM & REGISTRY
  // =========================================================================

  public async verifyStudentIdInRegistry(studentId: string): Promise<{
    found: boolean;
    registryId?: string;
    batchId?: string;
    claimStatus?: 'available' | 'claimed' | 'disabled';
  }> {
    if (!this.isConnected() || !supabase) {
      return { found: false };
    }

    try {
      const { data, error } = await supabase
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
    if (!this.isConnected() || !supabase) return false;

    try {
      const { error } = await supabase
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
  // 5. SUBMISSIONS ENGINE
  // =========================================================================

  public async createSubmission(submission: ProfileSubmission): Promise<boolean> {
    if (!this.isConnected() || !supabase) return false;

    try {
      // 1. Insert into submissions
      const { data: subData, error: subError } = await supabase
        .from('submissions')
        .insert({
          id: submission.id,
          submission_type: submission.submission_type || 'new_profile',
          status: 'pending',
          source_type: submission.submission_type === 'student_onboarding' ? 'student_onboarding' : 'alumni_self_submission',
          summary: `${submission.submitter_name} (${submission.batch_code})`,
          current_version: 1
        })
        .select()
        .single();

      if (subError) {
        console.warn('[Supabase] Submission error:', subError.message);
        return false;
      }

      // 2. Insert Version payload
      const versionPayload = {
        submission_id: subData.id,
        version_number: 1,
        payload: {
          submitter_name: submission.submitter_name,
          submitter_email: submission.submitter_email,
          submitter_phone: submission.submitter_phone,
          student_id: submission.student_id,
          batch_code: submission.batch_code,
          ...submission.submission_data
        },
        validation_result: { isValid: true }
      };

      await supabase.from('submission_versions').insert(versionPayload);
      return true;
    } catch (err) {
      console.warn('[Supabase] Failed to persist submission:', err);
      return false;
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
