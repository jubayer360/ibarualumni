import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { AppRole } from '../types/database.types';

const STORAGE_KEY_URL = 'iba_supabase_url';
const STORAGE_KEY_PUBLISHABLE = 'iba_supabase_anon_key';
const RETIRED_PROJECT_REFS = ['eqzboffbhukamammvqdi'];
const APPLICATION_ROLES: readonly AppRole[] = ['super_admin', 'admin', 'alumni', 'viewer'];

function envValue(name: keyof ImportMetaEnv): string {
  const value = import.meta.env[name];
  return typeof value === 'string' ? value.trim() : '';
}

function credentialProjectRef(value: string): string | null {
  const hostMatch = value.match(/https?:\/\/([a-z0-9]+)\.supabase\.co/i);
  if (hostMatch) return hostMatch[1];

  const token = value.split('.');
  if (token.length < 2) return null;

  try {
    const payload = JSON.parse(atob(token[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.ref === 'string' ? payload.ref : null;
  } catch {
    return null;
  }
}

export function parseJwtRole(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

/** True for a service-role JWT or a Supabase secret key. Those must never be used in the browser. */
export function isSecretApiKey(key: string): boolean {
  const value = key.trim();
  if (!value) return false;
  if (value.startsWith('sb_secret_')) return true;
  return parseJwtRole(value) === 'service_role';
}

function isPlaceholder(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    normalized.includes('your-project') ||
    normalized.includes('your-anon-key') ||
    normalized.includes('your-publishable-key')
  );
}

function isAppRole(value: string): value is AppRole {
  return (APPLICATION_ROLES as readonly string[]).includes(value);
}

function readStoredCredential(storageKey: string): string | null {
  if (typeof window === 'undefined') return null;
  const local = localStorage.getItem(storageKey)?.trim();
  if (!local) return null;

  const ref = credentialProjectRef(local);
  if (ref && RETIRED_PROJECT_REFS.includes(ref)) {
    localStorage.removeItem(STORAGE_KEY_URL);
    localStorage.removeItem(STORAGE_KEY_PUBLISHABLE);
    return null;
  }

  if (storageKey === STORAGE_KEY_PUBLISHABLE && isSecretApiKey(local)) {
    localStorage.removeItem(STORAGE_KEY_PUBLISHABLE);
    return null;
  }

  return local;
}

export function getActiveSupabaseUrl(): string {
  const local = readStoredCredential(STORAGE_KEY_URL);
  if (local && !isPlaceholder(local)) return local;
  return envValue('VITE_SUPABASE_URL');
}

export function getActiveSupabaseKey(): string {
  const local = readStoredCredential(STORAGE_KEY_PUBLISHABLE);
  if (local && !isPlaceholder(local) && !isSecretApiKey(local)) return local;

  const publishable = envValue('VITE_SUPABASE_PUBLISHABLE_KEY');
  if (publishable && !isPlaceholder(publishable) && !isSecretApiKey(publishable)) return publishable;

  const legacyAnon = envValue('VITE_SUPABASE_ANON_KEY');
  if (legacyAnon && !isPlaceholder(legacyAnon) && !isSecretApiKey(legacyAnon)) return legacyAnon;

  return '';
}

export function isCustomCredentialsSet(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(localStorage.getItem(STORAGE_KEY_URL) || localStorage.getItem(STORAGE_KEY_PUBLISHABLE));
}

function hasUsableConfig(): boolean {
  const url = getActiveSupabaseUrl();
  const key = getActiveSupabaseKey();
  return Boolean(url && key && !isPlaceholder(url) && !isPlaceholder(key) && !isSecretApiKey(key));
}

let activeClient: SupabaseClient | null = null;

function initClient(): SupabaseClient | null {
  if (!hasUsableConfig()) return null;

  try {
    return createClient(getActiveSupabaseUrl(), getActiveSupabaseKey(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch (err) {
    console.warn('[Supabase] Failed to initialize client:', err);
    return null;
  }
}

activeClient = initClient();

export let supabase: SupabaseClient | null = activeClient;

const clientListeners = new Set<() => void>();

export function onSupabaseClientChanged(listener: () => void): () => void {
  clientListeners.add(listener);
  return () => {
    clientListeners.delete(listener);
  };
}

function notifyClientChanged() {
  clientListeners.forEach((listener) => {
    try {
      listener();
    } catch (err) {
      console.warn('[Supabase] Client change listener failed:', err);
    }
  });
}

export function getSupabase(): SupabaseClient | null {
  if (!supabase) {
    supabase = initClient();
  }
  return supabase;
}

export function updateSupabaseCredentials(url: string, key: string): { success: boolean; message: string } {
  const trimmedUrl = url.trim();
  const trimmedKey = key.trim();

  if (!trimmedUrl || !trimmedKey || isPlaceholder(trimmedUrl) || isPlaceholder(trimmedKey)) {
    return { success: false, message: 'Enter the project URL and publishable key from .env.local.' };
  }

  if (isSecretApiKey(trimmedKey)) {
    return {
      success: false,
      message: 'The service-role key cannot be used in the browser. Use the publishable key.',
    };
  }

  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_URL, trimmedUrl);
      localStorage.setItem(STORAGE_KEY_PUBLISHABLE, trimmedKey);
    }
    supabase = initClient();
    notifyClientChanged();
    return { success: true, message: 'Supabase credentials saved successfully.' };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update credentials';
    return { success: false, message };
  }
}

export function resetSupabaseCredentials(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY_URL);
    localStorage.removeItem(STORAGE_KEY_PUBLISHABLE);
  }
  supabase = initClient();
  notifyClientChanged();
}

export function isSupabaseConfigured(): boolean {
  return hasUsableConfig();
}

export const STORAGE_BUCKETS = {
  PROFILE_PHOTOS: 'profile-photos',
  COMPANY_LOGOS: 'company-logos',
} as const;

/** Turns a company-logos object path into a public URL. Leaves data and http URLs unchanged. */
export function companyLogoPublicUrl(logoPath: string | null | undefined): string | undefined {
  if (!logoPath) return undefined;
  if (logoPath.startsWith('data:') || logoPath.startsWith('http://') || logoPath.startsWith('https://')) {
    return logoPath;
  }
  const base = getActiveSupabaseUrl().replace(/\/$/, '');
  const objectPath = logoPath.split('/').map((part) => encodeURIComponent(part)).join('/');
  return `${base}/storage/v1/object/public/${STORAGE_BUCKETS.COMPANY_LOGOS}/${objectPath}`;
}

export interface TableDiagnosticResult {
  tableName: string;
  status: 'ok' | 'protected' | 'missing' | 'error';
  statusCode?: number;
  errorCode?: string;
  errorMessage?: string;
  hint?: string;
  rowCount?: number;
}

export interface SupabaseHealthReport {
  isConfigured: boolean;
  projectUrl: string;
  hasKey: boolean;
  isKeyServiceRole: boolean;
  connectionVerified: boolean;
  authWorking: boolean;
  authError?: string;
  sessionRole: AppRole | null;
  hasPermissionIssues: boolean;
  hasMissingTables: boolean;
  overallStatus: 'connected' | 'missing_config' | 'error';
  tables: TableDiagnosticResult[];
  timestamp: string;
}

const TABLES_TO_TEST = [
  'alumni_profiles',
  'batches',
  'companies',
  'industries',
  'employment_records',
  'education_history',
  'profile_social_links',
  'alumni_activities',
  'academic_programs',
] as const;

/**
 * Confirms the project accepts the publishable key.
 * Uses the Auth health endpoint only, so alumni rows are not read or exposed.
 */
export async function verifySupabaseConnectivity(): Promise<{ ok: boolean; status?: number; error?: string }> {
  const url = getActiveSupabaseUrl();
  const key = getActiveSupabaseKey();

  if (!url || !key || isSecretApiKey(key)) {
    return { ok: false, error: 'Publishable Supabase configuration is missing.' };
  }

  try {
    const healthUrl = `${url.replace(/\/$/, '')}/auth/v1/health`;
    const response = await fetch(healthUrl, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    });

    if (!response.ok) {
      return { ok: false, status: response.status, error: `Auth health returned ${response.status}.` };
    }

    return { ok: true, status: response.status };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Auth health check failed';
    return { ok: false, error: message };
  }
}

