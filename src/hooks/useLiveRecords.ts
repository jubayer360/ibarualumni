import { useEffect, useState } from 'react';
import { batchService } from '../services/batch-service';
import { organizationService } from '../services/organization-service';
import { profileService } from '../services/profile-service';

/**
 * Re-renders the caller whenever alumni profiles or companies change,
 * including changes delivered by Supabase Realtime.
 */
export function useLiveRecords(): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    void profileService.syncFromSupabase();
    void organizationService.refreshFromSupabase();
    const bump = () => setTick((current) => current + 1);
    const unsubscribeProfiles = profileService.subscribe(bump);
    const unsubscribeOrganizations = organizationService.subscribe(bump);
    const unsubscribeBatches = batchService.subscribe(bump);
    return () => {
      unsubscribeProfiles();
      unsubscribeOrganizations();
      unsubscribeBatches();
    };
  }, []);

  return tick;
}
