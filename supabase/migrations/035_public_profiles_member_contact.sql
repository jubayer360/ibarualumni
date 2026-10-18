-- ==============================================================================
-- Migration 035: Public alumni profiles, contact details for members
-- The directory and approved profiles become public again (photo, bio,
-- career, education, achievements, social links). Only the phone number and
-- email address stay members-only.
--
-- 1. directory_profile_rows(include_contact): the published records, shared
--    by the two RPCs below. Not callable through the API.
-- 2. public_directory_profiles(): full published records without contact
--    details, for anyone.
-- 3. member_directory_profiles(student_id, phone): the same records plus
--    contact_email and phone_local, for a caller whose own profile is approved.
-- 4. public_directory_stats(): total_alumni counts every name in the directory
--    (approved profiles and roster names added by admins).
-- Tables stay locked: anon still has no SELECT on the profile tables.
-- Safe to re-run.
-- ==============================================================================

-- 1. Shared record builder -------------------------------------------------------

CREATE OR REPLACE FUNCTION public.directory_profile_rows(p_include_contact BOOLEAN)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'public_uid', p.public_uid,
    'contact_email', CASE WHEN p_include_contact THEN p.contact_email END,
    'phone_local', CASE WHEN p_include_contact THEN p.phone_local END,
    'full_name', p.full_name,
    'preferred_name', p.preferred_name,
    'program_id', p.program_id,
    'batch_id', p.batch_id,
    'profile_photo_path', p.profile_photo_path,
    'bio', p.bio,
    'headline', p.headline,
    'division', p.division,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name,
    'academic_status', p.academic_status,
    'career_status', p.career_status,
    'profile_state', p.profile_state,
    'publication_status', p.publication_status,
    'verification_status', p.verification_status,
    'source_type', p.source_type,
    'published_at', p.published_at,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'batch', (
      SELECT jsonb_build_object(
        'id', b.id, 'code', b.code, 'batch_number', b.batch_number,
        'display_name', b.display_name, 'admission_year', b.admission_year,
        'graduation_year', b.graduation_year, 'is_active', b.is_active,
        'program', (SELECT jsonb_build_object('name', ap.name, 'slug', ap.slug)
                    FROM public.academic_programs ap WHERE ap.id = b.program_id)
      )
      FROM public.batches b WHERE b.id = p.batch_id
    ),
    'employment', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'profile_id', r.profile_id, 'company_id', r.company_id, 'job_role_id', r.job_role_id,
        'custom_company_name', r.custom_company_name, 'custom_job_title', r.custom_job_title,
        'location_text', r.location_text, 'start_date', r.start_date, 'end_date', r.end_date,
        'is_current', r.is_current, 'description', r.description,
        'company', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug,
                                              'website_url', c.website_url, 'logo_path', c.logo_path)
                    FROM public.companies c WHERE c.id = r.company_id),
        'job_role', (SELECT jsonb_build_object('id', jr.id, 'name', jr.name, 'slug', jr.slug)
                     FROM public.job_roles jr WHERE jr.id = r.job_role_id AND jr.is_active)
      ) ORDER BY r.sort_order, r.created_at), '[]'::jsonb)
      FROM public.employment_records r WHERE r.profile_id = p.id
    ),
    'education', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'profile_id', e.profile_id, 'custom_institution_name', e.custom_institution_name,
        'degree', e.degree, 'field_of_study', e.field_of_study,
        'start_year', e.start_year, 'end_year', e.end_year, 'description', e.description
      ) ORDER BY e.sort_order, e.created_at), '[]'::jsonb)
      FROM public.education_history e WHERE e.profile_id = p.id
    ),
    'socials', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'profile_id', s.profile_id, 'platform', s.platform, 'url', s.url, 'label', s.label
      ) ORDER BY s.sort_order), '[]'::jsonb)
      FROM public.profile_social_links s WHERE s.profile_id = p.id
    ),
    'activities', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'profile_id', a.profile_id, 'custom_activity_name', a.custom_activity_name,
        'role_title', a.role_title, 'start_date', a.start_date, 'end_date', a.end_date,
        'is_current', a.is_current, 'description', a.description
      ) ORDER BY a.created_at), '[]'::jsonb)
      FROM public.alumni_activities a WHERE a.profile_id = p.id
    ),
    'achievements', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', ac.id, 'kind', ac.kind, 'title', ac.title, 'event_name', ac.event_name,
        'position', ac.position, 'organizer', ac.organizer, 'company_name', ac.company_name,
        'year', ac.year, 'description', ac.description
      ) ORDER BY ac.created_at), '[]'::jsonb)
      FROM public.achievements ac WHERE ac.profile_id = p.id
    )
  ) ORDER BY p.created_at DESC), '[]'::jsonb)
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';
$fn$;

