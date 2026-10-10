import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Local storage keys for customizable connection in browser
const STORAGE_KEY_URL = 'iba_supabase_url';
const STORAGE_KEY_ANON = 'iba_supabase_anon_key';

export function getActiveSupabaseUrl(): string {
  if (typeof window !== 'undefined') {
    const local = localStorage.getItem(STORAGE_KEY_URL);
    if (local && local.trim().length > 0) return local.trim();
  }
  return (import.meta.env.VITE_SUPABASE_URL || 'https://eqzboffbhukamammvqdi.supabase.co').trim();
}

export function getActiveSupabaseKey(): string {
  if (typeof window !== 'undefined') {
    const local = localStorage.getItem(STORAGE_KEY_ANON);
    if (local && local.trim().length > 0) return local.trim();
  }
  return (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
}

export function isCustomCredentialsSet(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(localStorage.getItem(STORAGE_KEY_URL) || localStorage.getItem(STORAGE_KEY_ANON));
}

let activeClient: SupabaseClient | null = null;

function initClient(): SupabaseClient | null {
  const url = getActiveSupabaseUrl();
  const key = getActiveSupabaseKey();

  if (!url || !key || url.includes('your-project') || key.includes('your-anon-key')) {
    return null;
  }

  try {
    return createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  } catch (err) {
    console.warn('[Supabase] Failed to initialize client:', err);
    return null;
  }
}

activeClient = initClient();

export let supabase: SupabaseClient | null = activeClient;

export function getSupabase(): SupabaseClient | null {
  if (!supabase) {
    supabase = initClient();
  }
  return supabase;
}

export function updateSupabaseCredentials(url: string, key: string): { success: boolean; message: string } {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_URL, url.trim());
      localStorage.setItem(STORAGE_KEY_ANON, key.trim());
    }
    supabase = initClient();
    return { success: true, message: 'Supabase credentials saved successfully.' };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Failed to update credentials' };
  }
}

export function resetSupabaseCredentials(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY_URL);
    localStorage.removeItem(STORAGE_KEY_ANON);
  }
  supabase = initClient();
}

export const isSupabaseConfigured = Boolean(
  getActiveSupabaseUrl() && 
  getActiveSupabaseKey() && 
  !getActiveSupabaseUrl().includes('your-project')
);

// Storage bucket names based on Master Specification
export const STORAGE_BUCKETS = {
  PROFILE_PHOTOS: 'profile-photos',
  COMPANY_LOGOS: 'company-logos'
} as const;

export interface TableDiagnosticResult {
  tableName: string;
  status: 'ok' | 'permission_denied' | 'missing' | 'error';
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
  authWorking: boolean;
  authError?: string;
  hasPermissionIssues: boolean;
  hasMissingTables: boolean;
  overallStatus: 'connected' | 'needs_sql_fix' | 'missing_config' | 'error';
  tables: TableDiagnosticResult[];
  timestamp: string;
}

