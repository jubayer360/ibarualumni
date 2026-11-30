import { getSupabase } from '../lib/supabase';
import { adminAuthService, AdminSection } from './admin-auth-service';

/** An admin account the Super Admin created for the /admin panel. */
export interface ManagedAdmin {
  user_id: string;
  email: string;
  role: 'admin' | 'super_admin';
  display_name: string;
  full_access: boolean;
  permissions: AdminSection[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  last_sign_in_at: string | null;
  /** Who added this admin. Filled in only for the Super Admin. */
  created_by_email?: string | null;
  created_by_name?: string | null;
  /** Whether the signed-in user may change or delete this account. */
  can_manage: boolean;
}

export interface AdminAccessInput {
  display_name: string;
  full_access: boolean;
  permissions: AdminSection[];
}

/** Any signed-in admin. The server decides which admins and sections they may touch. */
async function asAdmin() {
  const session = await adminAuthService.ensureSupabaseSession();
  if (!session.ok) throw new Error(session.error || 'Sign in as an admin.');
  const client = getSupabase();
  if (!client) throw new Error('The directory database is not connected.');
  return client;
}

/** Calls the manage-admin Edge Function and returns its JSON, or throws its error message. */
async function invokeManageAdmin(body: Record<string, unknown>): Promise<{ status?: string; user_id?: string }> {
  const client = await asAdmin();
  const { data, error } = await client.functions.invoke('manage-admin', { body });
  if (error) {
    let detail = error.message;
    const response = (error as { context?: Response }).context;
    if (response && typeof response.json === 'function') {
      const payload = await response.json().catch(() => null);
      if (payload?.error) detail = payload.error;
    }
    throw new Error(detail);
  }
  return (data || {}) as { status?: string; user_id?: string };
}

export const adminAccountsService = {
  async list(): Promise<ManagedAdmin[]> {
    const client = await asAdmin();
    const { data, error } = await client.rpc('admin_list_admins');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? (data as ManagedAdmin[]) : [];
  },

  async create(email: string, password: string, access: AdminAccessInput): Promise<void> {
    await invokeManageAdmin({
      action: 'create',
      email,
      password,
      display_name: access.display_name,
      full_access: access.full_access,
      permissions: access.full_access ? [] : access.permissions,
    });
  },

  async update(userId: string, access: AdminAccessInput & { is_active: boolean }): Promise<void> {
    const client = await asAdmin();
    const { error } = await client.rpc('admin_update_admin', {
      p_user_id: userId,
      p_display_name: access.display_name,
      p_full_access: access.full_access,
      p_permissions: access.full_access ? [] : access.permissions,
      p_is_active: access.is_active,
    });
    if (error) throw new Error(error.message);
  },

  /** Main Super Admin only: make an admin a Super Admin, or back. */
  async setRole(userId: string, role: 'admin' | 'super_admin'): Promise<void> {
    const client = await asAdmin();
    const { error } = await client.rpc('admin_set_role', { p_user_id: userId, p_role: role });
    if (error) throw new Error(error.message);
  },

  /** Main Super Admin only: show or hide its own entries from other admins in Activities. */
  async setOwnerActivityVisible(visible: boolean): Promise<void> {
    const client = await asAdmin();
    const { error } = await client.rpc('admin_set_owner_activity_visible', { p_visible: visible });
    if (error) throw new Error(error.message);
    adminAuthService.setShowActivity(visible);
  },

  async setPassword(userId: string, password: string): Promise<void> {
    await invokeManageAdmin({ action: 'set_password', user_id: userId, password });
  },

  /** Returns 'deleted', or 'disabled' when the login could only be blocked. */
  async remove(userId: string): Promise<string> {
    const result = await invokeManageAdmin({ action: 'delete', user_id: userId });
    return result.status || 'deleted';
  },
};
