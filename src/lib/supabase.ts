import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Read Vite client environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseAnonKey && 
  !supabaseUrl.includes('your-project') &&
  !supabaseAnonKey.includes('your-anon-key')
);

// Fallback dummy client if credentials are not configured yet, to prevent app crashing before deployment
let client: SupabaseClient | null = null;

if (isSupabaseConfigured) {
  try {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  } catch (err) {
    console.warn('[Supabase] Failed to initialize Supabase client:', err);
    client = null;
  }
}

export const supabase = client;

// Storage bucket names based on Master Specification
export const STORAGE_BUCKETS = {
  PROFILE_PHOTOS: 'profile-photos',
  COMPANY_LOGOS: 'company-logos'
} as const;
