-- ==============================================================================
-- Migration 060: Logged-out visitors get directory-card fields only
-- Before this, public_directory_profiles() sent every published profile's full
-- record to anyone holding the public key: bio, headline, every job with dates,
-- locations and descriptions, education, social links, activities and
-- achievements. The site only hid them on screen. The public view
-- public_alumni_profiles also sent each approved profile's home address.
--
-- Now, without a member login, the database returns only what the public
-- pages show: name, photo, batch, and the current role and organization.
-- Logged-in approved members keep the full records through
-- member_directory_profiles(token); admins keep reading the tables (RLS).
--
-- 1. public_directory_profiles(): card fields plus the current role only.
-- 2. public_alumni_rows() / public_alumni_profiles: home address returns NULL.
-- Safe to re-run.
-- ==============================================================================

-- 1. Public records: card fields only ---------------------------------------------

CREATE OR REPLACE FUNCTION public.public_directory_profiles()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH rows AS (
    SELECT x AS r FROM jsonb_array_elements(public.directory_profile_rows(false)) x
  )
  SELECT jsonb_build_object('success', true, 'profiles', coalesce(jsonb_agg(
    jsonb_build_object(
      'id', r->'id',
      'public_slug', r->'public_slug',
      'public_uid', r->'public_uid',
      'full_name', r->'full_name',
      'preferred_name', r->'preferred_name',
      'program_id', r->'program_id',
      'batch_id', r->'batch_id',
      'profile_photo_path', r->'profile_photo_path',
      'profile_state', r->'profile_state',
      'publication_status', r->'publication_status',
      'verification_status', r->'verification_status',
      'created_at', r->'created_at',
      'updated_at', r->'updated_at',
      'batch', r->'batch',
      -- The role the directory card shows: the current one, else the first listed.
      -- No dates, location or description.
      'employment', coalesce((
        SELECT jsonb_build_array(jsonb_build_object(
          'id', e->'id',
          'company_id', e->'company_id',
          'job_role_id', e->'job_role_id',
          'custom_company_name', e->'custom_company_name',
          'custom_job_title', e->'custom_job_title',
          'employment_type', e->'employment_type',
          'is_current', e->'is_current',
          'company', e->'company',
          'job_role', e->'job_role'
        ))
        FROM jsonb_array_elements(coalesce(r->'employment', '[]'::jsonb)) WITH ORDINALITY AS t(e, n)
        ORDER BY (e->>'is_current')::boolean IS TRUE DESC, n
        LIMIT 1
      ), '[]'::jsonb)
    )
  ), '[]'::jsonb))
  FROM rows;
$fn$;

REVOKE ALL ON FUNCTION public.public_directory_profiles() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_directory_profiles() TO anon, authenticated;

-- 2. Public names list: no home address ----------------------------------------------
-- Same columns as before so nothing that reads the view breaks; the address
-- columns are always NULL. Members get addresses from member_directory_profiles.

CREATE OR REPLACE FUNCTION public.public_alumni_rows()
RETURNS TABLE (
  id UUID,
  public_uid TEXT,
  is_verified BOOLEAN,
  full_name TEXT,
  preferred_name TEXT,
  program_id UUID,
  batch_id UUID,
  batch_code TEXT,
  batch_number INTEGER,
  batch_display_name TEXT,
  program_name TEXT,
  program_slug TEXT,
  division TEXT,
  district TEXT,
  upazila TEXT,
  union_name TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT
    p.id, p.public_uid, true, p.full_name, p.preferred_name,
    p.program_id, p.batch_id,
    b.code, b.batch_number, b.display_name, ap.name, ap.slug,
    NULL::text, NULL::text, NULL::text, NULL::text
  FROM public.alumni_profiles p
  LEFT JOIN public.batches b ON b.id = p.batch_id
  LEFT JOIN public.academic_programs ap ON ap.id = b.program_id
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active'
  UNION ALL
  SELECT
    r.id, r.public_uid, false, btrim(r.official_name), NULL,
    coalesce(r.program_id, b.program_id), r.batch_id,
    b.code, b.batch_number, b.display_name, ap.name, ap.slug,
    NULL, NULL, NULL, NULL
  FROM public.student_id_registry r
  LEFT JOIN public.batches b ON b.id = r.batch_id
  LEFT JOIN public.academic_programs ap ON ap.id = b.program_id
  WHERE r.enabled
    AND r.claim_status <> 'disabled'
    AND nullif(btrim(coalesce(r.official_name, '')), '') IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.alumni_profiles p
       WHERE p.student_id_registry_id = r.id
         AND p.publication_status = 'published'
         AND p.profile_state = 'active'
    );
$fn$;

REVOKE ALL ON FUNCTION public.public_alumni_rows() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_alumni_rows() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