REVOKE ALL ON FUNCTION public.directory_profile_rows(BOOLEAN) FROM PUBLIC, anon, authenticated;

-- 2. Public records ---------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.public_directory_profiles()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object('success', true, 'profiles', public.directory_profile_rows(false));
$fn$;

REVOKE ALL ON FUNCTION public.public_directory_profiles() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_directory_profiles() TO anon, authenticated;

-- 3. Member records (with contact details) -----------------------------------------

CREATE OR REPLACE FUNCTION public.member_directory_profiles(p_student_id TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT := public.normalize_phone_number(p_phone);
  v_student TEXT := nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
BEGIN
  IF v_phone IS NULL OR v_student IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.student_id_registry r
    JOIN public.alumni_profiles me ON me.id = r.claimed_profile_id
    WHERE r.student_id = v_student
      AND r.normalized_phone = v_phone
      AND r.claim_status = 'claimed'
      AND me.profile_state = 'active'
      AND me.publication_status = 'published'
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_member');
  END IF;

  RETURN jsonb_build_object('success', true, 'profiles', public.directory_profile_rows(true));
END;
$fn$;

REVOKE ALL ON FUNCTION public.member_directory_profiles(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.member_directory_profiles(TEXT, TEXT) TO anon, authenticated;

-- 4. Homepage counts ----------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.public_directory_stats()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH pub AS (
    SELECT id FROM public.alumni_profiles
    WHERE publication_status = 'published' AND profile_state = 'active'
  ),
  emp AS (
    SELECT r.profile_id, r.company_id, r.is_current, r.sort_order, r.created_at,
           lower(btrim(coalesce(nullif(btrim(r.custom_company_name), ''), c.name, ''))) AS company_name
    FROM public.employment_records r
    JOIN pub ON pub.id = r.profile_id
    LEFT JOIN public.companies c ON c.id = r.company_id
  ),
  primary_emp AS (
    SELECT DISTINCT ON (profile_id) profile_id, company_name
    FROM emp
    ORDER BY profile_id, is_current DESC, sort_order, created_at
  ),
  org_names AS (
    SELECT lower(btrim(name)) AS name FROM public.companies WHERE is_active
    UNION
    SELECT company_name FROM primary_emp WHERE company_name <> ''
  ),
  company_counts AS (
    SELECT c.id AS company_id, count(DISTINCT emp.profile_id) AS alumni_count
    FROM public.companies c
    JOIN emp ON emp.company_id = c.id OR emp.company_name = lower(btrim(c.name))
    WHERE c.is_active
    GROUP BY c.id
  )
  SELECT jsonb_build_object(
    'success', true,
    -- Everyone in the directory: approved profiles plus roster names not signed up yet.
    'total_alumni', (SELECT count(*) FROM public.public_alumni_rows()),
    'organization_count', (SELECT count(*) FROM org_names),
    'companies', coalesce((
      SELECT jsonb_agg(jsonb_build_object('company_id', company_id, 'alumni_count', alumni_count))
      FROM company_counts
    ), '[]'::jsonb)
  );
$fn$;

REVOKE ALL ON FUNCTION public.public_directory_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_directory_stats() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
