import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { getSupabase } from '../lib/supabase';
import { organizationService } from './organization-service';

// Only tables in the supabase_realtime publication. Subscribing to any other
// table makes Realtime reject the whole channel. Profiles refresh on page load
// (useLiveRecords), so profile tables stay out of the publication.
const ORGANIZATION_TABLES = ['companies', 'industries'] as const;

const REFRESH_DELAY_MS = 300;

let started = false;
let attachGeneration = 0;
let activeClient: SupabaseClient | null = null;
let activeChannel: RealtimeChannel | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let warnedAboutPublication = false;

function scheduleRefresh() {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    organizationService.refreshFromSupabase().catch((err) => {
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
      scheduleRefresh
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
  void attachChannel();
}
