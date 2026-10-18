import { useEffect, useState } from 'react';
import { getStudentSession } from './session';
import { profileService } from '../services/profile-service';

/** Logged in, and the database confirmed the viewer's own profile is approved (members RPC accepted them) or user is admin. */
export function canSeeFullDirectory(): boolean {
  if (profileService.getAccessMode() === 'admin') return true;
  const session = getStudentSession();
  return Boolean(session?.profileId && profileService.hasMemberAccess(session.profileId));
}

/** True only for logged-in members whose own profile is approved. Everyone else gets the public view. */
export function useFullDirectory(): boolean {
  const [full, setFull] = useState(canSeeFullDirectory);

  useEffect(() => {
    const sync = () => setFull(canSeeFullDirectory());
    sync();
    const unsubscribe = profileService.subscribe(sync);
    window.addEventListener('iba-session', sync);
    window.addEventListener('storage', sync);
    return () => {
      unsubscribe();
      window.removeEventListener('iba-session', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return full;
}
