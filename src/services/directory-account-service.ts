import { publicBatchName } from '../lib/batch-label';
import { getSupabase, profilePhotoPublicUrl, STORAGE_BUCKETS } from '../lib/supabase';
import { StudentSession } from '../lib/session';
import { RoleDraft } from '../components/submission/RoleHistoryFields';
import { AchievementDraft } from '../components/profile/AchievementFields';

export interface DirectoryBatch {
  id: string;
  display_name: string;
  batch_number: number;
  graduation_year: number | null;
}

export interface ProfileInput {
  fullName: string;
  phone: string;
  batchId: string;
  graduationYear: number | null;
  email: string;
  headline: string;
  bio: string;
  linkedinUrl?: string;
  facebookUrl?: string;
  studentId?: string;
  district?: string;
  division?: string;
  upazila?: string;
  photo?: Blob | null;
  /** Let other members see the phone number and email. */
  contactVisible?: boolean;
  employment: RoleDraft[];
  achievements: AchievementDraft[];
}

function rolesPayload(roles: RoleDraft[]) {
  return roles
    .filter((role) => role.organization_name.trim() && role.job_title.trim())
    .map((role) => ({
      organization_name: role.organization_name.trim(),
      job_title: role.job_title.trim(),
      employment_type: role.employment_type,
      start_year: role.start_year,
      end_year: role.end_year,
      is_current: role.is_current,
    }));
}

function achievementsPayload(items: AchievementDraft[]) {
  return items.map((item) => ({
    kind: item.kind,
    company_name: item.company_name.trim(),
    title: item.title.trim(),
    year: item.year.trim(),
    experience: item.experience.trim(),
    event_name: item.event_name.trim(),
    position: item.position,
    organizer: item.organizer.trim(),
    details: item.details.trim(),
  }));
}

function asSession(
  data: Record<string, unknown>,
  fallbackPhone: string,
  fallbackSocials?: { linkedinUrl?: string; facebookUrl?: string }
): StudentSession {
  const employment = Array.isArray(data.employment) ? data.employment : [];
  const achievements = Array.isArray(data.achievements) ? data.achievements : [];
  return {
    profileId: String(data.profile_id),
    studentId: String(data.student_id || ''),
    phone: String(data.phone || fallbackPhone),
    displayName: String(data.full_name || ''),
    batchId: String(data.batch_id || ''),
    batchName: publicBatchName(String(data.batch_name || '')),
    graduationYear: typeof data.graduation_year === 'number' ? data.graduation_year : null,
    email: String(data.email || ''),
    headline: String(data.headline || ''),
    bio: String(data.bio || ''),
    linkedinUrl: String(data.linkedin_url || fallbackSocials?.linkedinUrl || ''),
    facebookUrl: String(data.facebook_url || fallbackSocials?.facebookUrl || ''),
    district: String(data.district || ''),
    division: String(data.division || ''),
    upazila: String(data.upazila || ''),
    photoUrl: profilePhotoPublicUrl(String(data.profile_photo_path || '')),
    contactVisible: data.contact_visible !== false,
    employment: employment.map((role) => {
      const row = role as Record<string, unknown>;
      return {
        organization_name: String(row.organization_name || ''),
        job_title: String(row.job_title || ''),
        employment_type: String(row.employment_type || 'full_time'),
        start_year: String(row.start_year || ''),
        end_year: row.end_year ? String(row.end_year) : '',
        is_current: Boolean(row.is_current),
      };
    }),
    achievements: achievements.map((item) => {
      const row = item as Record<string, unknown>;
      return {
        kind: row.kind === 'competition' ? 'competition' as const : 'campus_ambassador' as const,
        company_name: String(row.company_name || ''),
        title: String(row.title || ''),
        year: row.year ? String(row.year) : '',
        experience: String(row.experience || ''),
        event_name: String(row.event_name || ''),
        position: String(row.position || 'Champion'),
        organizer: String(row.organizer || ''),
        details: String(row.details || ''),
      };
    }),
  };
}

function messageFrom(error: { message?: string } | null, data: Record<string, unknown> | null): string {
  if (data?.status === 'already_registered' || data?.status === 'already_used') {
    return 'This student ID already has an account. Log in with the phone number used at sign up.';
  }
  if (data?.status === 'not_found') {
    return 'No account matches this student ID and phone number.';
  }
  return error?.message || 'Something went wrong. Try again.';
}

