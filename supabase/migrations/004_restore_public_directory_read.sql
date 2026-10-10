-- ==============================================================================
-- PUBLIC DIRECTORY READ ACCESS
-- Version: 2026.10.10_004
-- Migration 003 revoked anon and limited read policies to authenticated.
-- The directory and its health check use the publishable key, which is anon.
-- Private columns and admin tables stay revoked.
-- Safe to re-run.
-- ==============================================================================

GRANT SELECT (
  id, public_slug, full_name, preferred_name, program_id, batch_id,
  profile_photo_path, bio, division, district, upazila, union_name,
  academic_status, career_status, profile_state, publication_status,
  verification_status, source_type, published_at, created_at, updated_at
) ON public.alumni_profiles TO anon;

GRANT SELECT ON
  public.academic_programs,
  public.batches,
  public.industries,
  public.companies,
  public.employment_records,
  public.education_history,
  public.profile_social_links,
  public.alumni_activities
TO anon;

ALTER POLICY "Published profiles are readable"
  ON public.alumni_profiles TO anon, authenticated;
ALTER POLICY "Published employment is readable"
  ON public.employment_records TO anon, authenticated;
ALTER POLICY "Published education is readable"
  ON public.education_history TO anon, authenticated;
ALTER POLICY "Published social links are readable"
  ON public.profile_social_links TO anon, authenticated;
ALTER POLICY "Published activities are readable"
  ON public.alumni_activities TO anon, authenticated;
ALTER POLICY "Active reference data is readable"
  ON public.companies TO anon, authenticated;
ALTER POLICY "Active batches are readable"
  ON public.batches TO anon, authenticated;
ALTER POLICY "Active programs are readable"
  ON public.academic_programs TO anon, authenticated;
ALTER POLICY "Active industries are readable"
  ON public.industries TO anon, authenticated;

-- Policies call this to allow admins through. For anon it returns false.
GRANT EXECUTE ON FUNCTION public.is_admin_or_super() TO anon;

-- Owner checks must not require anon to read profile_accounts.
CREATE OR REPLACE FUNCTION public.current_user_owns_profile(target_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.profile_accounts pa
    WHERE pa.profile_id = target_profile_id
      AND pa.auth_user_id = auth.uid()
      AND pa.status = 'active'
  );
$fn$;

REVOKE ALL ON FUNCTION public.current_user_owns_profile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_owns_profile(UUID) TO anon, authenticated;

ALTER POLICY "Published profiles are readable"
  ON public.alumni_profiles
  USING (
    (publication_status = 'published' AND profile_state = 'active')
    OR public.is_admin_or_super()
    OR public.current_user_owns_profile(id)
  );

ALTER POLICY "Published employment is readable"
  ON public.employment_records
  USING (
    public.is_admin_or_super()
    OR public.current_user_owns_profile(profile_id)
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = employment_records.profile_id
        AND p.publication_status = 'published'
        AND p.profile_state = 'active'
    )
  );

NOTIFY pgrst, 'reload schema';
