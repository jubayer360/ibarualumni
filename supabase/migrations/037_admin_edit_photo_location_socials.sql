-- ==============================================================================
-- Migration 037: Admins edit a profile's photo, location and social links
-- admin_save_profile only covered name, contact, batch, headline, bio, roles
-- and achievements, so photo, home location and LinkedIn/Facebook could only
-- be changed by the member. This adds them for admins.
--
-- New admin_save_profile parameters default to NULL, which leaves the column
-- unchanged, so callers that send the original 10 arguments keep working.
-- An empty string clears the value.
--
-- admin_set_profile_photo points a profile at a photo the admin uploaded to
-- the profile-photos bucket (same path rule as set_profile_photo), or clears
-- the photo when the path is empty.
-- Safe to re-run.
-- ==============================================================================

DROP FUNCTION IF EXISTS public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB);

CREATE OR REPLACE FUNCTION public.admin_save_profile(
  p_profile_id UUID,
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_division TEXT DEFAULT NULL,
  p_district TEXT DEFAULT NULL,
  p_upazila TEXT DEFAULT NULL,
  p_linkedin TEXT DEFAULT NULL,
  p_facebook TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
  v_linkedin TEXT := nullif(btrim(coalesce(p_linkedin, '')), '');
  v_facebook TEXT := nullif(btrim(coalesce(p_facebook, '')), '');
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can edit a profile';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.alumni_profiles WHERE id = p_profile_id) THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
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

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      phone_local = v_phone,
      division = CASE WHEN p_division IS NULL THEN division ELSE nullif(btrim(p_division), '') END,
      district = CASE WHEN p_district IS NULL THEN district ELSE nullif(btrim(p_district), '') END,
      upazila = CASE WHEN p_upazila IS NULL THEN upazila ELSE nullif(btrim(p_upazila), '') END,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id,
      normalized_phone = v_phone,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE claimed_profile_id = p_profile_id;

  PERFORM public.replace_submitted_roles(p_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(p_profile_id, p_achievements);

  IF p_linkedin IS NOT NULL THEN
    DELETE FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'linkedin';
    IF v_linkedin IS NOT NULL THEN
      INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
      VALUES (p_profile_id, 'linkedin', v_linkedin, 'LinkedIn', 0);
    END IF;
  END IF;
  IF p_facebook IS NOT NULL THEN
    DELETE FROM public.profile_social_links WHERE profile_id = p_profile_id AND platform = 'facebook';
    IF v_facebook IS NOT NULL THEN
      INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
      VALUES (p_profile_id, 'facebook', v_facebook, 'Facebook', 1);
    END IF;
  END IF;

  PERFORM public.write_audit_log(
    'PROFILE_EDITED_BY_ADMIN', 'alumni_profiles', p_profile_id, p_profile_id, NULL,
    NULL, jsonb_build_object('full_name', v_name)
  );

  RETURN public.profile_payload(p_profile_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_profile_photo(p_profile_id UUID, p_path TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_path TEXT := btrim(coalesce(p_path, ''));
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can change a profile photo';
  END IF;
  IF v_path <> '' AND (
    left(v_path, 37) IS DISTINCT FROM p_profile_id::text || '/'
    OR v_path !~ '^[0-9a-f-]{36}/[0-9a-z-]{8,64}\.jpg$'
  ) THEN
    RAISE EXCEPTION 'Photo path is not valid';
  END IF;

  UPDATE public.alumni_profiles
  SET profile_photo_path = nullif(v_path, ''),
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;

  PERFORM public.write_audit_log(
    CASE WHEN v_path = '' THEN 'PROFILE_PHOTO_REMOVED_BY_ADMIN' ELSE 'PROFILE_PHOTO_SET_BY_ADMIN' END,
    'alumni_profiles', p_profile_id, p_profile_id, NULL,
    NULL, jsonb_build_object('profile_photo_path', nullif(v_path, ''))
  );

  RETURN public.profile_payload(p_profile_id);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_profile_photo(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_profile_photo(UUID, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
