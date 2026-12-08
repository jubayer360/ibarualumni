import { getSupabase } from '../lib/supabase';
import { adminAuthService } from './admin-auth-service';

/** Totals from admin_usage_analytics (migration 053). Counts only, never who did what. */
export interface UsageAnalytics {
  days: number;
  today: string;
  tracking_since: string | null;
  page_tracking_since: string | null;
  kpis: {
    logins: number;
    logins_prev: number;
    login_members: number;
    active_members: number;
    active_members_prev: number;
    dau: number;
    wau: number;
    mau: number;
    new_members: number;
    returning_members: number;
    visits: number;
    visits_prev: number;
    guest_visitors: number;
    tool_uses: number;
    tool_uses_prev: number;
    signups: number;
    installs: number;
  };
  members: {
    total: number;
    ever_logged_in: number;
    used_a_tool: number;
    used_two_tools: number;
    password_set: number;
    app_users: number;
  };
  daily: Array<{ date: string; logins: number; login_members: number; active_members: number; visits: number; tool_uses: number }>;
  tools: Array<{ name: string; opens: number; members: number; repeat_members: number; prev_opens: number; ever_members: number }>;
  actions: Record<string, number>;
  batches: Array<{ name: string; members: number; logins: number; login_members: number; active_members: number; tool_uses: number }>;
  hours: number[];
  weekdays: number[];
  devices: { phone: number; tablet: number; desktop: number; app: number; browser: number };
  pages: Array<{ name: string; views: number }>;
  community: {
    asks_sent: number;
    cv_reviews_sent: number;
    asks_answered: number;
    asks_pending: number;
    median_reply_hours: number | null;
    opportunities_posted: number;
    opportunities_open: number;
    trackers_created: number;
    tracker_items_added: number;
    corrections_sent: number;
  };
}

function clean(message: string): string {
  if (/admin_usage_analytics|function .* does not exist|schema cache/i.test(message)) {
    return 'Analytics is not switched on in the database yet (migration 053).';
  }
  if (/not allowed/i.test(message)) return 'Your admin account does not have Analytics access.';
  return message.replace(/^.*?ERROR:\s*/i, '');
}

export const usageAnalyticsService = {
  async get(days: number): Promise<UsageAnalytics> {
    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) throw new Error(session.error || 'Sign in as an admin.');
    const client = getSupabase();
    if (!client) throw new Error('The directory database is not connected.');
    const { data, error } = await client.rpc('admin_usage_analytics', { p_days: days });
    if (error) throw new Error(clean(error.message));
    return data as UsageAnalytics;
  },
};
