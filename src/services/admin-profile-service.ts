import { getSupabase } from '../lib/supabase';
import { adminAuthService } from './admin-auth-service';
import { AchievementDraft } from '../components/profile/AchievementFields';
import { RoleDraft } from '../components/submission/RoleHistoryFields';
import { ProfileInput } from './directory-account-service';

export interface AdminProfileRow {
  id: string;
  full_name: string;
  phone: string | null;
  batch_name: string | null;
  publication_status: string;
  student_id: string | null;
}

export interface CompanyRequest {
  id: string;
  company_name: string;
  profile_id: string | null;
  person_name: string | null;
  source: string | null;
  created_at: string;
}

async function asAdmin() {
  const session = await adminAuthService.ensureSupabaseSession();
  if (!session.ok) throw new Error(session.error || 'Sign in as Super Admin.');
  const client = getSupabase();
  if (!client) throw new Error('The directory database is not connected.');
  return client;
}

export const adminProfileService = {
  async listProfiles(): Promise<AdminProfileRow[]> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_list_profiles');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data as AdminProfileRow[] : [];
  },

  async pendingUpdates(): Promise<Array<Record<string, unknown>>> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_pending_updates');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data as Array<Record<string, unknown>> : [];
  },

  async decideSubmission(submissionId: string, action: 'approved' | 'rejected' | 'returned_for_changes', note: string): Promise<void> {
    const client = await asAdmin();
    const { error } = await client.rpc('admin_decide_submission', {
      p_submission_id: submissionId,
      p_action: action,
      p_note: note,
    });
    if (error) throw new Error(error.message);
  },

  async companyRequests(): Promise<CompanyRequest[]> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_company_requests');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data as CompanyRequest[] : [];
  },

  async load(profileId: string): Promise<Record<string, unknown>> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_profile_payload', { p_profile_id: profileId });
    if (error) throw new Error(error.message);
    return (data || {}) as Record<string, unknown>;
  },

  async save(profileId: string, input: ProfileInput): Promise<void> {
    const client = await asAdmin();
    const { error } = await client.rpc('admin_save_profile', {
      p_profile_id: profileId,
      p_full_name: input.fullName,
      p_phone: input.phone,
      p_batch_id: input.batchId,
      p_graduation_year: input.graduationYear,
      p_email: input.email,
      p_headline: input.headline,
      p_bio: input.bio,
      p_employment: input.employment.map((role: RoleDraft) => ({
        organization_name: role.organization_name.trim(),
        job_title: role.job_title.trim(),
        employment_type: role.employment_type,
        start_year: role.start_year,
        end_year: role.end_year,
        is_current: role.is_current,
      })),
      p_achievements: input.achievements.map((item: AchievementDraft) => ({
        kind: item.kind,
        company_name: item.company_name.trim(),
        title: item.title.trim(),
        year: item.year.trim(),
        experience: item.experience.trim(),
        event_name: item.event_name.trim(),
        position: item.position,
        organizer: item.organizer.trim(),
        details: item.details.trim(),
      })),
    });
    if (error) throw new Error(error.message);
  },
};
