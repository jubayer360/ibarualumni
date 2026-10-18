-- ==============================================================================
-- Migration 034: Public profile IDs, roster names in the directory, role links
-- Student IDs are half of the member login, so they must never appear in a URL.
--
-- 1. public_uid: a random 4-character ID (a-z, 0-9) for every roster student,
--    assigned automatically when an admin adds the student. Profiles take the
--    ID of their roster row (or get their own when they have none). Profiles
--    are shown at /profile/<public_uid>.
-- 2. alumni_profiles.student_id (the copy used by /directories/<student_id>)
--    and its sync triggers are removed, so the old links stop working.
-- 3. public_alumni_profiles lists every roster name as soon as it is added.
--    Rows with an approved profile are is_verified = true and keep the
--    published name, batch and address. Other rows carry the name and batch only.
-- 4. member_directory_profiles returns public_uid instead of student_id and
--    the linked job role (id, name, slug) of each employment record.
-- 5. public_profile_card(uid): name, short bio and photo for link previews.
-- Safe to re-run.
-- ==============================================================================

-- 1. Public IDs -----------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.generate_public_uid()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_chars CONSTANT TEXT := 'abcdefghijklmnopqrstuvwxyz0123456789';
  v_uid TEXT;
BEGIN
  LOOP
    SELECT string_agg(substr(v_chars, 1 + floor(random() * 36)::INT, 1), '')
      INTO v_uid
      FROM generate_series(1, 4);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.student_id_registry WHERE public_uid = v_uid)
          AND NOT EXISTS (SELECT 1 FROM public.alumni_profiles WHERE public_uid = v_uid);
  END LOOP;
  RETURN v_uid;
END;
$fn$;

ALTER TABLE public.student_id_registry ADD COLUMN IF NOT EXISTS public_uid TEXT;
ALTER TABLE public.alumni_profiles ADD COLUMN IF NOT EXISTS public_uid TEXT;

-- One row per statement so each new ID sees the ones assigned before it.
DO $do$
DECLARE
  v_id UUID;
BEGIN
  FOR v_id IN SELECT id FROM public.student_id_registry WHERE public_uid IS NULL ORDER BY created_at LOOP
    UPDATE public.student_id_registry SET public_uid = public.generate_public_uid() WHERE id = v_id;
  END LOOP;
END;
$do$;

ALTER TABLE public.student_id_registry ALTER COLUMN public_uid SET DEFAULT public.generate_public_uid();
ALTER TABLE public.student_id_registry ALTER COLUMN public_uid SET NOT NULL;
ALTER TABLE public.student_id_registry DROP CONSTRAINT IF EXISTS student_id_registry_public_uid_format;
ALTER TABLE public.student_id_registry ADD CONSTRAINT student_id_registry_public_uid_format
  CHECK (public_uid ~ '^[a-z0-9]{4}$');
CREATE UNIQUE INDEX IF NOT EXISTS student_id_registry_public_uid_key ON public.student_id_registry (public_uid);

-- A profile linked to a roster row shares its ID. An unlinked profile gets its
-- own, and a fresh one when it is unlinked, so the roster row keeps its ID alone.
CREATE OR REPLACE FUNCTION public.sync_profile_public_uid()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.student_id_registry_id IS NOT NULL THEN
    SELECT r.public_uid INTO NEW.public_uid
      FROM public.student_id_registry r
     WHERE r.id = NEW.student_id_registry_id;
  ELSIF TG_OP = 'UPDATE' AND OLD.student_id_registry_id IS NOT NULL THEN
    NEW.public_uid := public.generate_public_uid();
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.public_uid := OLD.public_uid;
  END IF;
  IF NEW.public_uid IS NULL THEN
    NEW.public_uid := public.generate_public_uid();
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_sync_profile_public_uid ON public.alumni_profiles;
CREATE TRIGGER trg_sync_profile_public_uid
  BEFORE INSERT OR UPDATE OF student_id_registry_id, public_uid ON public.alumni_profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_public_uid();

UPDATE public.alumni_profiles p
   SET public_uid = r.public_uid
  FROM public.student_id_registry r
 WHERE r.id = p.student_id_registry_id
   AND p.public_uid IS DISTINCT FROM r.public_uid;

