export const ACTIVE_PROFILE_KEY = 'iba_active_profile_id';
export const SESSION_STORAGE_KEY = 'iba_student_session';
/** Profile ID that last passed the database's member check (approved), to skip the gate flash on reload. */
export const MEMBER_ACCESS_KEY = 'iba_member_access';

export interface StudentSession {
  profileId: string;
  studentId: string;
  /** Server-issued session token; it replaces the phone number as the credential. */
  token: string;
  /** 'admin_verified' once an admin has verified the student ID (badge + members-only pages). */
  verificationStatus: string;
  /** Contact phone shown on the profile form. Not a credential. */
  phone: string;
  /** Whether the phone number is also on WhatsApp. */
  phoneIsWhatsapp?: boolean;
  displayName: string;
  batchId: string;
  batchName: string;
  graduationYear: number | null;
  email: string;
  headline: string;
  bio: string;
  employment: Array<{
    organization_name: string;
    job_title: string;
    employment_type: string;
    start_year: string;
    end_year: string;
    is_current: boolean;
  }>;
  achievements: Array<{
    kind: 'campus_ambassador' | 'competition';
    company_name: string;
    title: string;
    year: string;
    experience: string;
    event_name: string;
    position: string;
    organizer: string;
    details: string;
  }>;
  linkedinUrl?: string;
  facebookUrl?: string;
  district?: string;
  division?: string;
  upazila?: string;
  /** Country the member lives in; Bangladesh when not set. */
  country?: string;
  photoUrl?: string;
}

export function getActiveProfileId(): string | null {
  return getStudentSession()?.profileId || localStorage.getItem(ACTIVE_PROFILE_KEY);
}

export function setStudentSession(session: StudentSession) {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  localStorage.setItem(ACTIVE_PROFILE_KEY, session.profileId);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('iba-session'));
}

export function getStudentSession(): StudentSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    const session = raw ? (JSON.parse(raw) as StudentSession) : null;
    // A login saved before password sign-in has no token: log in again.
    return session?.token ? session : null;
  } catch {
    return null;
  }
}

export function clearStudentSession() {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  localStorage.removeItem(ACTIVE_PROFILE_KEY);
  localStorage.removeItem(MEMBER_ACCESS_KEY);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('iba-session'));
}
