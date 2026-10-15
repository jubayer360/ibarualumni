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

  private async syncSocialLinks(profileId: string, linkedinUrl?: string, facebookUrl?: string): Promise<void> {
    const client = getSupabase();
    if (!client || !profileId) return;

    try {
      const { error } = await client.rpc('replace_submitted_social_links', {
        p_profile_id: profileId,
        p_linkedin: linkedinUrl || '',
        p_facebook: facebookUrl || '',
      });
      if (!error) return;
    } catch {
      // Fall back if RPC is not deployed yet
    }

    try {
      await client
        .from('profile_social_links')
        .delete()
        .eq('profile_id', profileId)
        .in('platform', ['linkedin', 'facebook']);

      const links: Array<{ profile_id: string; platform: string; url: string; label: string; sort_order: number }> = [];
      if (linkedinUrl?.trim()) {
        let url = linkedinUrl.trim();
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = `https://${url}`;
        links.push({
          profile_id: profileId,
          platform: 'linkedin',
          url,
          label: 'LinkedIn',
          sort_order: 0,
        });
      }
      if (facebookUrl?.trim()) {
        let url = facebookUrl.trim();
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = `https://${url}`;
        links.push({
          profile_id: profileId,
          platform: 'facebook',
          url,
          label: 'Facebook',
          sort_order: 1,
        });
      }
      if (links.length > 0) {
        await client.from('profile_social_links').insert(links);
      }
    } catch (e) {
      console.warn('Could not sync social links:', e);
    }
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
      await this.syncSocialLinks(session.profileId, input.linkedinUrl, input.facebookUrl);
    }
    if (input.photo && session.profileId) {
      const uploaded = await this.uploadProfilePhoto(session.profileId, input.phone, input.photo);
      if (uploaded) session.photoUrl = uploaded;
    }
    if (session.profileId && (input.district || input.division || input.upazila)) {
      const saved = await this.save(studentId, input.phone, input);
      if (saved.ok) return saved;
    }
    return { ok: true, session };
  }

  public async login(studentId: string, phone: string): Promise<{ ok: true; session: StudentSession } | { ok: false; message: string }> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const roll = studentId.replace(/\D/g, '');
    let data: any = null;
    let error: any = null;
    if (roll) {
      const res = await client.rpc('login_student_account', { p_student_id: roll, p_phone: phone });
      data = res.data;
      error = res.error;
      if (!data?.success) {
        const fallback = await client.rpc('login_alumni_account', { p_phone: phone });
        if (fallback.data?.success) {
          data = fallback.data;
          error = fallback.error;
        }
      }
    } else {
      const res = await client.rpc('login_alumni_account', { p_phone: phone });
      data = res.data;
      error = res.error;
    }
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, message: messageFrom(error, row) };
    const session = asSession(row, phone);
    if (session.profileId) {
      try {
        const { data: socials } = await client
          .from('profile_social_links')
          .select('platform, url')
          .eq('profile_id', session.profileId);
        if (socials && Array.isArray(socials)) {
          const li = socials.find((s: any) => s.platform === 'linkedin');
          const fb = socials.find((s: any) => s.platform === 'facebook');
          if (li) session.linkedinUrl = li.url;
          if (fb) session.facebookUrl = fb.url;
        }
      } catch (e) {
        console.warn('Could not load social links during login:', e);
      }
    }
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
      await this.syncSocialLinks(session.profileId, input.linkedinUrl, input.facebookUrl);
    }
    if (input.photo && session.profileId) {
      const uploaded = await this.uploadProfilePhoto(session.profileId, phone, input.photo);
      if (uploaded) session.photoUrl = uploaded;
    }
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
      await this.syncSocialLinks(String(row.profile_id), input.linkedinUrl, input.facebookUrl);
    }
    const session = asSession(row || {}, input.phone, { linkedinUrl: input.linkedinUrl, facebookUrl: input.facebookUrl });
    if (input.photo && session.profileId) {
      const uploaded = await this.uploadProfilePhoto(session.profileId, input.phone, input.photo);
      if (uploaded) session.photoUrl = uploaded;
    }
    return { ok: true, session };
  }

  public async uploadProfilePhoto(profileId: string, phone: string, photo: Blob): Promise<string | null> {
    const client = getSupabase();
    if (!client || !profileId) return null;
    const path = `${profileId}.jpg`;
    const upload = await client.storage.from(STORAGE_BUCKETS.PROFILE_PHOTOS).upload(path, photo, {
      upsert: true,
      contentType: 'image/jpeg',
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
