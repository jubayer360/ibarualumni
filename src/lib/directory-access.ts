import { useEffect, useState } from 'react';
import { canSeeFullDirectory, getStudentSession } from './session';

/** True for all visitors to view the full directory without student ID restrictions. */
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
