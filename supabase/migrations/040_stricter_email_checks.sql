-- ==============================================================================
-- Migration 040: Stricter email checks
-- 1. normalize_email() also applies Gmail's username rule: only letters,
--    numbers and dots, 6-30 characters before any +tag. Gmail rejects other
--    addresses, so an approval email to them can never arrive.
-- 2. admin_save_profile() now runs the address through normalize_email()
--    instead of storing whatever the admin typed. An empty field still clears
--    the email. The body is otherwise unchanged from the live definition.
-- Every stored contact_email passed both rules when this was written.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.normalize_email(p_email text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_email TEXT := lower(btrim(coalesce(p_email, '')));
  v_local TEXT;
  v_domain TEXT;
  v_user TEXT;
BEGIN
  IF v_email = '' OR char_length(v_email) > 254 THEN
    RETURN NULL;
  END IF;
  IF v_email !~ '^[a-z0-9._%+''-]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' THEN
    RETURN NULL;
  END IF;
  v_local := split_part(v_email, '@', 1);
  v_domain := split_part(v_email, '@', 2);
  IF char_length(v_local) > 64 OR v_local LIKE '.%' OR v_local LIKE '%.' OR v_email LIKE '%..%' THEN
    RETURN NULL;
  END IF;
  IF v_domain IN ('gmail.com', 'googlemail.com') THEN
    v_user := split_part(v_local, '+', 1);
    IF v_user !~ '^[a-z0-9.]{6,30}$' THEN
      RETURN NULL;
    END IF;
  END IF;
  RETURN v_email;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_save_profile(p_profile_id uuid, p_full_name text, p_phone text, p_batch_id uuid, p_graduation_year integer, p_email text, p_headline text, p_bio text, p_employment jsonb, p_achievements jsonb, p_division text DEFAULT NULL::text, p_district text DEFAULT NULL::text, p_upazila text DEFAULT NULL::text, p_linkedin text DEFAULT NULL::text, p_facebook text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
  v_linkedin TEXT := nullif(btrim(coalesce(p_linkedin, '')), '');
  v_facebook TEXT := nullif(btrim(coalesce(p_facebook, '')), '');
  v_email TEXT := nullif(btrim(coalesce(p_email, '')), '');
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
  IF v_email IS NOT NULL THEN
    v_email := public.normalize_email(v_email);
    IF v_email IS NULL THEN
      RAISE EXCEPTION 'Enter a valid email address';
    END IF;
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
      contact_email = v_email,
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
$function$;
