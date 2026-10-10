import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { getSupabase, onSupabaseClientChanged } from '../lib/supabase';
import { organizationService } from './organization-service';
import { profileService } from './profile-service';

const PROFILE_TABLES = [
  'alumni_profiles',
  'employment_records',
  'education_history',
  'profile_social_links',
  'alumni_activities'
] as const;

const ORGANIZATION_TABLES = ['companies', 'industries'] as const;

const REFRESH_DELAY_MS = 300;

let started = false;
let attachGeneration = 0;
let activeClient: SupabaseClient | null = null;
let activeChannel: RealtimeChannel | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let pendingProfiles = false;
let pendingOrganizations = false;
let warnedAboutPublication = false;

function scheduleRefresh(table: string) {
  if ((PROFILE_TABLES as readonly string[]).includes(table)) pendingProfiles = true;
  if ((ORGANIZATION_TABLES as readonly string[]).includes(table)) pendingOrganizations = true;

  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    const refreshProfiles = pendingProfiles;
    const refreshOrganizations = pendingOrganizations;
    pendingProfiles = false;
    pendingOrganizations = false;
    refreshTimer = null;

    // Companies first so profile employment can resolve the new organization ids.
    const refresh = refreshOrganizations
      ? organizationService.refreshFromSupabase()
      : Promise.resolve();

    refresh
      .catch(() => undefined)
      .then(() => {
        if (refreshProfiles) return profileService.syncFromSupabase();
        return undefined;
      })
      .catch((err) => {
        console.warn('[Supabase Realtime] Refresh failed:', err);
      });
  }, REFRESH_DELAY_MS);
}

async function attachChannel() {
  const generation = ++attachGeneration;

  if (activeClient && activeChannel) {
    const previousClient = activeClient;
    const previousChannel = activeChannel;
    activeChannel = null;
    activeClient = null;
    await previousClient.removeChannel(previousChannel);
  }

  if (generation !== attachGeneration) return;

  const client = getSupabase();
  if (!client) return;

  let channel = client.channel('iba-directory-live');

  channel = channel.on('system', {}, (payload) => {
    if (generation !== attachGeneration) return;
    if (payload.status !== 'error') return;
    if (warnedAboutPublication) return;
    warnedAboutPublication = true;
    console.warn(
      '[Supabase Realtime] Live table updates are not active yet. Add these tables to the supabase_realtime publication in a versioned file under supabase/migrations. Do not grant public write access.',
      payload.message
    );
  });

  for (const table of ORGANIZATION_TABLES) {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      () => scheduleRefresh(table)
    );
  }

  for (const table of PROFILE_TABLES) {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      () => scheduleRefresh(table)
    );
  }

  activeClient = client;
  activeChannel = channel.subscribe((status, err) => {
    if (generation !== attachGeneration) return;

    if (status === 'SUBSCRIBED') {
      warnedAboutPublication = false;
      return;
    }

    if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !warnedAboutPublication) {
      warnedAboutPublication = true;
      console.warn(
        '[Supabase Realtime] Live table updates are not active yet. Add these tables to the supabase_realtime publication in a versioned file under supabase/migrations. Do not grant public write access.',
        err?.message || status
      );
    }
  });
}

export function startSupabaseRealtime(): void {
  if (started) {
    void attachChannel();
    return;
  }

  started = true;
  onSupabaseClientChanged(() => {
    void attachChannel().then(() => {
      organizationService.refreshFromSupabase();
      profileService.syncFromSupabase();
    });
  });
  void attachChannel();
}
