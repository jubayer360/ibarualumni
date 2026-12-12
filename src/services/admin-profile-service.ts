import { getSupabase, profilePhotoPublicUrl, STORAGE_BUCKETS } from '../lib/supabase';
import { adminAuthService } from './admin-auth-service';
import { AchievementDraft } from '../components/profile/AchievementFields';
import { RoleDraft } from '../components/submission/RoleHistoryFields';
import { ProfileInput } from './directory-account-service';

import { ProfileSubmission } from '../types/database.types';

export interface AdminProfileRow {
  id: string;
  full_name: string;
  phone: string | null;
  batch_id: string | null;
  batch_name: string | null;
  publication_status: string;
  student_id: string | null;
  /** False for roster IDs that have not signed up yet. */
  signed_up: boolean;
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
    return (Array.isArray(data) ? data : []).map((row) => {
      const item = row as AdminProfileRow;
      return {
        ...item,
        batch_id: item.batch_id || null,
        signed_up: true,
      };
    });
  },

  async pendingUpdates(): Promise<Array<Record<string, unknown>>> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_pending_updates');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data as Array<Record<string, unknown>> : [];
  },

  async listSubmissions(): Promise<ProfileSubmission[]> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_list_submissions');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? (data as unknown as ProfileSubmission[]) : [];
  },

  async deleteSubmission(submissionId: string, reason?: string): Promise<void> {
    const client = await asAdmin();
    const { error } = await client.rpc('admin_delete_submission', {
      p_submission_id: submissionId,
      p_reason: reason || null,
    });
    if (error) throw new Error(error.message);
  },

  /** Records the decision. On approval also sends the welcome email and returns a sentence about how that went. */
  async decideSubmission(submissionId: string, action: 'approved' | 'rejected' | 'returned_for_changes', note: string): Promise<string> {
    const client = await asAdmin();
    const { error } = await client.rpc('admin_decide_submission', {
      p_submission_id: submissionId,
      p_action: action,
      p_note: note,
    });
    if (error) throw new Error(error.message);
    if (action !== 'approved') return '';
    return adminProfileService.sendApprovalEmail(submissionId);
  },

  /** Sends the approval welcome email for an approved submission. Never throws; returns a status sentence. */
  async sendApprovalEmail(submissionId: string): Promise<string> {
    return adminProfileService.invokeApprovalEmail({ submission_id: submissionId });
  },

  /** Sends the welcome email again to a published profile's current address. Never throws; returns a status sentence. */
  async resendApprovalEmail(profileId: string): Promise<string> {
    return adminProfileService.invokeApprovalEmail({ profile_id: profileId, resend: true });
  },

  async invokeApprovalEmail(body: Record<string, unknown>): Promise<string> {
    try {
      const client = await asAdmin();
      const { data, error } = await client.functions.invoke('send-approval-email', { body });
      if (error) {
        let detail = error.message;
        const response = (error as { context?: Response }).context;
        if (response && typeof response.json === 'function') {
          const body = await response.json().catch(() => null);
          if (body?.error) detail = body.error;
        }
        return `The welcome email could not be sent: ${detail}`;
      }
      const result = (data || {}) as { status?: string; to?: string };
      if (result.status === 'sent') return `Welcome email sent to ${result.to}.`;
      if (result.status === 'already_sent') {
        return body.resend
          ? 'The welcome email was sent less than two minutes ago. Wait a little before sending it again.'
          : 'The welcome email was already sent earlier.';
      }
      if (result.status === 'no_email') return 'This profile has no email, so no welcome email was sent.';
      return 'The welcome email status is unknown.';
    } catch (err) {
      return `The welcome email could not be sent: ${err instanceof Error ? err.message : String(err)}`;
    }
  },

  async companyRequests(): Promise<CompanyRequest[]> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_company_requests');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data as CompanyRequest[] : [];
  },

  /** Clears a company request for good, for names that should not become a company. */
  async dismissCompanyRequest(requestId: string): Promise<void> {
    const client = await asAdmin();
    const { error } = await client.rpc('admin_dismiss_company_request', { p_request_id: requestId });
    if (error) throw new Error(error.message);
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
      p_division: input.division ?? null,
      p_district: input.district ?? null,
      p_upazila: input.upazila ?? null,
      p_linkedin: input.linkedinUrl ?? null,
      p_facebook: input.facebookUrl ?? null,
    });
    if (error) throw new Error(error.message);
  },

  /** Sets the country the member lives in (footprint world map). */
  async setCountry(profileId: string, country: string): Promise<void> {
    const client = await asAdmin();
    const { error } = await client.rpc('admin_set_profile_country', { p_profile_id: profileId, p_country: country });
    if (error) throw new Error(error.message);
  },

  /** Uploads a new photo for the profile, or removes it when photo is null. Returns the new public URL. */
  async setPhoto(profileId: string, photo: Blob | null): Promise<string> {
    const client = await asAdmin();
    let path = '';
    if (photo) {
      // A fresh object per upload: the bucket does not allow overwriting an existing photo.
      path = `${profileId}/${crypto.randomUUID()}.jpg`;
      const upload = await client.storage.from(STORAGE_BUCKETS.PROFILE_PHOTOS).upload(path, photo, {
        upsert: false,
        contentType: 'image/jpeg',
        cacheControl: '31536000',
      });
      if (upload.error) throw new Error(`The photo could not be uploaded: ${upload.error.message}`);
    }
    const { error } = await client.rpc('admin_set_profile_photo', { p_profile_id: profileId, p_path: path });
    if (error) throw new Error(error.message);
    return profilePhotoPublicUrl(path);
  },

  async deleteProfileSignup(profileId: string): Promise<{ ok: boolean; error?: string }> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_delete_profile_signup', {
      p_profile_id: profileId,
    });
    if (error) return { ok: false, error: error.message };
    const row = data as { success?: boolean; error?: string } | null;
    if (row && row.success === false) {
      return { ok: false, error: row.error || 'Could not delete sign-up status.' };
    }
    return { ok: true };
  },
};
