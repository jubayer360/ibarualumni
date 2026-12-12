/**
 * Member notifications (migration 062).
 *
 * The bell shows everything. Email goes out only for things a member has to act
 * on (a flag or suggestion on their own profile, a job or internship matched to
 * them), and every member can turn email off.
 */
import { getSupabase } from '../lib/supabase';
import { rpc, ToolError } from './member-tools-service';
import { loadMyCorrectionNotices } from './corrections-service';

export type NotificationKind = 'profile_flag' | 'profile_suggestion' | 'company_flag' | 'company_suggestion' | 'opening';

export interface MemberNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string | null;
  link_tab: string | null;
  link_param: string | null;
  created_at: string;
  read: boolean;
  emailed: boolean;
}

export interface NotificationPrefs {
  email_enabled: boolean;
  email_profile: boolean;
  email_openings: boolean;
  open_to_jobs: boolean;
  /** The address emails go to (the profile's contact email), or null. */
  email: string | null;
}

export interface NotificationFeed {
  items: MemberNotification[];
  unread: number;
  prefs: NotificationPrefs | null;
  /** false until migration 062 is live: the bell then shows the older suggestions-only list. */
  live: boolean;
}

function missingFunction(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /could not find the function|does not exist|schema cache/i.test(message);
}

export async function loadNotifications(): Promise<NotificationFeed> {
  try {
    const res = await rpc<{ items: MemberNotification[]; unread: number; prefs: NotificationPrefs }>('notifications_mine');
    return { items: res.items || [], unread: res.unread || 0, prefs: res.prefs || null, live: true };
  } catch (error) {
    if (!(error instanceof ToolError && error.status === 'error' && missingFunction(error))) throw error;
    // Before migration 062 runs: build the same list from suggestions and flags.
    const notices = await loadMyCorrectionNotices().catch(() => []);
    return {
      live: false,
      prefs: null,
      unread: 0,
      items: notices.map((n) => ({
        id: n.id,
        kind: (`${n.target_type}_${n.kind}`) as NotificationKind,
        title: n.kind === 'flag' ? `A linked alumnus flagged ${n.target_label}` : `New suggestion for ${n.target_label}`,
        body: n.message,
        link_tab: n.target_type === 'company' ? 'companies' : 'alumni',
        link_param: n.target_slug,
        created_at: n.created_at,
        read: false,
        emailed: false,
      })),
    };
  }
}

export async function markNotificationsRead(): Promise<void> {
  await rpc('notifications_mark_read');
}

export async function saveNotificationPrefs(prefs: Partial<NotificationPrefs>): Promise<NotificationPrefs> {
  const { email: _ignored, ...rest } = prefs;
  const res = await rpc<{ prefs: NotificationPrefs }>('notification_prefs_save', { p_prefs: rest });
  return res.prefs;
}

/** One-click unsubscribe from an email link. Needs no login. */
export async function unsubscribeFromEmails(token: string, what = 'all'): Promise<boolean> {
  const client = getSupabase();
  if (!client) return false;
  const { data, error } = await client.rpc('notification_unsubscribe', { p_unsubscribe: token, p_what: what });
  return !error && (data as { success?: boolean } | null)?.success === true;
}

/**
 * Ask the server to send any queued emails now. Called right after a member
 * posts something that can notify others. Fire and forget: the bell already
 * has the notification either way.
 */
export function sendQueuedEmails(): void {
  const client = getSupabase();
  if (!client) return;
  void client.functions.invoke('send-notification-emails', { body: {} }).catch(() => {});
}
