-- Student sign-in with an email code (OTP) and a password.
--
-- Before: student ID + phone number was the password, and the phone number was
-- sent with every save / member RPC.
--
-- Now:
--   * Existing accounts: student ID -> email code -> set a password. After that,
--     student ID + password. "Forgot password" is the same email-code route.
--   * New accounts: the last sign-up step emails a code; the code plus a chosen
--     password create the account. The profile is live at once, without the
--     verified badge. An admin verifying the ID (approving the submission) sets
--     verification_status = 'admin_verified', which shows the badge and opens the
--     members-only pages.
--   * Every RPC that used the phone number as a credential takes a server-issued
--     session token instead. Only a hash of the token is stored.
--
-- Codes are emailed by the send-otp-email edge function, which is the only
-- caller of issue_auth_otp / invalidate_auth_otp (service role).

-- ---------------------------------------------------------------- tables

CREATE TABLE IF NOT EXISTS public.student_credentials (
  registry_id UUID PRIMARY KEY REFERENCES public.student_id_registry(id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  password_set_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.auth_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose TEXT NOT NULL CHECK (purpose IN ('login', 'signup')),
  student_id TEXT NOT NULL,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_otps_lookup_idx ON public.auth_otps (purpose, student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.student_sessions (
  token_hash TEXT PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS student_sessions_profile_idx ON public.student_sessions (profile_id);

-- Reachable only through the SECURITY DEFINER functions below.
ALTER TABLE public.student_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_credentials, public.auth_otps, public.student_sessions FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- helpers

CREATE OR REPLACE FUNCTION public.auth_normalize_student_id(p_student_id TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
$fn$;

CREATE OR REPLACE FUNCTION public.auth_hash_token(p_token TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$fn$;

/** The profile a live session token belongs to, or NULL. */
CREATE OR REPLACE FUNCTION public.auth_session_profile(p_token TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT s.profile_id
  FROM public.student_sessions s
  JOIN public.student_id_registry r
    ON r.claimed_profile_id = s.profile_id AND r.claim_status = 'claimed'
  WHERE s.token_hash = public.auth_hash_token(p_token)
    AND s.expires_at > now();
$fn$;

/** Opens a session for a profile and returns the raw token (shown once). */
CREATE OR REPLACE FUNCTION public.auth_issue_session(p_profile_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_token TEXT := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
BEGIN
  DELETE FROM public.student_sessions WHERE profile_id = p_profile_id AND expires_at < now();
  -- Keep the 9 newest, so the new one makes 10.
  DELETE FROM public.student_sessions
  WHERE profile_id = p_profile_id
    AND token_hash NOT IN (
      SELECT token_hash FROM public.student_sessions
      WHERE profile_id = p_profile_id ORDER BY created_at DESC LIMIT 9
    );
  INSERT INTO public.student_sessions (token_hash, profile_id, expires_at)
  VALUES (public.auth_hash_token(v_token), p_profile_id, now() + interval '30 days');
  RETURN v_token;
END;
$fn$;

/** The profile payload the browser stores, plus its token and verification state. */
CREATE OR REPLACE FUNCTION public.auth_payload(p_profile_id UUID, p_token TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.profile_payload(p_profile_id) || jsonb_build_object(
    'session_token', p_token,
    'verification_status', (SELECT verification_status FROM public.alumni_profiles WHERE id = p_profile_id)
  );
$fn$;

/**
 * Checks the newest unused code for a student. A wrong guess counts against the
 * code (5 guesses), so this never raises: a raise would roll the count back.
 */
CREATE OR REPLACE FUNCTION public.auth_check_otp(
  p_purpose TEXT, p_student_id TEXT, p_code TEXT, p_email TEXT, p_consume BOOLEAN
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v public.auth_otps%ROWTYPE;
BEGIN
  SELECT * INTO v
  FROM public.auth_otps
  WHERE purpose = p_purpose AND student_id = p_student_id AND used_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;
  IF NOT FOUND OR v.expires_at < now() THEN
    RETURN 'expired';
  END IF;
  IF v.attempts >= 5 THEN
    RETURN 'too_many_attempts';
  END IF;
  IF p_email IS NOT NULL AND v.email <> p_email THEN
    RETURN 'email_changed';
  END IF;
  IF encode(sha256(convert_to(btrim(coalesce(p_code, '')) || v.id::text, 'UTF8')), 'hex') <> v.code_hash THEN
    UPDATE public.auth_otps SET attempts = attempts + 1 WHERE id = v.id;
    RETURN 'wrong_code';
  END IF;
  IF p_consume THEN
    UPDATE public.auth_otps SET used_at = now() WHERE id = v.id;
  END IF;
  RETURN 'ok';
END;
$fn$;

CREATE OR REPLACE FUNCTION public.auth_password_problem(p_password TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT CASE
    WHEN p_password IS NULL OR char_length(p_password) < 8 THEN 'Use at least 8 characters.'
    WHEN octet_length(p_password) > 72 THEN 'Use at most 72 characters.'
    ELSE NULL
  END;
$fn$;

CREATE OR REPLACE FUNCTION public.auth_store_password(p_registry_id UUID, p_password TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  INSERT INTO public.student_credentials (registry_id, password_hash)
  VALUES (p_registry_id, extensions.crypt(p_password, extensions.gen_salt('bf', 10)))
  ON CONFLICT (registry_id) DO UPDATE
  SET password_hash = excluded.password_hash,
      password_set_at = now(),
      failed_attempts = 0,
      locked_until = NULL;
$fn$;

-- ------------------------------------------------- service role: email codes

/**
 * Creates a code and hands it to the edge function that emails it. The code
 * never goes back to the browser. 60 seconds between codes, 5 per hour.
 */
CREATE OR REPLACE FUNCTION public.issue_auth_otp(p_purpose TEXT, p_student_id TEXT, p_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
  v_email TEXT;
  v_name TEXT;
  v_last TIMESTAMPTZ;
  v_recent INTEGER;
  v_id UUID := gen_random_uuid();
  v_code TEXT;
  v_rnd BYTEA;
BEGIN
  IF p_purpose NOT IN ('login', 'signup') OR v_sid IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_sid;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF p_purpose = 'login' THEN
    IF v_reg.claimed_profile_id IS NULL OR v_reg.claim_status <> 'claimed' THEN
      RETURN jsonb_build_object('status', 'not_registered');
    END IF;
    SELECT contact_email, full_name INTO v_email, v_name
    FROM public.alumni_profiles WHERE id = v_reg.claimed_profile_id;
    v_email := public.normalize_email(v_email);
    IF v_email IS NULL THEN
      RETURN jsonb_build_object('status', 'no_email');
    END IF;
  ELSE
    IF v_reg.claimed_profile_id IS NOT NULL THEN
      RETURN jsonb_build_object('status', 'already_used');
    END IF;
    v_email := public.normalize_email(p_email);
    IF v_email IS NULL THEN
      RETURN jsonb_build_object('status', 'invalid_email');
    END IF;
    v_name := v_reg.official_name;
  END IF;

  SELECT max(created_at) INTO v_last
  FROM public.auth_otps WHERE purpose = p_purpose AND student_id = v_sid;
  IF v_last IS NOT NULL AND v_last > now() - interval '60 seconds' THEN
    RETURN jsonb_build_object(
      'status', 'wait',
      'retry_after', greatest(1, ceil(extract(epoch FROM (v_last + interval '60 seconds' - now())))::integer)
    );
  END IF;
  SELECT count(*) INTO v_recent
  FROM public.auth_otps
  WHERE purpose = p_purpose AND student_id = v_sid AND created_at > now() - interval '1 hour';
  IF v_recent >= 5 THEN
    RETURN jsonb_build_object('status', 'too_many');
  END IF;

  DELETE FROM public.auth_otps WHERE created_at < now() - interval '1 day';
  UPDATE public.auth_otps SET used_at = now()
  WHERE purpose = p_purpose AND student_id = v_sid AND used_at IS NULL;

  v_rnd := extensions.gen_random_bytes(4);
  v_code := lpad((
    (get_byte(v_rnd, 0)::bigint * 16777216
     + get_byte(v_rnd, 1)::bigint * 65536
     + get_byte(v_rnd, 2)::bigint * 256
     + get_byte(v_rnd, 3)::bigint) % 1000000
  )::text, 6, '0');

  INSERT INTO public.auth_otps (id, purpose, student_id, email, code_hash, expires_at)
  VALUES (
    v_id, p_purpose, v_sid, v_email,
    encode(sha256(convert_to(v_code || v_id::text, 'UTF8')), 'hex'),
    now() + interval '10 minutes'
  );

  RETURN jsonb_build_object(
    'status', 'ok', 'otp_id', v_id, 'code', v_code, 'email', v_email, 'name', coalesce(v_name, '')
  );
END;
$fn$;

/** The email could not be sent: the code must not stay usable or count toward the limit. */
CREATE OR REPLACE FUNCTION public.invalidate_auth_otp(p_otp_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  DELETE FROM public.auth_otps WHERE id = p_otp_id;
$fn$;

-- ------------------------------------------------------------ sign in (anon)

/** What the login form should ask for next. */
CREATE OR REPLACE FUNCTION public.auth_login_state(p_student_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
BEGIN
  IF v_sid IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;
  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_sid;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;
  IF v_reg.claimed_profile_id IS NULL OR v_reg.claim_status <> 'claimed' THEN
    RETURN jsonb_build_object('status', 'not_registered');
  END IF;
  IF EXISTS (SELECT 1 FROM public.student_credentials WHERE registry_id = v_reg.id) THEN
    RETURN jsonb_build_object('status', 'has_password');
  END IF;
  RETURN jsonb_build_object('status', 'needs_otp');
END;
$fn$;

CREATE OR REPLACE FUNCTION public.auth_login_password(p_student_id TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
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
$fn$;

/** Step "paste the code": checks it without using it up. */
CREATE OR REPLACE FUNCTION public.auth_check_login_otp(p_student_id TEXT, p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_status TEXT;
BEGIN
  IF v_sid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'expired');
  END IF;
  v_status := public.auth_check_otp('login', v_sid, p_code, NULL, false);
  RETURN jsonb_build_object('success', v_status = 'ok', 'status', v_status);
END;
$fn$;

/** Step "set a password": the code is used up, the password replaces any old one. */
CREATE OR REPLACE FUNCTION public.auth_set_password_with_otp(p_student_id TEXT, p_code TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
  v_problem TEXT := public.auth_password_problem(p_password);
  v_status TEXT;
BEGIN
  IF v_sid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'expired');
  END IF;
  IF v_problem IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'weak_password', 'message', v_problem);
  END IF;
  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = v_sid AND claim_status = 'claimed' AND claimed_profile_id IS NOT NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'expired');
  END IF;

  v_status := public.auth_check_otp('login', v_sid, p_code, NULL, true);
  IF v_status <> 'ok' THEN
    RETURN jsonb_build_object('success', false, 'status', v_status);
  END IF;

  PERFORM public.auth_store_password(v_reg.id, p_password);
  -- A new password signs every other device out.
  DELETE FROM public.student_sessions WHERE profile_id = v_reg.claimed_profile_id;
  RETURN public.auth_payload(v_reg.claimed_profile_id, public.auth_issue_session(v_reg.claimed_profile_id))
    || jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.auth_logout(p_token TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  DELETE FROM public.student_sessions WHERE token_hash = public.auth_hash_token(p_token);
$fn$;

/** Re-reads the profile for a stored session; fails when the session is gone. */
CREATE OR REPLACE FUNCTION public.auth_session_refresh(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile_id UUID := public.auth_session_profile(p_token);
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  RETURN public.auth_payload(v_profile_id, p_token) || jsonb_build_object('success', true);
END;
$fn$;

-- ----------------------------------------------------------- sign up (anon)

DROP FUNCTION IF EXISTS public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB);

/**
 * Creates the account once the emailed code and a password check out. The
 * profile is published at once and stays unverified until an admin approves the
 * pending submission (admin_decide_submission), which sets the verified badge.
 */
CREATE OR REPLACE FUNCTION public.register_student_account(
  p_student_id TEXT,
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_code TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_student_id TEXT := public.auth_normalize_student_id(p_student_id);
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := public.normalize_email(p_email);
  v_year INTEGER := p_graduation_year;
  v_reg public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
  v_problem TEXT := public.auth_password_problem(p_password);
  v_status TEXT;
BEGIN
  IF v_student_id IS NULL THEN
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
  IF v_problem IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'weak_password', 'message', v_problem);
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;

  v_status := public.auth_check_otp('signup', v_student_id, p_code, v_email, true);
  IF v_status <> 'ok' THEN
    RETURN jsonb_build_object('success', false, 'status', v_status);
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
    academic_status, career_status, profile_state, publication_status, verification_status,
    source_type, published_at
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''), v_email, v_phone,
    coalesce(v_year, v_batch.graduation_year),
    NULL, NULL, 'active', 'published', 'unverified',
    'student_onboarding', now()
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

  PERFORM public.auth_store_password(v_reg.id, p_password);
  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  -- The admin queue: approving this submission is "verify this student ID".
  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'student_onboarding', v_name, v_phone, 1, now()
  );

  RETURN public.auth_payload(v_profile_id, public.auth_issue_session(v_profile_id))
    || jsonb_build_object('success', true);
END;
$fn$;

-- --------------------------------- signed-in RPCs: token instead of phone

DROP FUNCTION IF EXISTS public.login_student_account(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.member_directory_profiles(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.set_profile_photo(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT);

/** Members only: a live session whose profile an admin has verified. */
CREATE OR REPLACE FUNCTION public.member_directory_profiles(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile_id UUID := public.auth_session_profile(p_token);
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.alumni_profiles me
    WHERE me.id = v_profile_id
      AND me.profile_state = 'active'
      AND me.publication_status = 'published'
      AND me.verification_status = 'admin_verified'
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_member');
  END IF;
  RETURN jsonb_build_object('success', true, 'profiles', public.directory_profile_rows(true));
END;
$fn$;

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_token TEXT,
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
  v_profile_id UUID := public.auth_session_profile(p_token);
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_email TEXT := public.normalize_email(p_email);
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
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
  RETURN public.auth_payload(v_profile_id, p_token) || jsonb_build_object('success', true);
END;
$fn$;

/** Writes a profile's photo path after the caller has been authorized. */
CREATE OR REPLACE FUNCTION public.auth_write_photo_path(p_profile_id UUID, p_path TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_path TEXT := btrim(coalesce(p_path, ''));
BEGIN
  IF left(v_path, 37) IS DISTINCT FROM p_profile_id::text || '/'
     OR v_path !~ '^[0-9a-f-]{36}/[0-9a-z-]{8,64}\.jpg$' THEN
    RAISE EXCEPTION 'Photo path is not valid';
  END IF;
  UPDATE public.alumni_profiles
  SET profile_photo_path = v_path, updated_at = now()
  WHERE id = p_profile_id;
END;
$fn$;

/** Writes a profile's LinkedIn / Facebook links after the caller has been authorized. */
CREATE OR REPLACE FUNCTION public.auth_write_social_links(p_profile_id UUID, p_linkedin TEXT, p_facebook TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_linkedin TEXT := nullif(btrim(coalesce(p_linkedin, '')), '');
  v_facebook TEXT := nullif(btrim(coalesce(p_facebook, '')), '');
BEGIN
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
END;
$fn$;

CREATE OR REPLACE FUNCTION public.set_profile_photo(p_profile_id UUID, p_token TEXT, p_path TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF p_profile_id IS NULL OR public.auth_session_profile(p_token) IS DISTINCT FROM p_profile_id THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  PERFORM public.auth_write_photo_path(p_profile_id, p_path);
  RETURN public.auth_payload(p_profile_id, p_token) || jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.replace_submitted_social_links(
  p_profile_id UUID, p_token TEXT, p_linkedin TEXT, p_facebook TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF p_profile_id IS NULL OR public.auth_session_profile(p_token) IS DISTINCT FROM p_profile_id THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  PERFORM public.auth_write_social_links(p_profile_id, p_linkedin, p_facebook);
  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- ------------------------------------------------------ admin verification

/** Approving a submission also verifies the student ID: the badge and members-only access. */
CREATE OR REPLACE FUNCTION public.admin_decide_submission(p_submission_id UUID, p_action TEXT, p_note TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_note TEXT := nullif(btrim(coalesce(p_note, '')), '');
  v_status TEXT;
BEGIN
  IF NOT public.has_admin_access(ARRAY['submissions']::TEXT[]) THEN
    RAISE EXCEPTION 'Only an Admin can review a submission';
  END IF;
  IF p_action NOT IN ('approved', 'rejected', 'returned_for_changes') THEN
    RAISE EXCEPTION 'Unsupported review action';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be reviewed';
  END IF;

  v_status := CASE p_action
    WHEN 'approved' THEN 'approved'
    WHEN 'rejected' THEN 'rejected'
    ELSE 'in_review'
  END;

  UPDATE public.submissions
  SET status = v_status,
      review_note = coalesce(v_note, 'Reviewed by admin'),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_submission_id;

  IF p_action = 'approved' AND v_sub.profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET publication_status = 'published',
        verification_status = 'admin_verified',
        published_by = auth.uid(),
        published_at = coalesce(published_at, now()),
        updated_at = now()
    WHERE id = v_sub.profile_id;
  ELSIF p_action = 'rejected' AND v_sub.profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET publication_status = 'rejected',
        updated_at = now()
    WHERE id = v_sub.profile_id;
  END IF;

  PERFORM public.write_audit_log(
    'SUBMISSION_REVIEWED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', v_status, 'note', coalesce(v_note, 'Reviewed by admin'))
  );

  RETURN jsonb_build_object('success', true, 'status', v_status);
END;
$fn$;

-- Everyone published before this change was approved by an admin: they keep the
-- badge and members-only access.
UPDATE public.alumni_profiles
SET verification_status = 'admin_verified'
WHERE publication_status = 'published' AND verification_status <> 'admin_verified';

-- ---------------------------------------------------------------- grants

REVOKE ALL ON FUNCTION public.auth_normalize_student_id(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_hash_token(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_session_profile(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_issue_session(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_payload(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_check_otp(TEXT, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_password_problem(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_store_password(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_write_photo_path(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auth_write_social_links(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.issue_auth_otp(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.invalidate_auth_otp(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_auth_otp(TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.invalidate_auth_otp(UUID) TO service_role;

REVOKE ALL ON FUNCTION public.auth_login_state(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_login_password(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_check_login_otp(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_set_password_with_otp(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_logout(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_session_refresh(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.member_directory_profiles(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_student_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_profile_photo(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.auth_login_state(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_login_password(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_check_login_otp(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_set_password_with_otp(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_logout(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_session_refresh(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_directory_profiles(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_student_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_profile_photo(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT, TEXT) TO anon, authenticated;

-- /join and /claim both create the account through register_student_account now
-- (emailed code + password). submit_alumni_profile claimed a roll with only a phone
-- number, so it is closed to the public.
REVOKE ALL ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
