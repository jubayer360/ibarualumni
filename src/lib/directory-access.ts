import { useEffect, useState } from 'react';
import { canSeeFullDirectory, getStudentSession } from './session';

/** True only for a signed-in account that has a roster student ID. */
export function useFullDirectory(): boolean {
  const [full, setFull] = useState(() => canSeeFullDirectory(getStudentSession()));

  useEffect(() => {
    const sync = () => setFull(canSeeFullDirectory(getStudentSession()));
    sync();
    window.addEventListener('iba-session', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('iba-session', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return full;
}
