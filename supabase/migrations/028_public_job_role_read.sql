-- ==============================================================================
-- Migration 028: Public read access to active job roles
-- The public signup and profile forms (RoleHistoryFields, CareerHistorySection)
-- read job_roles with the anon key to suggest role titles. Migration 003 limited
-- the policy to authenticated users and anon had no SELECT grant, so the
-- suggestions were always empty for alumni. Job roles are reference data like
-- industries and companies, which anon can already read.
-- ==============================================================================

GRANT SELECT ON public.job_roles TO anon, authenticated;

DROP POLICY IF EXISTS "Active job roles are readable" ON public.job_roles;
CREATE POLICY "Active job roles are readable"
  ON public.job_roles FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

NOTIFY pgrst, 'reload schema';
