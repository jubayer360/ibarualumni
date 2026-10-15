-- ==============================================================================
-- Migration 033: Members-only profile data
-- Public visitors may see a published profile's name, batch and address only.
-- Before this migration the publishable (anon) key could read bio, headline,
-- employment, education, social links, activities and achievements for every
-- published profile straight from the tables.
--
-- 1. anon loses SELECT on the profile tables. Table policies only let admins
--    (and an authenticated owner) read rows directly.
-- 2. public_alumni_profiles: the narrow public view (name, batch, address).
-- 3. member_directory_profiles(student_id, phone): full published records for a
--    caller whose own profile is active and published (approved).
-- 4. public_directory_stats(): counts for the homepage (people, organizations,
--    alumni per company) without any per-person career data.
-- Safe to re-run.
-- ==============================================================================

-- 1. Lock the profile tables -----------------------------------------------------

REVOKE SELECT ON public.alumni_profiles FROM anon;
REVOKE SELECT (
  id, public_slug, full_name, preferred_name, program_id, batch_id,
  profile_photo_path, bio, headline, division, district, upazila, union_name,
  academic_status, career_status, profile_state, publication_status,
  verification_status, source_type, published_at, created_at, updated_at, student_id
) ON public.alumni_profiles FROM anon;

REVOKE SELECT ON
  public.employment_records,
  public.education_history,
  public.profile_social_links,
  public.alumni_activities,
  public.achievements
FROM anon;

ALTER POLICY "Published profiles are readable" ON public.alumni_profiles
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(id));

ALTER POLICY "Published employment is readable" ON public.employment_records
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

ALTER POLICY "Published education is readable" ON public.education_history
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

ALTER POLICY "Published social links are readable" ON public.profile_social_links
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

ALTER POLICY "Published activities are readable" ON public.alumni_activities
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

ALTER POLICY "Published achievements are readable" ON public.achievements
  TO authenticated
  USING (public.is_admin_or_super() OR public.current_user_owns_profile(profile_id));

-- 2. Public view -----------------------------------------------------------------
-- The rows come from a SECURITY DEFINER function so the view itself can stay
-- security_invoker (no RLS bypass on the view, no base-table grant for anon).

DROP VIEW IF EXISTS public.public_alumni_profiles;
DROP FUNCTION IF EXISTS public.public_alumni_rows();

CREATE FUNCTION public.public_alumni_rows()
RETURNS TABLE (
  id UUID,
  public_slug TEXT,
  student_id TEXT,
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
  union_name TEXT,
  publication_status TEXT,
  profile_state TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT
    p.id, p.public_slug, p.student_id::text, p.full_name, p.preferred_name,
    p.program_id, p.batch_id,
    b.code, b.batch_number, b.display_name, ap.name, ap.slug,
    p.division, p.district, p.upazila, p.union_name,
    p.publication_status, p.profile_state
  FROM public.alumni_profiles p
  LEFT JOIN public.batches b ON b.id = p.batch_id
  LEFT JOIN public.academic_programs ap ON ap.id = b.program_id
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';
$fn$;

REVOKE ALL ON FUNCTION public.public_alumni_rows() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_alumni_rows() TO anon, authenticated;

CREATE VIEW public.public_alumni_profiles
WITH (security_invoker = true)
AS SELECT * FROM public.public_alumni_rows();

REVOKE ALL ON public.public_alumni_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_alumni_profiles TO anon, authenticated;

-- 3. Full records for approved members -------------------------------------------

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
  v_profiles JSONB;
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

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'student_id', p.student_id,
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
        'id', r.id, 'profile_id', r.profile_id, 'company_id', r.company_id,
        'custom_company_name', r.custom_company_name, 'custom_job_title', r.custom_job_title,
        'location_text', r.location_text, 'start_date', r.start_date, 'end_date', r.end_date,
        'is_current', r.is_current, 'description', r.description,
        'company', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug,
                                              'website_url', c.website_url, 'logo_path', c.logo_path)
                    FROM public.companies c WHERE c.id = r.company_id)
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
  INTO v_profiles
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';

  RETURN jsonb_build_object('success', true, 'profiles', v_profiles);
END;
$fn$;

REVOKE ALL ON FUNCTION public.member_directory_profiles(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.member_directory_profiles(TEXT, TEXT) TO anon, authenticated;

-- 4. Homepage counts ---------------------------------------------------------------
-- organization_count mirrors analyticsService: active company names plus each
-- published profile's current (else first) employer, deduplicated by name.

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
    'total_alumni', (SELECT count(*) FROM pub),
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