class DirectoryAccountService {
  public async listBatches(): Promise<DirectoryBatch[]> {
    const client = getSupabase();
    if (!client) return [];
    const { data, error } = await client
      .from('batches')
      .select('id, display_name, batch_number, graduation_year')
      .eq('is_active', true)
      .order('batch_number');
    if (error || !data) return [];
    return data.map((row) => ({
      ...row,
      display_name: publicBatchName(String(row.display_name || '')),
    })) as DirectoryBatch[];
  }

  public async lookupRoll(studentId: string): Promise<{ ok: true; officialName: string; batchId: string; batchName: string; graduationYear: number | null } | { ok: false; message: string }> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('lookup_student_roll', { p_student_id: studentId.replace(/\D/g, '') });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) {
      if (row?.status === 'already_used') {
        return { ok: false, message: 'This student ID already has an account. Log in with the phone number used at sign up.' };
      }
      if (row?.status === 'not_found') {
        return { ok: false, message: 'This student ID is not found. Send an Email to hi@jubayer.pro, attaching your student id, admit card and HSC registration number' };
      }
      return { ok: false, message: messageFrom(error, row) };
    }
    return {
      ok: true,
      officialName: String(row.official_name || ''),
      batchId: String(row.batch_id || ''),
      batchName: publicBatchName(String(row.batch_name || '')),
      graduationYear: typeof row.graduation_year === 'number' ? row.graduation_year : null,
    };
  }

  private async syncSocialLinks(profileId: string, phone: string, linkedinUrl?: string, facebookUrl?: string): Promise<void> {
    const client = getSupabase();
    if (!client || !profileId) return;
    const { error } = await client.rpc('replace_submitted_social_links', {
      p_profile_id: profileId,
      p_phone: phone,
      p_linkedin: linkedinUrl || '',
      p_facebook: facebookUrl || '',
    });
    if (error) console.warn('Could not save social links:', error.message);
  }

  public async register(studentId: string, input: ProfileInput): Promise<{ ok: true; session: StudentSession } | { ok: false; message: string }> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('register_student_account', {
      p_student_id: studentId.replace(/\D/g, ''),
      p_full_name: input.fullName,
      p_phone: input.phone,
      p_batch_id: input.batchId,
      p_graduation_year: input.graduationYear,
      p_email: input.email,
      p_headline: input.headline,
      p_bio: input.bio,
      p_employment: rolesPayload(input.employment),
      p_achievements: achievementsPayload(input.achievements),
    });
    const row = (data || null) as Record<string, unknown> | null;
    if (row?.status === 'not_found') {
      return { ok: false, message: 'This student ID is not found. Send an Email to hi@jubayer.pro, attaching your student id, admit card and HSC registration number' };
    }
    if (error || !row?.success) return { ok: false, message: messageFrom(error, row) };
    const session = asSession(row, input.phone, { linkedinUrl: input.linkedinUrl, facebookUrl: input.facebookUrl });
    if (session.profileId && (input.linkedinUrl || input.facebookUrl)) {
      await this.syncSocialLinks(session.profileId, input.phone, input.linkedinUrl, input.facebookUrl);
    }
    if (input.photo && session.profileId) {
      const uploaded = await this.uploadProfilePhoto(session.profileId, input.phone, input.photo);
      if (uploaded) session.photoUrl = uploaded;
    }
    if (session.profileId && (input.district || input.division || input.upazila)) {
      const saved = await this.save(studentId, input.phone, input);
      if (saved.ok) return saved;
    }
    await this.applyContactVisibility(session, input.phone, input.contactVisible);
    return { ok: true, session };
  }

  public async login(studentId: string, phone: string): Promise<{ ok: true; session: StudentSession } | { ok: false; message: string }> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const roll = studentId.replace(/\D/g, '');
    if (!roll) return { ok: false, message: 'Enter your student ID.' };
    const { data, error } = await client.rpc('login_student_account', { p_student_id: roll, p_phone: phone });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, message: messageFrom(error, row) };
    const session = asSession(row, phone);
    return { ok: true, session };
  }

  public async save(studentId: string, phone: string, input: ProfileInput): Promise<{ ok: true; session: StudentSession } | { ok: false; message: string }> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('save_student_profile', {
      p_student_id: (input.studentId || studentId).replace(/\D/g, ''),
      p_phone: phone,
      p_full_name: input.fullName,
      p_batch_id: input.batchId,
      p_graduation_year: input.graduationYear,
      p_email: input.email,
      p_headline: input.headline,
      p_bio: input.bio,
      p_employment: rolesPayload(input.employment),
      p_achievements: achievementsPayload(input.achievements),
      p_district: input.district || null,
      p_division: input.division || null,
      p_upazila: input.upazila || null,
    });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, message: messageFrom(error, row) };
    const session = asSession(row, phone, { linkedinUrl: input.linkedinUrl, facebookUrl: input.facebookUrl });
    if (session.profileId && (input.linkedinUrl || input.facebookUrl)) {
      await this.syncSocialLinks(session.profileId, phone, input.linkedinUrl, input.facebookUrl);
    }
    if (input.photo && session.profileId) {
      const uploaded = await this.uploadProfilePhoto(session.profileId, phone, input.photo);
      if (uploaded) session.photoUrl = uploaded;
    }
    await this.applyContactVisibility(session, phone, input.contactVisible);
    return { ok: true, session };
  }

  public async submitAlumni(input: ProfileInput): Promise<{ ok: true; session: StudentSession } | { ok: false; message: string }> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('submit_alumni_profile', {
      p_full_name: input.fullName,
      p_phone: input.phone,
      p_batch_id: input.batchId,
      p_graduation_year: input.graduationYear,
      p_email: input.email,
      p_headline: input.headline,
      p_bio: input.bio,
      p_employment: rolesPayload(input.employment),
      p_achievements: achievementsPayload(input.achievements),
      p_student_id: (input.studentId || '').replace(/\D/g, '') || null,
      p_district: input.district || null,
      p_division: input.division || null,
      p_upazila: input.upazila || null,
    });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, message: messageFrom(error, row) };
    if (row?.profile_id && (input.linkedinUrl || input.facebookUrl)) {
      await this.syncSocialLinks(String(row.profile_id), input.phone, input.linkedinUrl, input.facebookUrl);
    }
    const session = asSession(row || {}, input.phone, { linkedinUrl: input.linkedinUrl, facebookUrl: input.facebookUrl });
    if (input.photo && session.profileId) {
      const uploaded = await this.uploadProfilePhoto(session.profileId, input.phone, input.photo);
      if (uploaded) session.photoUrl = uploaded;
    }
    await this.applyContactVisibility(session, input.phone, input.contactVisible);
    return { ok: true, session };
  }

  /** Saves the contact sharing choice when it differs from what the account has, and updates the session. */
  private async applyContactVisibility(session: StudentSession, phone: string, visible?: boolean): Promise<void> {
    if (visible === undefined || !session.profileId || session.contactVisible === visible) return;
    const client = getSupabase();
    if (!client) return;
    const { data, error } = await client.rpc('set_contact_visibility', {
      p_profile_id: session.profileId,
      p_phone: phone,
      p_visible: visible,
    });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) {
      console.warn('Could not save contact sharing:', error?.message || row?.status);
      return;
    }
    session.contactVisible = row.contact_visible !== false;
  }

  public async uploadProfilePhoto(profileId: string, phone: string, photo: Blob): Promise<string | null> {
    const client = getSupabase();
    if (!client || !profileId) return null;
    // A fresh object per upload: the bucket does not allow overwriting another member's photo.
    const path = `${profileId}/${crypto.randomUUID()}.jpg`;
    const upload = await client.storage.from(STORAGE_BUCKETS.PROFILE_PHOTOS).upload(path, photo, {
      upsert: false,
      contentType: 'image/jpeg',
      cacheControl: '31536000',
    });
    if (upload.error) return null;
    const { data, error } = await client.rpc('set_profile_photo', {
      p_profile_id: profileId,
      p_phone: phone,
      p_path: path,
    });
    if (error || !(data as { success?: boolean } | null)?.success) return null;
    return profilePhotoPublicUrl(path);
  }
}

export const directoryAccountService = new DirectoryAccountService();
