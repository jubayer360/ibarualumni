import { publicBatchName } from '../lib/batch-label';
import { getSupabase, profilePhotoPublicUrl, STORAGE_BUCKETS } from '../lib/supabase';
import { clearStudentSession, StudentSession } from '../lib/session';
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
  /** Whether the phone number is also on WhatsApp. Defaults to yes. */
  phoneIsWhatsapp?: boolean;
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
  /** Country the member lives in. Defaults to Bangladesh. */
  country?: string;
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
  fallback: { token?: string; phone?: string; linkedinUrl?: string; facebookUrl?: string } = {}
): StudentSession {
  const employment = Array.isArray(data.employment) ? data.employment : [];
  const achievements = Array.isArray(data.achievements) ? data.achievements : [];
  return {
    profileId: String(data.profile_id),
    studentId: String(data.student_id || ''),
    token: String(data.session_token || fallback.token || ''),
    verificationStatus: String(data.verification_status || 'unverified'),
    phone: String(data.phone || fallback.phone || ''),
    phoneIsWhatsapp: data.phone_is_whatsapp !== false,
    displayName: String(data.full_name || ''),
    batchId: String(data.batch_id || ''),
    batchName: publicBatchName(String(data.batch_name || '')),
    graduationYear: typeof data.graduation_year === 'number' ? data.graduation_year : null,
    email: String(data.email || ''),
    headline: String(data.headline || ''),
    bio: String(data.bio || ''),
    linkedinUrl: String(data.linkedin_url || fallback.linkedinUrl || ''),
    facebookUrl: String(data.facebook_url || fallback.facebookUrl || ''),
    district: String(data.district || ''),
    division: String(data.division || ''),
    upazila: String(data.upazila || ''),
    country: String(data.country || 'Bangladesh'),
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

export const OFFICIAL_EMAIL = 'hello.iba.ru@gmail.com';
/** A message starting with this is shown as the frozen-ID notice; the student's name follows it. */
export const FROZEN_ID_PREFIX = '__frozen_id__:';

const NOT_ON_ROSTER = 'This student ID is not found. Send an Email to hello.iba.ru@gmail.com, attaching your student id, admit card and HSC registration number';

/** Plain-language text for a status the auth RPCs and the email function return. */
function authMessage(status: string | undefined, retry?: number): string {
  switch (status) {
    case 'not_found':
      return NOT_ON_ROSTER;
    case 'not_registered':
      return 'This student ID has no account yet. Join the Network to create one.';
    case 'already_used':
    case 'already_registered':
      return 'This student ID already has an account. Log in instead.';
    case 'no_email':
      return 'There is no email address on this account. Email hello.iba.ru@gmail.com and an admin will help you.';
    case 'invalid_email':
      return 'Enter a valid email address.';
    case 'no_email_on_file':
      return FROZEN_ID_PREFIX;
    case 'wait':
      return `A code was just sent. You can ask for another in ${retry ?? 60} seconds.`;
    case 'too_many':
      return 'Too many codes were requested. Try again in an hour.';
    case 'wrong_code':
      return 'That code is not right. Check the email and try again.';
    case 'expired':
      return 'This code has expired or was already used. Ask for a new one.';
    case 'too_many_attempts':
      return 'Too many wrong tries. Ask for a new code.';
    case 'email_changed':
      return 'The email changed after the code was sent. Ask for a new code.';
    case 'invalid':
      return 'The student ID or password is not right.';
    case 'locked':
      return `Too many wrong passwords. Try again in ${retry ?? 15} minutes, or log in with an emailed code.`;
    case 'password_not_set':
      return 'This account has no password yet. Use the emailed code to set one.';
    case 'invalid_session':
      return 'Your login expired. Log in again.';
    case 'same_email':
      return 'That is already the email on your account.';
    case 'email_in_use':
      return 'Another account already uses this email. Use a different one.';
    default:
      return 'Something went wrong. Try again.';
  }
}

function messageFrom(error: { message?: string } | null, data: Record<string, unknown> | null): string {
  if (data && typeof data.status === 'string') {
    if (data.status === 'weak_password' && typeof data.message === 'string') return data.message;
    return authMessage(data.status, typeof data.retry_minutes === 'number' ? data.retry_minutes : undefined);
  }
  return error?.message || 'Something went wrong. Try again.';
}

export type OtpPurpose = 'login' | 'signup';
export type LoginState = 'has_password' | 'needs_otp' | 'not_registered';
type Failure = { ok: false; message: string; status?: string };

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

  public async lookupRoll(studentId: string): Promise<{ ok: true; officialName: string; batchId: string; batchName: string; graduationYear: number | null; emailOtp: boolean } | { ok: false; message: string }> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('lookup_student_roll', { p_student_id: studentId.replace(/\D/g, '') });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) {
      if (row?.status === 'already_used') {
        return { ok: false, message: authMessage('already_used') };
      }
      if (row?.status === 'not_found') {
        return { ok: false, message: NOT_ON_ROSTER };
      }
      if (row?.status === 'no_email_on_file') {
        return { ok: false, message: FROZEN_ID_PREFIX + String(row.official_name || '') };
      }
      return { ok: false, message: messageFrom(error, row) };
    }
    return {
      ok: true,
      officialName: String(row.official_name || ''),
      batchId: String(row.batch_id || ''),
      batchName: publicBatchName(String(row.batch_name || '')),
      graduationYear: typeof row.graduation_year === 'number' ? row.graduation_year : null,
      emailOtp: row.email_otp === true,
    };
  }

  /** Saves LinkedIn / Facebook for a logged-in account. */
  private async syncSocialLinks(profileId: string, token: string, linkedinUrl?: string, facebookUrl?: string): Promise<void> {
    const client = getSupabase();
    if (!client || !profileId) return;
    const { error } = await client.rpc('replace_submitted_social_links', {
      p_profile_id: profileId,
      p_token: token,
      p_linkedin: linkedinUrl || '',
      p_facebook: facebookUrl || '',
    });
    if (error) console.warn('Could not save social links:', error.message);
  }

  /** Emails a 6-digit code. Sign-up codes go to `email`; login codes go to the address on the account. */
  public async requestOtp(
    purpose: OtpPurpose,
    studentId: string,
    email?: string
  ): Promise<{ ok: true; maskedEmail: string } | Failure> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.functions.invoke('send-otp-email', {
      body: { purpose, student_id: studentId.replace(/\D/g, ''), email: email || undefined },
    });
    // A non-2xx reply still carries the JSON body in error.context.
    let body = (data || null) as Record<string, unknown> | null;
    if (!body && error && 'context' in error) {
      try {
        body = await (error as { context: Response }).context.json();
      } catch {
        body = null;
      }
    }
    if (body?.status === 'sent') return { ok: true, maskedEmail: String(body.email || '') };
    if (typeof body?.status === 'string') {
      return { ok: false, status: body.status, message: authMessage(body.status, Number(body.retry_after) || undefined) };
    }
    return { ok: false, message: typeof body?.error === 'string' ? body.error : 'The code could not be sent. Try again in a minute.' };
  }

  /** Emails a code to a new address. The address goes on the account once the code is confirmed. */
  public async requestEmailChange(token: string, email: string): Promise<{ ok: true; maskedEmail: string } | Failure> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.functions.invoke('send-otp-email', {
      body: { purpose: 'email_change', token, email },
    });
    let body = (data || null) as Record<string, unknown> | null;
    if (!body && error && 'context' in error) {
      try {
        body = await (error as { context: Response }).context.json();
      } catch {
        body = null;
      }
    }
    if (body?.status === 'sent') return { ok: true, maskedEmail: String(body.email || '') };
    if (typeof body?.status === 'string') {
      if (body.status === 'invalid_session') clearStudentSession();
      return { ok: false, status: body.status, message: authMessage(body.status, Number(body.retry_after) || undefined) };
    }
    return { ok: false, message: typeof body?.error === 'string' ? body.error : 'The code could not be sent. Try again in a minute.' };
  }

  /** Puts the new address on the account with the code sent to it. */
  public async confirmEmailChange(token: string, code: string): Promise<{ ok: true; email: string } | Failure> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('confirm_email_change', { p_token: token, p_code: code.trim() });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) {
      if (row?.status === 'invalid_session') clearStudentSession();
      return { ok: false, status: String(row?.status || ''), message: messageFrom(error, row) };
    }
    return { ok: true, email: String(row.email || '') };
  }

  /** What the login form should ask for after the student ID. */
  public async loginState(studentId: string): Promise<{ ok: true; state: LoginState } | Failure> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const roll = studentId.replace(/\D/g, '');
    if (!roll) return { ok: false, message: 'Enter your student ID.' };
    const { data, error } = await client.rpc('auth_login_state', { p_student_id: roll });
    const status = (data as { status?: string } | null)?.status;
    if (error || !status) return { ok: false, message: error?.message || authMessage(undefined) };
    if (status === 'has_password' || status === 'needs_otp' || status === 'not_registered') {
      return { ok: true, state: status };
    }
    return { ok: false, message: authMessage(status) };
  }

  public async loginWithPassword(studentId: string, password: string): Promise<{ ok: true; session: StudentSession } | Failure> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('auth_login_password', {
      p_student_id: studentId.replace(/\D/g, ''),
      p_password: password,
    });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, status: String(row?.status || ''), message: messageFrom(error, row) };
    return { ok: true, session: asSession(row) };
  }

  /** Checks the emailed login code without using it up, before the set-password step. */
  public async checkLoginOtp(studentId: string, code: string): Promise<{ ok: true } | Failure> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('auth_check_login_otp', {
      p_student_id: studentId.replace(/\D/g, ''),
      p_code: code.trim(),
    });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, status: String(row?.status || ''), message: messageFrom(error, row) };
    return { ok: true };
  }

  /** Uses the emailed code to set (or reset) the password and log in. */
  public async setPasswordWithOtp(studentId: string, code: string, password: string): Promise<{ ok: true; session: StudentSession } | Failure> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('auth_set_password_with_otp', {
      p_student_id: studentId.replace(/\D/g, ''),
      p_code: code.trim(),
      p_password: password,
    });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, status: String(row?.status || ''), message: messageFrom(error, row) };
    return { ok: true, session: asSession(row) };
  }

  public async logout(token: string): Promise<void> {
    const client = getSupabase();
    if (!client || !token) return;
    await client.rpc('auth_logout', { p_token: token });
  }

  /**
   * Creates the account: the emailed code and the chosen password confirm it.
   * The profile goes live without the verified badge until an admin verifies the ID.
   */
  public async register(
    studentId: string,
    input: ProfileInput,
    code: string,
    password: string
  ): Promise<{ ok: true; session: StudentSession } | Failure> {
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
      p_code: code.trim(),
      p_password: password,
    });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, status: String(row?.status || ''), message: messageFrom(error, row) };
    let session = asSession(row, { phone: input.phone, linkedinUrl: input.linkedinUrl, facebookUrl: input.facebookUrl });
    if (session.profileId && (input.linkedinUrl || input.facebookUrl)) {
      await this.syncSocialLinks(session.profileId, session.token, input.linkedinUrl, input.facebookUrl);
    }
    if (input.photo && session.profileId) {
      const uploaded = await this.uploadProfilePhoto(session.profileId, session.token, input.photo);
      if (uploaded) session.photoUrl = uploaded;
    }
    if (session.token && input.phoneIsWhatsapp === false) {
      await this.setPhoneWhatsapp(session.token, false);
      session.phoneIsWhatsapp = false;
    }
    if (session.profileId && (input.district || input.division || input.upazila)) {
      const saved = await this.save(session.token, input);
      if (saved.ok) session = saved.session;
    }
    return { ok: true, session };
  }

  /**
   * BBA 07 onward: the code emailed to the address on file and a password create
   * the account first. The profile stays off the directory until a phone number is added.
   */
  public async registerWithCode(studentId: string, code: string, password: string): Promise<{ ok: true; session: StudentSession } | Failure> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('register_student_with_code', {
      p_student_id: studentId.replace(/\D/g, ''),
      p_code: code.trim(),
      p_password: password,
    });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, status: String(row?.status || ''), message: messageFrom(error, row) };
    return { ok: true, session: asSession(row) };
  }

  public async save(token: string, input: ProfileInput): Promise<{ ok: true; session: StudentSession } | Failure> {
    const client = getSupabase();
    if (!client) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('save_student_profile', {
      p_token: token,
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
    if (error || !row?.success) {
      if (row?.status === 'invalid_session') clearStudentSession();
      return { ok: false, status: String(row?.status || ''), message: messageFrom(error, row) };
    }
    let session = asSession(row, { token, phone: input.phone, linkedinUrl: input.linkedinUrl, facebookUrl: input.facebookUrl });
    // A member with no phone on file (new BBA 07+ accounts) adds it here; a number already on file stays as it is.
    if (!row.phone && input.phone) {
      const phoneSaved = await client.rpc('set_profile_phone', { p_token: token, p_phone: input.phone });
      const phoneRow = (phoneSaved.data || null) as Record<string, unknown> | null;
      if (phoneSaved.error || !phoneRow?.success) {
        return { ok: false, status: String(phoneRow?.status || ''), message: messageFrom(phoneSaved.error, phoneRow) };
      }
      session = asSession(phoneRow, { token, phone: input.phone, linkedinUrl: input.linkedinUrl, facebookUrl: input.facebookUrl });
    }
    if (session.profileId && (input.linkedinUrl || input.facebookUrl)) {
      await this.syncSocialLinks(session.profileId, token, input.linkedinUrl, input.facebookUrl);
    }
    if (input.photo && session.profileId) {
      const uploaded = await this.uploadProfilePhoto(session.profileId, token, input.photo);
      if (uploaded) session.photoUrl = uploaded;
    }
    if (typeof input.phoneIsWhatsapp === 'boolean') {
      await this.setPhoneWhatsapp(token, input.phoneIsWhatsapp);
      session.phoneIsWhatsapp = input.phoneIsWhatsapp;
    }
    if (input.country && input.country !== session.country) {
      const saved = await this.setCountry(token, input.country);
      if (!saved.ok) return saved;
      session.country = saved.country;
    }
    return { ok: true, session };
  }

  /** Saves whether the signed-in member's phone number is also on WhatsApp. */
  /** Sets the country the member lives in (shown on the footprint world map). */
  public async setCountry(token: string, country: string): Promise<{ ok: true; country: string } | Failure> {
    const client = getSupabase();
    if (!client || !token) return { ok: false, message: 'The directory database is not connected.' };
    const { data, error } = await client.rpc('set_profile_country', { p_token: token, p_country: country });
    const row = (data || null) as Record<string, unknown> | null;
    if (error || !row?.success) return { ok: false, status: String(row?.status || ''), message: messageFrom(error, row) };
    return { ok: true, country: String(row.country || country) };
  }

  private async setPhoneWhatsapp(token: string, isWhatsapp: boolean): Promise<void> {
    const client = getSupabase();
    if (!client || !token) return;
    await client.rpc('set_phone_whatsapp', { p_token: token, p_is_whatsapp: isWhatsapp });
  }

  /** Stores a photo for a logged-in account and points the profile at it. */
  public async uploadProfilePhoto(profileId: string, token: string, photo: Blob): Promise<string | null> {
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
    const { data, error } = await client.rpc('set_profile_photo', { p_profile_id: profileId, p_token: token, p_path: path });
    if (error || !(data as { success?: boolean } | null)?.success) return null;
    return profilePhotoPublicUrl(path);
  }
}

export const directoryAccountService = new DirectoryAccountService();
