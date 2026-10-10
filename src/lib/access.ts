import type { AppRole } from '../types/database.types';
import { getSupabase } from './supabase';

/**
 * Application roles stored in public.user_roles.
 * Postgres RLS (current_user_role / is_admin_or_super) is the authority.
 * The browser client only ever uses the publishable key plus the signed-in session.
 */
export const APPLICATION_ROLES = ['super_admin', 'admin', 'alumni', 'viewer'] as const satisfies readonly AppRole[];

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  alumni: 'Alumni',
  viewer: 'Viewer',
};

export function isAppRole(value: string): value is AppRole {
  return (APPLICATION_ROLES as readonly string[]).includes(value);
}

/**
 * Role of the current Supabase session, or null when signed out or when RLS hides the row.
 * Does not use a service-role key and does not read alumni profile rows.
 */
export async function getCurrentAppRole(): Promise<AppRole | null> {
  const client = getSupabase();
  if (!client) return null;

  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (sessionError || !userId) return null;

  const { data, error } = await client
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data || typeof data.role !== 'string' || !isAppRole(data.role)) return null;
  return data.role;
}
