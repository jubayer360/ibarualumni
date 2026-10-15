-- ==============================================================================
-- Migration 030: Launch hardening
-- 1. Social links: replace_submitted_social_links now needs the owner's phone,
--    and only http(s) URLs are stored. Before, anyone could rewrite any
--    profile's links by profile id.
-- 2. Profile photos: uploads go to <profile_id>/<random>.jpg and existing
--    objects can no longer be overwritten by anon. set_profile_photo (which
--    checks the phone) is the only way to attach a photo to a profile.
-- 3. Login and save need student ID + phone. The phone-only login path
--    (login_alumni_account) is dropped; every signup now requires a student ID.
-- 4. Trigger functions and the Super Admin roster editor are no longer
--    callable by anon through /rest/v1/rpc.
-- 5. RLS policies call auth.uid() once per query instead of once per row.
-- 6. Covering indexes for the foreign keys used by directory reads and joins.
-- ==============================================================================

-- 1. Social links --------------------------------------------------------------

DROP FUNCTION IF EXISTS public.replace_submitted_social_links(UUID, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.replace_submitted_social_links(
  p_profile_id UUID,
  p_phone TEXT,
  p_linkedin TEXT,
  p_facebook TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT := public.normalize_phone_number(p_phone);
  v_linkedin TEXT := nullif(btrim(coalesce(p_linkedin, '')), '');
  v_facebook TEXT := nullif(btrim(coalesce(p_facebook, '')), '');
BEGIN
  IF v_phone IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.alumni_profiles WHERE id = p_profile_id AND phone_local = v_phone
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  IF v_linkedin IS NOT NULL AND v_linkedin !~* '^https?://' THEN
    v_linkedin := 'https://' || v_linkedin;
  END IF;
  IF v_facebook IS NOT NULL AND v_facebook !~* '^https?://' THEN
    v_facebook := 'https://' || v_facebook;
  END IF;
  IF (v_linkedin IS NOT NULL AND (v_linkedin ~ '\s' OR char_length(v_linkedin) > 500))
     OR (v_facebook IS NOT NULL AND (v_facebook ~ '\s' OR char_length(v_facebook) > 500)) THEN
    RAISE EXCEPTION 'Enter a valid profile link';
  END IF;

  DELETE FROM public.profile_social_links
  WHERE profile_id = p_profile_id AND platform IN ('linkedin', 'facebook');

  IF v_linkedin IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'linkedin', v_linkedin, 'LinkedIn', 0);
  END IF;
  IF v_facebook IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'facebook', v_facebook, 'Facebook', 1);
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$fn$;

REVOKE ALL ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT) TO anon, authenticated;

-- Blocks javascript: and other non-web URLs from every write path.
ALTER TABLE public.profile_social_links DROP CONSTRAINT IF EXISTS profile_social_links_url_http;
ALTER TABLE public.profile_social_links
  ADD CONSTRAINT profile_social_links_url_http CHECK (url ~* '^https?://[^\s]+$');

-- 2. Profile photos ------------------------------------------------------------

DROP POLICY IF EXISTS "Directory members replace profile photos" ON storage.objects;
DROP POLICY IF EXISTS "Directory members upload profile photos" ON storage.objects;
CREATE POLICY "Directory members upload profile photos"
  ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'profile-photos'
    AND name ~ '^[0-9a-f-]{36}/[0-9a-z-]{8,64}\.jpg$'
  );

UPDATE storage.buckets SET allowed_mime_types = ARRAY['image/jpeg'] WHERE id = 'profile-photos';

CREATE OR REPLACE FUNCTION public.set_profile_photo(p_profile_id UUID, p_phone TEXT, p_path TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT := public.normalize_phone_number(p_phone);
  v_path TEXT := btrim(coalesce(p_path, ''));
BEGIN
  IF v_phone IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF p_profile_id IS NULL
     OR left(v_path, 37) IS DISTINCT FROM p_profile_id::text || '/'
     OR v_path !~ '^[0-9a-f-]{36}/[0-9a-z-]{8,64}\.jpg$' THEN
    RAISE EXCEPTION 'Photo path is not valid';
  END IF;
  UPDATE public.alumni_profiles
  SET profile_photo_path = v_path,
      updated_at = now()
  WHERE id = p_profile_id
    AND phone_local = v_phone;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  RETURN public.profile_payload(p_profile_id);
END;
$fn$;

-- 3. Student ID + phone for login and save -------------------------------------

DROP FUNCTION IF EXISTS public.login_alumni_account(TEXT);

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_student_id TEXT,
  p_phone TEXT,
  p_full_name TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_district TEXT DEFAULT NULL,
  p_division TEXT DEFAULT NULL,
  p_upazila TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;

  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '')
    AND normalized_phone = v_phone
    AND claimed_profile_id IS NOT NULL;

  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      division = coalesce(nullif(btrim(coalesce(p_division, '')), ''), division),
      district = coalesce(nullif(btrim(coalesce(p_district, '')), ''), district),
      upazila = coalesce(nullif(btrim(coalesce(p_upazila, '')), ''), upazila),
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

-- 4. Functions that should not be reachable through /rest/v1/rpc --------------

REVOKE EXECUTE ON FUNCTION public.link_existing_employment_to_company() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.link_existing_employment_to_job_role() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_employment_company_link() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_registry_student(UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_registry_student(UUID, TEXT, UUID, TEXT) TO authenticated;

-- 5. RLS: evaluate auth.uid() once per statement ------------------------------

ALTER POLICY "Users read their own role" ON public.user_roles
  USING ((user_id = (SELECT auth.uid())) OR public.is_super_admin());

ALTER POLICY "Authors and admins read submissions" ON public.submissions
  USING ((submitted_by = (SELECT auth.uid())) OR public.is_admin_or_super());

ALTER POLICY "Authors and admins read submission versions" ON public.submission_versions
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.submissions s
      WHERE s.id = submission_versions.submission_id
        AND s.submitted_by = (SELECT auth.uid())
    )
  );