// Diagnostic runner to test Supabase connection and give precise error codes
export async function runSupabaseDiagnostics(): Promise<SupabaseHealthReport> {
  const url = getActiveSupabaseUrl();
  const key = getActiveSupabaseKey();
  const client = getSupabase();

  const isConfigured = Boolean(url && key && !url.includes('your-project'));
  const isKeyServiceRole = key.toLowerCase().includes('service_role') || (key.length > 100 && key.startsWith('eyJ') && parseJwtRole(key) === 'service_role');

  if (!isConfigured || !client) {
    return {
      isConfigured: false,
      projectUrl: url,
      hasKey: Boolean(key),
      isKeyServiceRole: false,
      authWorking: false,
      hasPermissionIssues: false,
      hasMissingTables: false,
      overallStatus: 'missing_config',
      tables: [],
      timestamp: new Date().toISOString()
    };
  }

  let authWorking = false;
  let authError: string | undefined;

  try {
    const authRes = await client.auth.getSession();
    if (authRes.error) {
      authError = authRes.error.message;
    } else {
      authWorking = true;
    }
  } catch (err: any) {
    authError = err?.message || 'Auth check failed';
  }

  const tablesToTest = [
    'alumni_profiles',
    'batches',
    'companies',
    'industries',
    'employment_records',
    'education_history',
    'profile_social_links',
    'alumni_activities',
    'academic_programs'
  ];

  const results: TableDiagnosticResult[] = [];
  let hasPermissionIssues = false;
  let hasMissingTables = false;

  for (const table of tablesToTest) {
    try {
      const res = await client.from(table).select('*', { count: 'exact', head: true });
      
      if (res.error) {
        const code = res.error.code || '';
        const msg = res.error.message || '';
        
        if (code === '42501' || msg.toLowerCase().includes('permission denied')) {
          hasPermissionIssues = true;
          results.push({
            tableName: table,
            status: 'permission_denied',
            statusCode: res.status,
            errorCode: code,
            errorMessage: msg,
            hint: res.error.hint || 'Run the Grant SQL script in your Supabase SQL Editor to grant public SELECT to anon role.'
          });
        } else if (code === 'PGRST205' || msg.toLowerCase().includes('could not find')) {
          hasMissingTables = true;
          results.push({
            tableName: table,
            status: 'missing',
            statusCode: res.status,
            errorCode: code,
            errorMessage: msg,
            hint: 'Table not found in Supabase schema cache.'
          });
        } else {
          results.push({
            tableName: table,
            status: 'error',
            statusCode: res.status,
            errorCode: code,
            errorMessage: msg
          });
        }
      } else {
        results.push({
          tableName: table,
          status: 'ok',
          statusCode: res.status,
          rowCount: res.count !== null && res.count !== undefined ? res.count : 0
        });
      }
    } catch (err: any) {
      results.push({
        tableName: table,
        status: 'error',
        errorMessage: err?.message || 'Query failed'
      });
    }
  }

  let overallStatus: 'connected' | 'needs_sql_fix' | 'missing_config' | 'error' = 'connected';
  if (hasPermissionIssues) {
    overallStatus = 'needs_sql_fix';
  } else if (!authWorking) {
    overallStatus = 'error';
  } else if (results.some(r => r.status === 'error')) {
    overallStatus = 'error';
  }

  return {
    isConfigured,
    projectUrl: url,
    hasKey: Boolean(key),
    isKeyServiceRole,
    authWorking,
    authError,
    hasPermissionIssues,
    hasMissingTables,
    overallStatus,
    tables: results,
    timestamp: new Date().toISOString()
  };
}

function parseJwtRole(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length >= 2) {
      const payload = JSON.parse(atob(parts[1]));
      return payload.role || null;
    }
  } catch {
    // Ignore JWT decode errors
  }
  return null;
}