async function readSessionRole(client: SupabaseClient): Promise<AppRole | null> {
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

export async function runSupabaseDiagnostics(): Promise<SupabaseHealthReport> {
  const url = getActiveSupabaseUrl();
  const key = getActiveSupabaseKey();
  const client = getSupabase();
  const isConfigured = hasUsableConfig();
  const timestamp = new Date().toISOString();

  if (!isConfigured || !client) {
    return {
      isConfigured: false,
      projectUrl: url,
      hasKey: Boolean(key),
      isKeyServiceRole: false,
      connectionVerified: false,
      authWorking: false,
      authError: key ? undefined : 'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
      sessionRole: null,
      hasPermissionIssues: false,
      hasMissingTables: false,
      overallStatus: 'missing_config',
      tables: [],
      timestamp,
    };
  }

  const health = await verifySupabaseConnectivity();
  let authWorking = health.ok;
  let authError = health.error;
  let sessionRole: AppRole | null = null;

  try {
    const authRes = await client.auth.getSession();
    if (authRes.error) {
      authWorking = false;
      authError = authRes.error.message;
    } else if (health.ok) {
      authWorking = true;
      sessionRole = await readSessionRole(client);
    }
  } catch (err: unknown) {
    authWorking = false;
    authError = err instanceof Error ? err.message : 'Auth check failed';
  }

  const results: TableDiagnosticResult[] = [];
  let hasPermissionIssues = false;
  let hasMissingTables = false;

  for (const table of TABLES_TO_TEST) {
    try {
      // Count on id only. select('*') asks for private columns such as
      // contact_email and phone_local, which the publishable key cannot read.
      const res = await client.from(table).select('id', { count: 'exact', head: true });

      if (res.error) {
        const code = res.error.code || '';
        const msg = res.error.message || '';
        const details = `${msg} ${res.error.details || ''} ${res.error.hint || ''}`.toLowerCase();

        if (
          code === '42501' ||
          code === 'PGRST301' ||
          res.status === 401 ||
          res.status === 403 ||
          details.includes('permission denied') ||
          details.includes('row-level security')
        ) {
          hasPermissionIssues = true;
          results.push({
            tableName: table,
            status: 'protected',
            statusCode: res.status,
            errorCode: code,
            errorMessage: msg,
            hint: 'Row Level Security is hiding this table from the publishable key. Sign in as Super Admin, Admin, Alumni, or Viewer.',
          });
        } else if (code === 'PGRST205' || msg.toLowerCase().includes('could not find')) {
          hasMissingTables = true;
          results.push({
            tableName: table,
            status: 'missing',
            statusCode: res.status,
            errorCode: code,
            errorMessage: msg,
            hint: 'Apply the versioned SQL in supabase/migrations. Do not grant public write access.',
          });
        } else {
          results.push({
            tableName: table,
            status: 'error',
            statusCode: res.status,
            errorCode: code,
            errorMessage: msg,
          });
        }
      } else {
        results.push({
          tableName: table,
          status: 'ok',
          statusCode: res.status,
          rowCount: res.count ?? 0,
        });
      }
    } catch (err: unknown) {
      results.push({
        tableName: table,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Query failed',
      });
    }
  }

  const overallStatus: SupabaseHealthReport['overallStatus'] =
    health.ok && authWorking ? 'connected' : 'error';

  return {
    isConfigured,
    projectUrl: url,
    hasKey: Boolean(key),
    isKeyServiceRole: false,
    connectionVerified: health.ok,
    authWorking,
    authError,
    sessionRole,
    hasPermissionIssues,
    hasMissingTables,
    overallStatus,
    tables: results,
    timestamp,
  };
}
