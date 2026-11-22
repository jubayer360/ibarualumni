import { useEffect, useState } from 'react';
import { guidebookService } from '../services/guidebook-service';
import { useLiveRecords } from './useLiveRecords';

/**
 * Guidebook content, loaded from Supabase on mount. Re-renders when the
 * programmes arrive and when companies or alumni change, so alumni counts on
 * programme cards stay current.
 */
export function useGuidebook() {
  const liveTick = useLiveRecords();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const unsubscribe = guidebookService.subscribe(() => setTick((t) => t + 1));
    void guidebookService.refresh();
    return unsubscribe;
  }, []);

  return {
    content: guidebookService.getContent(),
    loaded: guidebookService.isLoaded(),
    failed: guidebookService.hasFailed(),
    /** Changes whenever anything shown may have changed; use it in memo deps. */
    version: `${tick}:${liveTick}`,
  };
}