// 1-Click Copyable SQL to fix Supabase permissions and RLS for all tables
export const SUPABASE_FIX_PERMISSIONS_SQL = `-- ==============================================================================
-- IBA RU ALUMNI DIRECTORY: GRANT PERMISSIONS & ENABLE PUBLIC READ/WRITE
-- Paste and Run this in your Supabase SQL Editor:
-- Dashboard -> SQL Editor -> New Query -> Run
-- ==============================================================================

-- 1. Grant public schema usage to anon and authenticated roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- 2. Grant table and sequence permissions to anon and authenticated roles
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

-- 3. Set default privileges so future tables and sequences automatically inherit permissions
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated, service_role;

-- 4. Alumni Profiles Policies (RLS: Prevent pending profiles from leaking to public)
ALTER TABLE public.alumni_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read alumni_profiles" ON public.alumni_profiles;
CREATE POLICY "Public read alumni_profiles" ON public.alumni_profiles FOR SELECT TO anon 
USING (profile_status = 'published' AND is_directory_visible = true);

DROP POLICY IF EXISTS "Admin full access alumni_profiles" ON public.alumni_profiles;
CREATE POLICY "Admin full access alumni_profiles" ON public.alumni_profiles FOR ALL TO authenticated, service_role 
USING (true) WITH CHECK (true);

-- 5. Companies Policies
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read companies" ON public.companies;
CREATE POLICY "Public read companies" ON public.companies FOR SELECT TO anon, authenticated, service_role USING (true);

DROP POLICY IF EXISTS "Public write companies" ON public.companies;
CREATE POLICY "Public write companies" ON public.companies FOR ALL TO anon, authenticated, service_role USING (true) WITH CHECK (true);

-- 6. Batches Policies
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read batches" ON public.batches;
CREATE POLICY "Public read batches" ON public.batches FOR SELECT TO anon, authenticated, service_role USING (true);

DROP POLICY IF EXISTS "Public write batches" ON public.batches;
CREATE POLICY "Public write batches" ON public.batches FOR ALL TO anon, authenticated, service_role USING (true) WITH CHECK (true);

-- 7. Academic Programs Policies
ALTER TABLE public.academic_programs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read academic_programs" ON public.academic_programs;
CREATE POLICY "Public read academic_programs" ON public.academic_programs FOR SELECT TO anon, authenticated, service_role USING (true);

-- 8. Industries Policies
ALTER TABLE public.industries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read industries" ON public.industries;
CREATE POLICY "Public read industries" ON public.industries FOR SELECT TO anon, authenticated, service_role USING (true);

DROP POLICY IF EXISTS "Public write industries" ON public.industries;
CREATE POLICY "Public write industries" ON public.industries FOR ALL TO anon, authenticated, service_role USING (true) WITH CHECK (true);

-- 9. Employment Records Policies
ALTER TABLE public.employment_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read employment_records" ON public.employment_records;
CREATE POLICY "Public read employment_records" ON public.employment_records FOR ALL TO anon, authenticated, service_role USING (true) WITH CHECK (true);

-- 10. Education History Policies
ALTER TABLE public.education_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read education_history" ON public.education_history;
CREATE POLICY "Public read education_history" ON public.education_history FOR ALL TO anon, authenticated, service_role USING (true) WITH CHECK (true);

-- 11. Profile Social Links Policies
ALTER TABLE public.profile_social_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read profile_social_links" ON public.profile_social_links;
CREATE POLICY "Public read profile_social_links" ON public.profile_social_links FOR ALL TO anon, authenticated, service_role USING (true) WITH CHECK (true);

-- 12. Alumni Activities Policies
ALTER TABLE public.alumni_activities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read alumni_activities" ON public.alumni_activities;
CREATE POLICY "Public read alumni_activities" ON public.alumni_activities FOR ALL TO anon, authenticated, service_role USING (true) WITH CHECK (true);

-- 13. Batch Members Seed Records (RLS: Prevent private student IDs from leaking to public)
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'batch_members') THEN
    ALTER TABLE public.batch_members ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Protect batch_members seed privacy" ON public.batch_members;
    CREATE POLICY "Protect batch_members seed privacy" ON public.batch_members FOR SELECT TO authenticated, service_role USING (true);
  END IF;
END $$;

-- 14. Submissions Table (RLS: Public can submit, but cannot view pending profiles)
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'profile_submissions') THEN
    ALTER TABLE public.profile_submissions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Public can submit" ON public.profile_submissions;
    CREATE POLICY "Public can submit" ON public.profile_submissions FOR INSERT TO anon, authenticated, service_role WITH CHECK (true);
    DROP POLICY IF EXISTS "Admins review submissions" ON public.profile_submissions;
    CREATE POLICY "Admins review submissions" ON public.profile_submissions FOR ALL TO authenticated, service_role USING (true) WITH CHECK (true);
  END IF;
END $$;
`;
