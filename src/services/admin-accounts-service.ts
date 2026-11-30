import { getSupabase } from '../lib/supabase';
import { adminAuthService, AdminSection } from './admin-auth-service';

/** An admin account the Super Admin created for the /admin panel. */
export interface ManagedAdmin {
  user_id: string;
  email: string;
  display_name: string;
  full_access: boolean;
  permissions: AdminSection[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  last_sign_in_at: string | null;
}

export interface AdminAccessInput {
  display_name: string;
  full_access: boolean;
  permissions: AdminSection[];
}

async function asSuperAdmin() {
  const session = await adminAuthService.ensureSupabaseSession();
  if (!session.ok) throw new Error(session.error || 'Sign in as Super Admin.');
  if (adminAuthService.getCurrentUser()?.role !== 'super_admin') {
    throw new Error('Only the Super Admin can manage admins.');
  }
  const client = getSupabase();
  if (!client) throw new Error('The directory database is not connected.');
  return client;
}

/** Calls the manage-admin Edge Function and returns its JSON, or throws its error message. */
async function invokeManageAdmin(body: Record<string, unknown>): Promise<{ status?: string; user_id?: string }> {
  const client = await asSuperAdmin();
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
    const client = await asSuperAdmin();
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
    const client = await asSuperAdmin();
    const { error } = await client.rpc('admin_update_admin', {
      p_user_id: userId,
      p_display_name: access.display_name,
      p_full_access: access.full_access,
      p_permissions: access.full_access ? [] : access.permissions,
      p_is_active: access.is_active,
    });
    if (error) throw new Error(error.message);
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
