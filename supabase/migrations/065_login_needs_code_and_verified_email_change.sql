-- 065: close two account-takeover paths.
-- 1. An account with no password no longer logs in with its mobile number. It gets
--    a code at the email on the account and sets a password (the site already does
--    this when auth_login_password answers password_not_set).
-- 2. A member can no longer change the account email from the profile form. A new
--    address must be confirmed with a code sent to it (purpose 'email_change').

ALTER TABLE public.auth_otps DROP CONSTRAINT IF EXISTS auth_otps_purpose_check;
ALTER TABLE public.auth_otps ADD CONSTRAINT auth_otps_purpose_check
  CHECK (purpose = ANY (ARRAY['login'::text, 'signup'::text, 'email_change'::text]));

CREATE OR REPLACE FUNCTION public.auth_login_password(p_student_id text, p_password text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
  v_cred public.student_credentials%ROWTYPE;
BEGIN
  IF v_sid IS NULL OR coalesce(p_password, '') = '' THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid');
  END IF;
  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = v_sid AND claim_status = 'claimed' AND claimed_profile_id IS NOT NULL;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid');
  END IF;
  SELECT * INTO v_cred FROM public.student_credentials WHERE registry_id = v_reg.id FOR UPDATE;

  IF NOT FOUND THEN
    -- No password yet: the member logs in with a code sent to the account email.
    RETURN jsonb_build_object('success', false, 'status', 'password_not_set');
  END IF;

  IF v_cred.locked_until IS NOT NULL AND v_cred.locked_until > now() THEN
    RETURN jsonb_build_object(
      'success', false, 'status', 'locked',
      'retry_minutes', greatest(1, ceil(extract(epoch FROM (v_cred.locked_until - now())) / 60)::integer)
    );
  END IF;

  IF v_cred.password_hash = extensions.crypt(p_password, v_cred.password_hash) THEN
    UPDATE public.student_credentials SET failed_attempts = 0, locked_until = NULL WHERE registry_id = v_reg.id;
    RETURN public.auth_payload(v_reg.claimed_profile_id, public.auth_issue_session(v_reg.claimed_profile_id))
      || jsonb_build_object('success', true);
  END IF;

  IF v_cred.failed_attempts + 1 >= 5 THEN
    UPDATE public.student_credentials
    SET failed_attempts = 0, locked_until = now() + interval '15 minutes'
    WHERE registry_id = v_reg.id;
    RETURN jsonb_build_object('success', false, 'status', 'locked', 'retry_minutes', 15);
  END IF;
  UPDATE public.student_credentials SET failed_attempts = failed_attempts + 1 WHERE registry_id = v_reg.id;
  RETURN jsonb_build_object('success', false, 'status', 'invalid');
END;
$function$;

-- The profile form keeps the email on file. It sets one only when the account has none.
CREATE OR REPLACE FUNCTION public.save_student_profile(p_token text, p_full_name text, p_batch_id uuid, p_graduation_year integer, p_email text, p_headline text, p_bio text, p_employment jsonb, p_achievements jsonb, p_district text DEFAULT NULL::text, p_division text DEFAULT NULL::text, p_upazila text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_profile_id UUID := public.auth_session_profile(p_token);
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_email TEXT := public.normalize_email(p_email);
  v_current_email TEXT;
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  SELECT public.normalize_email(contact_email) INTO v_current_email
  FROM public.alumni_profiles WHERE id = v_profile_id;
  IF v_current_email IS NOT NULL THEN
    IF v_email IS NOT NULL AND v_email <> v_current_email THEN
      RAISE EXCEPTION 'To change your email, use Change email. We send a code to the new address.';
    END IF;
    v_email := v_current_email;
  ELSIF v_email IS NULL THEN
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
  RETURN public.auth_payload(v_profile_id, p_token) || jsonb_build_object('success', true);
END;
$function$;

-- Creates a code for a new email address. Only the send-otp-email function (service role) calls it.
CREATE OR REPLACE FUNCTION public.issue_email_change_otp(p_token text, p_new_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_profile_id UUID := public.auth_session_profile(p_token);
  v_reg public.student_id_registry%ROWTYPE;
  v_email TEXT := public.normalize_email(p_new_email);
  v_current TEXT;
  v_name TEXT;
  v_last TIMESTAMPTZ;
  v_recent INTEGER;
  v_id UUID := gen_random_uuid();
  v_code TEXT;
  v_rnd BYTEA;
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid_session');
  END IF;
  IF v_email IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid_email');
  END IF;
  SELECT * INTO v_reg FROM public.student_id_registry
  WHERE claimed_profile_id = v_profile_id AND claim_status = 'claimed';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'invalid_session');
  END IF;
  SELECT public.normalize_email(contact_email), full_name INTO v_current, v_name
  FROM public.alumni_profiles WHERE id = v_profile_id;
  IF v_current = v_email THEN
    RETURN jsonb_build_object('status', 'same_email');
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.alumni_profiles
    WHERE id <> v_profile_id AND public.normalize_email(contact_email) = v_email
  ) THEN
    RETURN jsonb_build_object('status', 'email_in_use');
  END IF;

  SELECT max(created_at) INTO v_last
  FROM public.auth_otps WHERE purpose = 'email_change' AND student_id = v_reg.student_id;
  IF v_last IS NOT NULL AND v_last > now() - interval '60 seconds' THEN
    RETURN jsonb_build_object(
      'status', 'wait',
      'retry_after', greatest(1, ceil(extract(epoch FROM (v_last + interval '60 seconds' - now())))::integer)
    );
  END IF;
  SELECT count(*) INTO v_recent
  FROM public.auth_otps
  WHERE purpose = 'email_change' AND student_id = v_reg.student_id AND created_at > now() - interval '1 hour';
  IF v_recent >= 5 THEN
    RETURN jsonb_build_object('status', 'too_many');
  END IF;

  UPDATE public.auth_otps SET used_at = now()
  WHERE purpose = 'email_change' AND student_id = v_reg.student_id AND used_at IS NULL;

  v_rnd := extensions.gen_random_bytes(4);
  v_code := lpad((
    (get_byte(v_rnd, 0)::bigint * 16777216
     + get_byte(v_rnd, 1)::bigint * 65536
     + get_byte(v_rnd, 2)::bigint * 256
     + get_byte(v_rnd, 3)::bigint) % 1000000
  )::text, 6, '0');

  INSERT INTO public.auth_otps (id, purpose, student_id, email, code_hash, expires_at)
  VALUES (
    v_id, 'email_change', v_reg.student_id, v_email,
    encode(sha256(convert_to(v_code || v_id::text, 'UTF8')), 'hex'),
    now() + interval '10 minutes'
  );

  RETURN jsonb_build_object(
    'status', 'ok', 'otp_id', v_id, 'code', v_code, 'email', v_email, 'name', coalesce(v_name, '')
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.issue_email_change_otp(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_email_change_otp(text, text) TO service_role;

-- Uses the code to put the new address on the account.
CREATE OR REPLACE FUNCTION public.confirm_email_change(p_token text, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_profile_id UUID := public.auth_session_profile(p_token);
  v_sid TEXT;
  v_otp public.auth_otps%ROWTYPE;
  v_status TEXT;
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  SELECT student_id INTO v_sid FROM public.student_id_registry
  WHERE claimed_profile_id = v_profile_id AND claim_status = 'claimed';
  IF v_sid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  SELECT * INTO v_otp FROM public.auth_otps
  WHERE purpose = 'email_change' AND student_id = v_sid AND used_at IS NULL
  ORDER BY created_at DESC LIMIT 1;
  v_status := public.auth_check_otp('email_change', v_sid, p_code, v_otp.email, true);
  IF v_status <> 'ok' THEN
    RETURN jsonb_build_object('success', false, 'status', v_status);
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.alumni_profiles
    WHERE id <> v_profile_id AND public.normalize_email(contact_email) = v_otp.email
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'email_in_use');
  END IF;
  UPDATE public.alumni_profiles SET contact_email = v_otp.email, updated_at = now()
  WHERE id = v_profile_id;
  -- Pending login codes went to the old address: retire them.
  UPDATE public.auth_otps SET used_at = now()
  WHERE purpose = 'login' AND student_id = v_sid AND used_at IS NULL;
  RETURN public.auth_payload(v_profile_id, p_token) || jsonb_build_object('success', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.confirm_email_change(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_email_change(text, text) TO anon, authenticated;

-- Phone-login lockouts no longer apply.
DELETE FROM public.student_phone_login_attempts;
