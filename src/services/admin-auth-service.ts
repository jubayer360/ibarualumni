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
  email: 'superadmin@iba-ru.ac.bd',
  name: 'Super Administrator',
  role: 'super_admin',
  initials: 'SA'
};

const DEFAULT_SUPERADMIN_KEY = 'superadmin';
const DEFAULT_SUPERADMIN_PASSWORD = 'ibaisascam!';

class AdminAuthService {
  private currentUser: AdminUser | null = null;
  private storageKey = 'iba_ru_admin_session';

  constructor() {
    this.restoreSession();
  }

  private restoreSession() {
    try {
      const stored = localStorage.getItem(this.storageKey) || sessionStorage.getItem(this.storageKey);
      if (stored) {
        this.currentUser = JSON.parse(stored);
      }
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
      cleanInput === 'superadmin@iba-ru.ac.bd' ||
      cleanInput === 'admin@iba-ru.ac.bd' ||
      cleanInput === 'admin'
    );

    if (isSuperadminMatch) {
      if (cleanPass === DEFAULT_SUPERADMIN_PASSWORD) {
        const user: AdminUser = {
          ...SUPERADMIN_USER
        };
        this.currentUser = user;

        const serialized = JSON.stringify(user);
        if (rememberMe) {
          localStorage.setItem(this.storageKey, serialized);
        } else {
          sessionStorage.setItem(this.storageKey, serialized);
        }

        return { success: true, user };
      } else {
        return {
          success: false,
          error: 'Incorrect password for superadmin. Default password is "ibaisascam!".'
        };
      }
    }

    // 2. Staff moderator login fallback with valid password
    if (cleanPass === DEFAULT_SUPERADMIN_PASSWORD || cleanPass.length >= 6) {
      const user: AdminUser = {
        id: `usr-admin-${Date.now()}`,
        email: cleanInput.includes('@') ? cleanInput : `${cleanInput}@iba-ru.ac.bd`,
        name: cleanInput.replace(/[@._-]/g, ' ').toUpperCase(),
        role: 'moderator',
        initials: cleanInput.slice(0, 2).toUpperCase()
      };
      this.currentUser = user;
      
      const serialized = JSON.stringify(user);
      if (rememberMe) {
        localStorage.setItem(this.storageKey, serialized);
      } else {
        sessionStorage.setItem(this.storageKey, serialized);
      }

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
  }
}

export const adminAuthService = new AdminAuthService();