DO $do$
DECLARE
  v_id UUID;
BEGIN
  FOR v_id IN SELECT id FROM public.alumni_profiles WHERE public_uid IS NULL LOOP
    UPDATE public.alumni_profiles SET public_uid = public.generate_public_uid() WHERE id = v_id;
  END LOOP;
END;
$do$;

ALTER TABLE public.alumni_profiles ALTER COLUMN public_uid SET NOT NULL;
ALTER TABLE public.alumni_profiles DROP CONSTRAINT IF EXISTS alumni_profiles_public_uid_format;
ALTER TABLE public.alumni_profiles ADD CONSTRAINT alumni_profiles_public_uid_format
  CHECK (public_uid ~ '^[a-z0-9]{4}$');
CREATE UNIQUE INDEX IF NOT EXISTS alumni_profiles_public_uid_key ON public.alumni_profiles (public_uid);

-- Admins read the ID with the rest of the row; nobody else reads the tables.
GRANT SELECT (public_uid) ON public.alumni_profiles TO authenticated;

-- 2. Remove the student-ID copy on profiles --------------------------------------
-- The public view and the members RPC are replaced below without it.

DROP VIEW IF EXISTS public.public_alumni_profiles;
DROP FUNCTION IF EXISTS public.public_alumni_rows();

DROP TRIGGER IF EXISTS trg_sync_profile_student_id ON public.alumni_profiles;
DROP TRIGGER IF EXISTS trg_propagate_registry_student_id ON public.student_id_registry;
DROP FUNCTION IF EXISTS public.sync_profile_student_id();
DROP FUNCTION IF EXISTS public.propagate_registry_student_id();
DROP INDEX IF EXISTS public.alumni_profiles_student_id_key;
ALTER TABLE public.alumni_profiles DROP COLUMN IF EXISTS student_id;

-- 3. Public directory rows --------------------------------------------------------

CREATE FUNCTION public.public_alumni_rows()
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
    p.division, p.district, p.upazila, p.union_name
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

CREATE VIEW public.public_alumni_profiles
WITH (security_invoker = true)
AS SELECT * FROM public.public_alumni_rows();

REVOKE ALL ON public.public_alumni_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_alumni_profiles TO anon, authenticated;

-- 4. Full records for approved members -------------------------------------------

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
    'public_uid', p.public_uid,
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
  INTO v_profiles
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';

  RETURN jsonb_build_object('success', true, 'profiles', v_profiles);
END;
$fn$;

REVOKE ALL ON FUNCTION public.member_directory_profiles(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.member_directory_profiles(TEXT, TEXT) TO anon, authenticated;

-- 5. Link previews -----------------------------------------------------------------
-- Name, short bio and photo of one profile for its Open Graph tags. A roster
-- name without an approved profile returns the name only.

CREATE OR REPLACE FUNCTION public.public_profile_card(p_uid TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT coalesce(
    (SELECT jsonb_build_object(
              'found', true, 'verified', true, 'name', p.full_name,
              'bio', nullif(btrim(coalesce(p.bio, '')), ''),
              'photo_path', p.profile_photo_path)
       FROM public.alumni_profiles p
      WHERE p.public_uid = lower(btrim(p_uid))
        AND p.publication_status = 'published'
        AND p.profile_state = 'active'),
    (SELECT jsonb_build_object('found', true, 'verified', false, 'name', btrim(r.official_name))
       FROM public.student_id_registry r
      WHERE r.public_uid = lower(btrim(p_uid))
        AND r.enabled
        AND r.claim_status <> 'disabled'
        AND nullif(btrim(coalesce(r.official_name, '')), '') IS NOT NULL),
    jsonb_build_object('found', false)
  );
$fn$;

REVOKE ALL ON FUNCTION public.public_profile_card(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_profile_card(TEXT) TO anon, authenticated;

-- Helper and trigger functions are not API endpoints. The column default runs
-- as the inserting role, so admins keep EXECUTE on the generator.
REVOKE EXECUTE ON FUNCTION public.generate_public_uid() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_public_uid() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_profile_public_uid() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
