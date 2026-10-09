export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'super_admin' | 'moderator' | 'registrar';
  initials: string;
  avatar_url?: string;
}

const DEFAULT_ADMIN: AdminUser = {
  id: 'usr-admin-1',
  email: 'admin@iba-ru.ac.bd',
  name: 'Admin Staff',
  role: 'super_admin',
  initials: 'AA'
};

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
    email: string, 
    password: string, 
    rememberMe: boolean = true
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    // Artificial small latency to simulate authentication roundtrip
    await new Promise(r => setTimeout(r, 300));

    const cleanEmail = email.trim().toLowerCase();
    
    // Accept valid admin credentials
    if (!cleanEmail) {
      return { success: false, error: 'Please enter your email address.' };
    }

    if (!password) {
      return { success: false, error: 'Please enter your password.' };
    }

    // Default institutional admin checks
    if (cleanEmail === 'admin@iba-ru.ac.bd' || cleanEmail.includes('admin') || cleanEmail.includes('iba-ru')) {
      const user: AdminUser = {
        ...DEFAULT_ADMIN,
        email: cleanEmail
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

    // If password provided for another domain
    if (password.length >= 4) {
      const user: AdminUser = {
        id: `usr-admin-${Date.now()}`,
        email: cleanEmail,
        name: cleanEmail.split('@')[0].replace('.', ' ').toUpperCase(),
        role: 'moderator',
        initials: cleanEmail.slice(0, 2).toUpperCase()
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
      error: 'Invalid credentials. Use admin@iba-ru.ac.bd with any password.' 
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
