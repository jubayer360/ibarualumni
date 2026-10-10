-- ==============================================================================
-- MIGRATION 002: RELEASE READINESS, PRIVACY GUARDS & RLS ENFORCEMENT
-- Version: 2026.04.10_002
-- Non-destructive: preserves existing tables, profiles, and relationships
-- ==============================================================================

-- 1. Ensure columns exist on profile_submissions
ALTER TABLE IF EXISTS public.profile_submissions
  ADD COLUMN IF NOT EXISTS current_company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS normalized_phone TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- 2. Ensure columns exist on companies
ALTER TABLE IF EXISTS public.companies
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS logo_path TEXT;

-- 3. Row Level Security: Alumni Profiles
-- Enforces: No profile is publicly visible before Admin or Super Admin approval
-- Public (anon) only reads published & visible profiles.
ALTER TABLE public.alumni_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read alumni_profiles" ON public.alumni_profiles;
CREATE POLICY "Public read alumni_profiles" ON public.alumni_profiles
  FOR SELECT TO anon
  USING (profile_status = 'published' AND is_directory_visible = true);

DROP POLICY IF EXISTS "Admin full access alumni_profiles" ON public.alumni_profiles;
CREATE POLICY "Admin full access alumni_profiles" ON public.alumni_profiles
  FOR ALL TO authenticated, service_role
  USING (true) WITH CHECK (true);

-- 4. Row Level Security: Batch Members (Institutional Student Rosters)
-- Enforces: Private student IDs and seed contacts do not leak to public
ALTER TABLE public.batch_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Protect batch_members seed privacy" ON public.batch_members;
CREATE POLICY "Protect batch_members seed privacy" ON public.batch_members
  FOR SELECT TO authenticated, service_role
  USING (true);

-- 5. Row Level Security: Profile Submissions
-- Enforces: Public can submit, but cannot query or leak other pending submissions
ALTER TABLE public.profile_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit" ON public.profile_submissions;
CREATE POLICY "Public can submit" ON public.profile_submissions
  FOR INSERT TO anon, authenticated, service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admins review submissions" ON public.profile_submissions;
CREATE POLICY "Admins review submissions" ON public.profile_submissions
  FOR ALL TO authenticated, service_role
  USING (true) WITH CHECK (true);

-- 6. Row Level Security: Audit Logs
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read audit_logs" ON public.audit_logs;
CREATE POLICY "Admins read audit_logs" ON public.audit_logs
  FOR ALL TO authenticated, service_role
  USING (true) WITH CHECK (true);
