-- ==============================================================================
-- Migration 032: Require a valid email on signup and profile save
-- The approval email goes to alumni_profiles.contact_email, so every signup
-- path and the profile editor now reject a missing or malformed address.
-- normalize_email() mirrors validateEmail() in src/lib/email-utils.ts.
-- Bodies are unchanged from the live definitions except for the email check.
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
BEGIN
  IF v_email = '' OR char_length(v_email) > 254 THEN
    RETURN NULL;
  END IF;
  IF v_email !~ '^[a-z0-9._%+''-]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' THEN
    RETURN NULL;
  END IF;
  v_local := split_part(v_email, '@', 1);
  IF char_length(v_local) > 64 OR v_local LIKE '.%' OR v_local LIKE '%.' OR v_email LIKE '%..%' THEN
    RETURN NULL;
  END IF;
  RETURN v_email;
END;
$function$;

CREATE OR REPLACE FUNCTION public.register_student_account(p_student_id text, p_full_name text, p_phone text, p_batch_id uuid, p_graduation_year integer, p_email text, p_headline text, p_bio text, p_employment jsonb, p_achievements jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_student_id TEXT := btrim(coalesce(p_student_id, ''));
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := public.normalize_email(p_email);
  v_year INTEGER := p_graduation_year;
  v_reg public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
BEGIN
  IF v_student_id !~ '^[0-9]+$' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Enter a valid email address';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = v_reg.batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This roll is not attached to an active batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'student';
  END IF;
  v_slug := v_slug || '-' || substr(v_reg.id::text, 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''), v_email, v_phone,
    coalesce(v_year, v_batch.graduation_year),
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'student_onboarding'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET official_name = coalesce(official_name, v_name),
      seed_phone = coalesce(seed_phone, v_phone),
      normalized_phone = v_phone,
      claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_reg.id AND claimed_profile_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'student_onboarding', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.save_student_profile(p_student_id text, p_phone text, p_full_name text, p_batch_id uuid, p_graduation_year integer, p_email text, p_headline text, p_bio text, p_employment jsonb, p_achievements jsonb, p_district text DEFAULT NULL::text, p_division text DEFAULT NULL::text, p_upazila text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_email TEXT := public.normalize_email(p_email);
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
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Enter a valid email address';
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
      contact_email = v_email,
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
$function$;

CREATE OR REPLACE FUNCTION public.submit_alumni_profile(p_full_name text, p_phone text, p_batch_id uuid, p_graduation_year integer, p_email text, p_headline text, p_bio text, p_employment jsonb, p_achievements jsonb, p_student_id text DEFAULT NULL::text, p_district text DEFAULT NULL::text, p_division text DEFAULT NULL::text, p_upazila text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := public.normalize_email(p_email);
  v_year INTEGER := p_graduation_year;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
  v_student_id TEXT := nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
  v_reg public.student_id_registry%ROWTYPE;
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Enter a valid email address';
  END IF;
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Student ID is required to sign up';
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RAISE EXCEPTION 'This student ID is not on the roster';
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = coalesce(p_batch_id, v_reg.batch_id) AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN v_slug := 'alumnus'; END IF;
  v_slug := v_slug || '-' || substr(md5(v_phone || clock_timestamp()::text), 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year, division, district, upazila,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''),
    v_email, v_phone, v_year,
    nullif(btrim(coalesce(p_division, '')), ''),
    nullif(btrim(coalesce(p_district, '')), ''),
    nullif(btrim(coalesce(p_upazila, '')), ''),
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'alumni_self_submission'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = coalesce(claimed_at, now()),
      normalized_phone = coalesce(normalized_phone, v_phone),
      seed_phone = coalesce(seed_phone, v_phone),
      batch_id = v_batch.id,
      updated_at = now()
  WHERE id = v_reg.id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'alumni_self_submission', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$function$;