ALTER POLICY "Users read their profile link" ON public.profile_accounts
  USING ((auth_user_id = (SELECT auth.uid())) OR public.is_super_admin());

ALTER POLICY "Authors and admins read suggestions" ON public.reference_data_suggestions
  USING ((submitted_by = (SELECT auth.uid())) OR public.is_admin_or_super());

-- 6. Foreign-key indexes on read and join paths --------------------------------

CREATE INDEX IF NOT EXISTS achievements_profile_id_idx ON public.achievements (profile_id);
CREATE INDEX IF NOT EXISTS alumni_activities_profile_id_idx ON public.alumni_activities (profile_id);
CREATE INDEX IF NOT EXISTS alumni_activities_activity_id_idx ON public.alumni_activities (activity_id);
CREATE INDEX IF NOT EXISTS alumni_profiles_batch_id_idx ON public.alumni_profiles (batch_id);
CREATE INDEX IF NOT EXISTS alumni_profiles_program_id_idx ON public.alumni_profiles (program_id);
CREATE INDEX IF NOT EXISTS alumni_profiles_phone_local_idx ON public.alumni_profiles (phone_local);
CREATE INDEX IF NOT EXISTS approval_events_submission_id_idx ON public.approval_events (submission_id);
CREATE INDEX IF NOT EXISTS companies_industry_id_idx ON public.companies (industry_id);
CREATE INDEX IF NOT EXISTS education_history_profile_id_idx ON public.education_history (profile_id);
CREATE INDEX IF NOT EXISTS employment_records_profile_id_idx ON public.employment_records (profile_id);
CREATE INDEX IF NOT EXISTS employment_records_company_id_idx ON public.employment_records (company_id);
CREATE INDEX IF NOT EXISTS employment_records_job_role_id_idx ON public.employment_records (job_role_id);
CREATE INDEX IF NOT EXISTS employment_records_employment_type_id_idx ON public.employment_records (employment_type_id);
CREATE INDEX IF NOT EXISTS profile_account_events_profile_id_idx ON public.profile_account_events (profile_id);
CREATE INDEX IF NOT EXISTS student_id_claim_events_registry_id_idx ON public.student_id_claim_events (student_id_registry_id);
CREATE INDEX IF NOT EXISTS student_id_registry_batch_id_idx ON public.student_id_registry (batch_id);
CREATE INDEX IF NOT EXISTS student_id_registry_program_id_idx ON public.student_id_registry (program_id);
CREATE INDEX IF NOT EXISTS student_id_registry_import_id_idx ON public.student_id_registry (import_id);
CREATE INDEX IF NOT EXISTS student_id_registry_claimed_profile_id_idx ON public.student_id_registry (claimed_profile_id);
CREATE INDEX IF NOT EXISTS submissions_profile_id_idx ON public.submissions (profile_id);
CREATE INDEX IF NOT EXISTS student_id_imports_batch_id_idx ON public.student_id_imports (batch_id);

-- 7. profile_payload returns the member's own social links ---------------------
-- RLS hides links on unpublished profiles, so the browser cannot read them back
-- after login while a signup is pending review.

CREATE OR REPLACE FUNCTION public.profile_payload(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student TEXT;
  v_roles JSONB;
  v_achievements JSONB;
BEGIN
  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_profile.batch_id;
  SELECT student_id INTO v_student
  FROM public.student_id_registry
  WHERE id = v_profile.student_id_registry_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization_name', r.custom_company_name,
    'job_title', r.custom_job_title,
    'employment_type', replace(coalesce(t.slug, 'part-time'), '-', '_'),
    'start_year', to_char(r.start_date, 'YYYY'),
    'end_year', to_char(r.end_date, 'YYYY'),
    'is_current', r.is_current
  ) ORDER BY r.sort_order), '[]'::jsonb)
  INTO v_roles
  FROM public.employment_records r
  LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
  WHERE r.profile_id = p_profile_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'kind', a.kind,
    'company_name', a.company_name,
    'title', a.title,
    'year', a.year,
    'experience', CASE WHEN a.kind = 'campus_ambassador' THEN a.description ELSE NULL END,
    'event_name', a.event_name,
    'position', a.position,
    'organizer', a.organizer,
    'details', CASE WHEN a.kind = 'competition' THEN a.description ELSE NULL END
  ) ORDER BY a.created_at), '[]'::jsonb)
  INTO v_achievements
  FROM public.achievements a
  WHERE a.profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile.id,
    'slug', v_profile.public_slug,
    'student_id', v_student,
    'full_name', v_profile.full_name,
    'phone', v_profile.phone_local,
    'email', v_profile.contact_email,
    'headline', v_profile.headline,
    'bio', v_profile.bio,
    'district', v_profile.district,
    'division', v_profile.division,
    'upazila', v_profile.upazila,
    'profile_photo_path', v_profile.profile_photo_path,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'linkedin_url', (SELECT url FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'linkedin' LIMIT 1),
    'facebook_url', (SELECT url FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'facebook' LIMIT 1),
    'employment', v_roles,
    'achievements', v_achievements
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.profile_payload(UUID) FROM PUBLIC, anon, authenticated;
NOTIFY pgrst, 'reload schema';
