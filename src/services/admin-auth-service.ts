import type { User } from '@supabase/supabase-js';
import { getSupabase } from '../lib/supabase';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'super_admin' | 'moderator' | 'registrar';
  initials: string;
  avatar_url?: string;
}

type LoginResult = { success: boolean; user?: AdminUser; error?: string };

const NO_ADMIN_ACCESS = 'This account does not have admin access.';

/** user_roles stores 'admin'; the admin UI calls that role 'moderator'. */
function adminRoleFor(role: unknown): AdminUser['role'] | null {
  if (role === 'super_admin') return 'super_admin';
  if (role === 'admin') return 'moderator';
  return null;
}

function displayName(user: User, role: AdminUser['role']): string {
  const meta = user.user_metadata ?? {};
  const fromMeta = [meta.full_name, meta.name, meta.display_name].find(
    (value): value is string => typeof value === 'string' && value.trim() !== ''
  );
  if (fromMeta) return fromMeta.trim();
  return role === 'super_admin' ? 'Super Administrator' : 'Staff Admin';
}

function initialsFor(name: string, email: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const letters = words.length >= 2 ? words[0][0] + words[1][0] : (words[0] || email).slice(0, 2);
  return letters.toUpperCase();
}

/**
 * Admins sign in with their own Supabase Auth account. The role comes from
 * public.user_roles through current_user_role(), so the browser holds no
 * admin secret. Every write RPC checks the role again on the server.
 */
class AdminAuthService {
  private currentUser: AdminUser | null = null;
  /** UI snapshot of the signed-in admin. Supabase keeps the real session. */
  private storageKey = 'iba_ru_admin_session';
  private authQueue: Promise<void> = Promise.resolve();

  constructor() {
    this.restoreSession();
  }

  private persistUser(user: AdminUser, rememberMe: boolean) {
    const serialized = JSON.stringify(user);
    try {
      if (rememberMe) {
        localStorage.setItem(this.storageKey, serialized);
        sessionStorage.removeItem(this.storageKey);
      } else {
        sessionStorage.setItem(this.storageKey, serialized);
        localStorage.removeItem(this.storageKey);
      }
    } catch {}
  }

  private clearStoredUser() {
    try {
      localStorage.removeItem(this.storageKey);
      sessionStorage.removeItem(this.storageKey);
    } catch {}
  }

  private restoreSession() {
    try {
      const stored = localStorage.getItem(this.storageKey) || sessionStorage.getItem(this.storageKey);
      if (!stored) return;
      const user = JSON.parse(stored) as AdminUser;
      this.currentUser = user?.id && (user.role === 'super_admin' || user.role === 'moderator') ? user : null;
    } catch {
      this.currentUser = null;
    }
  }

  public isAuthenticated(): boolean {
    return this.currentUser !== null;
  }

  public getCurrentUser(): AdminUser | null {
    return this.currentUser;
  }

  /** Reads the role of the signed-in Supabase user and builds the admin profile. */
  private async loadAdminUser(): Promise<{ user?: AdminUser; error?: string }> {
    const client = getSupabase();
    if (!client) return { error: 'Supabase is not connected.' };

    const { data: sessionData } = await client.auth.getSession();
    const authUser = sessionData.session?.user;
    if (!authUser) return { error: 'Your admin session has ended. Sign in again.' };

    const { data: role, error } = await client.rpc('current_user_role');
    if (error) return { error: error.message };
    const adminRole = adminRoleFor(role);
    if (!adminRole) return { error: NO_ADMIN_ACCESS };

    const email = authUser.email?.trim().toLowerCase() ?? '';
    const name = displayName(authUser, adminRole);
    return {
      user: {
        id: authUser.id,
        email,
        name,
        role: adminRole,
        initials: initialsFor(name, email),
        avatar_url: typeof authUser.user_metadata?.avatar_url === 'string' ? authUser.user_metadata.avatar_url : undefined,
      },
    };
  }

  public async login(email: string, password: string, rememberMe: boolean = false): Promise<LoginResult> {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      return { success: false, error: 'Please enter your email.' };
    }
    if (!cleanEmail.includes('@')) {
      return { success: false, error: 'Sign in with your admin email address.' };
    }
    if (!password) {
      return { success: false, error: 'Please enter your password.' };
    }

    let result: LoginResult = { success: false, error: 'Supabase is not connected.' };
    await this.enqueueAuth(async () => {
      const client = getSupabase();
      if (!client) return;

      const { error } = await client.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) {
        result = { success: false, error: 'Invalid credentials. Please try again.' };
        return;
      }

      const loaded = await this.loadAdminUser();
      if (!loaded.user) {
        await client.auth.signOut();
        result = { success: false, error: loaded.error || NO_ADMIN_ACCESS };
        return;
      }

      this.currentUser = loaded.user;
      this.persistUser(loaded.user, rememberMe);
      result = { success: true, user: loaded.user };
    });
    return result;
  }

  /**
   * Confirms the stored admin snapshot still matches a live Supabase session
   * with an admin role. Clears it otherwise.
   */
  public async verifySession(): Promise<boolean> {
    let ok = false;
    await this.enqueueAuth(async () => {
      if (!this.currentUser) return;
      const loaded = await this.loadAdminUser();
      if (loaded.user && loaded.user.id === this.currentUser.id) {
        this.currentUser = loaded.user;
        this.persistUser(loaded.user, Boolean(localStorage.getItem(this.storageKey)));
        ok = true;
        return;
      }
      this.currentUser = null;
      this.clearStoredUser();
      // Signs out only when the session is valid but has no admin role.
      if (loaded.error === NO_ADMIN_ACCESS) await getSupabase()?.auth.signOut();
    });
    return ok;
  }

  public logout(): void {
    this.currentUser = null;
    this.clearStoredUser();
    void this.enqueueAuth(async () => {
      await getSupabase()?.auth.signOut();
    });
  }

  /** Keeps sign-out from clearing a sign-in that starts immediately afterward. */
  private enqueueAuth(task: () => Promise<void>): Promise<void> {
    const run = this.authQueue.then(task, task);
    this.authQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  /**
   * Directory writes require the admin's own Supabase session. The RPCs check
   * user_roles on the server, so this only confirms the session is still there.
   */
  public async ensureSupabaseSession(): Promise<{ ok: boolean; error?: string }> {
    let result: { ok: boolean; error?: string } = { ok: false, error: 'Supabase is not connected.' };
    await this.enqueueAuth(async () => {
      result = await this.checkSupabaseSession();
    });
    return result;
  }

  private async checkSupabaseSession(): Promise<{ ok: boolean; error?: string }> {
    const client = getSupabase();
    if (!client) return { ok: false, error: 'Supabase is not connected.' };
    if (!this.currentUser) return { ok: false, error: 'Sign in as an admin before saving.' };

    const { data } = await client.auth.getSession();
    if (data.session?.user?.id === this.currentUser.id) return { ok: true };
    return { ok: false, error: 'Your admin session has ended. Sign in again.' };
  }
}

export const adminAuthService = new AdminAuthService();
