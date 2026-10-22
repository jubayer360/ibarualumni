import { useEffect, useState } from 'react';
import { getStudentSession } from './session';
import { profileService } from '../services/profile-service';

/**
 * Logged in as an alumnus, and the database confirmed the viewer's own profile
 * is approved (members RPC accepted them). A /superadmin login does not count
 * on the main site. Until this page load's check answers, the answer from the
 * last page load stands, so a reload doesn't flash the members-only gate.
 */
export function canSeeFullDirectory(): boolean {
  const session = getStudentSession();
  if (!session?.profileId) return false;
  if (profileService.hasMemberAccess(session.profileId)) return true;
  return profileService.isCheckingMemberAccess() && profileService.wasApprovedMember(session.profileId);
}

/** Logged in, but the database hasn't said yet whether the viewer is an approved member. */
export function isCheckingMemberAccess(): boolean {
  return profileService.isCheckingMemberAccess();
}

/** Re-reads an access check whenever records load or the student logs in or out. */
function useAccessCheck(check: () => boolean): boolean {
  const [value, setValue] = useState(check);

  useEffect(() => {
    const sync = () => setValue(check());
    sync();
    const unsubscribe = profileService.subscribe(sync);
    window.addEventListener('iba-session', sync);
    window.addEventListener('storage', sync);
    return () => {
      unsubscribe();
      window.removeEventListener('iba-session', sync);
      window.removeEventListener('storage', sync);
    };
  }, [check]);

  return value;
}

/** True only for logged-in members whose own profile is approved. Everyone else gets the public view. */
export function useFullDirectory(): boolean {
  return useAccessCheck(canSeeFullDirectory);
}

/** True while a logged-in student's member check is still running: show a loading state, not a gate. */
export function useCheckingMemberAccess(): boolean {
  return useAccessCheck(isCheckingMemberAccess);
}
