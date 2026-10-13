export const ACTIVE_PROFILE_KEY = 'iba_active_profile_id';
const SESSION_KEY = 'iba_student_session';

export interface StudentSession {
  profileId: string;
  studentId: string;
  phone: string;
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
  photoUrl?: string;
}

export function canSeeFullDirectory(session: StudentSession | null | undefined): boolean {
  return Boolean(session?.studentId && session.studentId.replace(/\D/g, ''));
}

export function getActiveProfileId(): string | null {
  return getStudentSession()?.profileId || localStorage.getItem(ACTIVE_PROFILE_KEY);
}

export function setStudentSession(session: StudentSession) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  localStorage.setItem(ACTIVE_PROFILE_KEY, session.profileId);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('iba-session'));
}

export function getStudentSession(): StudentSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StudentSession) : null;
  } catch {
    return null;
  }
}

export function clearStudentSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(ACTIVE_PROFILE_KEY);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('iba-session'));
}
