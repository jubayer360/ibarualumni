import { getSupabase } from '../lib/supabase';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'super_admin' | 'moderator' | 'registrar';
  initials: string;
  avatar_url?: string;
}

const SUPERADMIN_USER: AdminUser = {
  id: 'usr-superadmin-1',
  email: 'jubayerahmad.c@gmail.com',
  name: 'Super Administrator',
  role: 'super_admin',
  initials: 'SA'
};

const DEFAULT_SUPERADMIN_KEY = 'superadmin';
const DEFAULT_SUPERADMIN_PASSWORD = 'ibaisascam!';

class AdminAuthService {
  private currentUser: AdminUser | null = null;
  private storageKey = 'iba_ru_admin_session';
  private authQueue: Promise<void> = Promise.resolve();

  constructor() {
    this.restoreSession();
  }

  /** @iba-ru.ac.bd is not a mailbox this project can use. Super Admin keeps the real account email. */
  private canonicalUser(user: AdminUser): AdminUser {
    const email = user.email?.trim().toLowerCase() ?? '';
    const retiredDomain = email.endsWith('@iba-ru.ac.bd');
    if (user.role === 'super_admin' || retiredDomain) {
      if (user.role === 'super_admin' || email === 'superadmin@iba-ru.ac.bd' || email === 'admin@iba-ru.ac.bd') {
        return { ...SUPERADMIN_USER };
      }
      return { ...user, email: '' };
    }
    return { ...user, email };
  }

  private persistUser(user: AdminUser, rememberMe: boolean) {
    const serialized = JSON.stringify(user);
    if (rememberMe) {
      localStorage.setItem(this.storageKey, serialized);
      sessionStorage.removeItem(this.storageKey);
    } else {
      sessionStorage.setItem(this.storageKey, serialized);
      localStorage.removeItem(this.storageKey);
    }
  }

  private restoreSession() {
    try {
      const fromLocal = localStorage.getItem(this.storageKey);
      const stored = fromLocal || sessionStorage.getItem(this.storageKey);
      if (!stored) return;
      const user = this.canonicalUser(JSON.parse(stored) as AdminUser);
      this.currentUser = user;
      this.persistUser(user, Boolean(fromLocal));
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

  public async login(
    keyOrEmail: string, 
    password: string, 
    rememberMe: boolean = true
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    // Artificial small latency to simulate authentication roundtrip
    await new Promise(r => setTimeout(r, 250));

    const cleanInput = keyOrEmail.trim().toLowerCase();
    const cleanPass = password.trim();
    
    if (!cleanInput) {
      return { success: false, error: 'Please enter your superadmin key or email.' };
    }

    if (!cleanPass) {
      return { success: false, error: 'Please enter your password.' };
    }

    // 1. Verify Superadmin credentials
    const isSuperadminMatch = (
      cleanInput === DEFAULT_SUPERADMIN_KEY.toLowerCase() ||
      cleanInput === SUPERADMIN_USER.email ||
      cleanInput === 'admin'
    );

    if (isSuperadminMatch) {
      if (cleanPass === DEFAULT_SUPERADMIN_PASSWORD) {
        const user: AdminUser = {
          ...SUPERADMIN_USER
        };
        this.currentUser = user;
        this.persistUser(user, rememberMe);

        await this.ensureSupabaseSession();
        return { success: true, user };
      } else {
        return {
          success: false,
          error: 'Incorrect password for superadmin. Default password is "ibaisascam!".'
        };
      }
    }

    // 2. Staff moderator login fallback with valid password.
    // A real email must be typed in. Do not invent an @iba-ru.ac.bd address.
    if ((cleanPass === DEFAULT_SUPERADMIN_PASSWORD || cleanPass.length >= 6) && cleanInput.includes('@') && !cleanInput.endsWith('@iba-ru.ac.bd')) {
      const user: AdminUser = {
        id: `usr-admin-${Date.now()}`,
        email: cleanInput,
        name: cleanInput.replace(/[@._-]/g, ' ').toUpperCase(),
        role: 'moderator',
        initials: cleanInput.slice(0, 2).toUpperCase()
      };
      this.currentUser = user;
      this.persistUser(user, rememberMe);

      return { success: true, user };
    }

    return { 
      success: false, 
      error: 'Invalid credentials. Default superadmin key is "superadmin" with password "ibaisascam!".' 
    };
  }

  public logout(): void {
    this.currentUser = null;
    try {
      localStorage.removeItem(this.storageKey);
      sessionStorage.removeItem(this.storageKey);
    } catch {}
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
   * Directory writes require a Supabase session whose user_roles row is admin.
   * The local superadmin session signs in with the same portal account.
   */
  public async ensureSupabaseSession(): Promise<{ ok: boolean; error?: string }> {
    let result: { ok: boolean; error?: string } = { ok: false, error: 'Supabase is not connected.' };
    await this.enqueueAuth(async () => {
      result = await this.openSupabaseSession();
    });
    return result;
  }

  private async openSupabaseSession(): Promise<{ ok: boolean; error?: string }> {
    const client = getSupabase();
    if (!client) return { ok: false, error: 'Supabase is not connected.' };

    const { data } = await client.auth.getSession();
    if (data.session?.user?.email?.toLowerCase() === SUPERADMIN_USER.email) return { ok: true };
    if (data.session) await client.auth.signOut();

    if (!this.currentUser || this.currentUser.role !== 'super_admin') {
      return { ok: false, error: 'Sign in as Super Admin before saving to Supabase.' };
    }

    const { error } = await client.auth.signInWithPassword({
      email: SUPERADMIN_USER.email,
      password: DEFAULT_SUPERADMIN_PASSWORD,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }
}

export const adminAuthService = new AdminAuthService();
