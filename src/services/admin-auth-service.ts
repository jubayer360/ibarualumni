import type { User } from '@supabase/supabase-js';
import { getSupabase } from '../lib/supabase';

/** Sections of the admin area. The server checks the same keys (has_admin_access). */
export const ADMIN_SECTIONS = [
  'dashboard',
  'analytics',
  'people',
  'companies',
  'catalog',
  'batches',
  'submissions',
  'roster',
  'activities',
  'database',
  'ai',
] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];

/** Sidebar names of the sections, used wherever access is described. */
export const ADMIN_SECTION_LABELS: Record<AdminSection, string> = {
  dashboard: 'Dashboard',
  analytics: 'Analytics',
  people: 'People',
  companies: 'Companies',
  catalog: 'Sectors & Roles',
  batches: 'Batches',
  submissions: 'Submissions',
  roster: 'Student IDs',
  activities: 'Activities',
  database: 'Database & Supabase',
  ai: 'CV checker AI key',
};

/** /superadmin is the Super Admin's panel; /admin is for admins the Super Admin created. */
export type AdminArea = 'super' | 'admin';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'super_admin' | 'moderator' | 'registrar';
  initials: string;
  avatar_url?: string;
  /** True for the Super Admin and for admins given full access. */
  fullAccess: boolean;
  /** Sections a limited admin may open. Ignored when fullAccess is true. */
  permissions: AdminSection[];
  /** The main Super Admin: the only one who can change roles; hidden from everyone else. */
  isMain?: boolean;
  /** Main Super Admin only: whether other admins see its entries in Activities. */
  showActivity?: boolean;
}

type LoginResult = { success: boolean; user?: AdminUser; error?: string };

const NO_ADMIN_ACCESS = 'This account does not have admin access.';
const DISABLED_ACCESS = 'This admin account is turned off.';
const USE_ADMIN_PANEL = 'This is an admin account. Sign in at /admin instead.';
const USE_SUPER_PANEL = 'This is the Super Admin account. Sign in at /superadmin instead.';
/** The account is fine but belongs to the other panel, so its session is kept. */
const WRONG_PANEL = new Set([USE_ADMIN_PANEL, USE_SUPER_PANEL]);

interface AccessRow {
  role?: string;
  display_name?: string;
  full_access?: boolean;
  permissions?: string[];
  is_active?: boolean;
  is_main?: boolean;
  show_activity?: boolean;
}

function isSection(value: string): value is AdminSection {
  return (ADMIN_SECTIONS as readonly string[]).includes(value);
}

/** user_roles stores 'admin'; the admin UI calls that role 'moderator'. */
function adminRoleFor(role: unknown): AdminUser['role'] | null {
  if (role === 'super_admin') return 'super_admin';
  if (role === 'admin') return 'moderator';
  return null;
}

/** Whether the user may open a section. */
export function canAccess(user: AdminUser | null, section: AdminSection): boolean {
  if (!user) return false;
  if (user.role === 'super_admin' || user.fullAccess) return true;
  return user.permissions.includes(section);
}

function displayName(user: User, role: AdminUser['role'], fromAccess = ''): string {
  if (fromAccess.trim()) return fromAccess.trim();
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
  private area: AdminArea = 'super';

  constructor() {
    this.restoreSession();
  }

  /** Which panel is open. Set by the admin layout before it checks the session. */
  public setArea(area: AdminArea): void {
    this.area = area;
  }

  public getArea(): AdminArea {
    return this.area;
  }

  /** Keeps the saved snapshot in step after the main Super Admin flips the Activities setting. */
  public setShowActivity(value: boolean): void {
    if (!this.currentUser?.isMain) return;
    this.currentUser = { ...this.currentUser, showActivity: value };
    this.persistUser(this.currentUser, Boolean(localStorage.getItem(this.storageKey)));
  }

  public can(section: AdminSection): boolean {
    return canAccess(this.currentUser, section);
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
      const valid = user?.id && (user.role === 'super_admin' || user.role === 'moderator');
      // Older snapshots have no access fields; verifySession refreshes them.
      this.currentUser = valid
        ? { ...user, fullAccess: Boolean(user.fullAccess), permissions: Array.isArray(user.permissions) ? user.permissions : [] }
        : null;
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

    const { data, error } = await client.rpc('current_admin_access');
    if (error) return { error: error.message };
    const access = (data || null) as AccessRow | null;
    const adminRole = adminRoleFor(access?.role);
    if (!access || !adminRole) return { error: NO_ADMIN_ACCESS };
    // Each panel takes only its own accounts: admins at /admin, the Super Admin at /superadmin.
    if (adminRole === 'moderator' && this.area === 'super') return { error: USE_ADMIN_PANEL };
    if (adminRole === 'super_admin' && this.area === 'admin') return { error: USE_SUPER_PANEL };
    if (access.is_active === false) return { error: DISABLED_ACCESS };

    const permissions = (access.permissions || []).filter(isSection);
    const fullAccess = adminRole === 'super_admin' || access.full_access === true;
    if (!fullAccess && permissions.length === 0) return { error: NO_ADMIN_ACCESS };

    const email = authUser.email?.trim().toLowerCase() ?? '';
    const name = displayName(authUser, adminRole, access.display_name || '');
    return {
      user: {
        id: authUser.id,
        email,
        name,
        role: adminRole,
        initials: initialsFor(name, email),
        avatar_url: typeof authUser.user_metadata?.avatar_url === 'string' ? authUser.user_metadata.avatar_url : undefined,
        fullAccess,
        permissions,
        isMain: access.is_main === true,
        showActivity: access.show_activity === true,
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
        // A wrong-panel account keeps its session, so its own panel stays signed in.
        if (!WRONG_PANEL.has(loaded.error || '')) await client.auth.signOut();
        result = { success: false, error: loaded.error || NO_ADMIN_ACCESS };
        return;
      }

      this.currentUser = loaded.user;
      this.persistUser(loaded.user, rememberMe);
      result = { success: true, user: loaded.user };
      // Shows in Activities. A failed log entry does not block the sign-in.
      void client.rpc('record_admin_sign_in', { p_panel: this.area }).then(() => undefined, () => undefined);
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
      // The saved snapshot and session belong to the other panel; leave them for it.
      if (WRONG_PANEL.has(loaded.error || '')) return;
      this.clearStoredUser();
      // Signs out only when the session is valid but has no usable admin access.
      if (loaded.error === NO_ADMIN_ACCESS || loaded.error === DISABLED_ACCESS) {
        await getSupabase()?.auth.signOut();
      }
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
