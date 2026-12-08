-- 052: Members who joined before passwords existed (no row in student_credentials)
-- can log in with the mobile number they joined with, typed in the password box.
-- Wrong tries lock the phone login for 15 minutes after 5 misses, like passwords.
-- Once a member sets a password, only the password works.

CREATE TABLE IF NOT EXISTS public.student_phone_login_attempts (
  registry_id UUID PRIMARY KEY REFERENCES public.student_id_registry(id) ON DELETE CASCADE,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ
);
ALTER TABLE public.student_phone_login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_phone_login_attempts FROM PUBLIC, anon, authenticated;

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
  v_try public.student_phone_login_attempts%ROWTYPE;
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
    -- No password yet: the mobile number on the account works as the password.
    IF v_reg.normalized_phone IS NULL THEN
      RETURN jsonb_build_object('success', false, 'status', 'password_not_set');
    END IF;
    INSERT INTO public.student_phone_login_attempts (registry_id) VALUES (v_reg.id)
      ON CONFLICT (registry_id) DO NOTHING;
    SELECT * INTO v_try FROM public.student_phone_login_attempts WHERE registry_id = v_reg.id FOR UPDATE;
    IF v_try.locked_until IS NOT NULL AND v_try.locked_until > now() THEN
      RETURN jsonb_build_object(
        'success', false, 'status', 'locked',
        'retry_minutes', greatest(1, ceil(extract(epoch FROM (v_try.locked_until - now())) / 60)::integer)
      );
    END IF;
    IF public.normalize_phone_number(p_password) = v_reg.normalized_phone THEN
      UPDATE public.student_phone_login_attempts SET failed_attempts = 0, locked_until = NULL WHERE registry_id = v_reg.id;
      RETURN public.auth_payload(v_reg.claimed_profile_id, public.auth_issue_session(v_reg.claimed_profile_id))
        || jsonb_build_object('success', true, 'used_phone', true);
    END IF;
    IF v_try.failed_attempts + 1 >= 5 THEN
      UPDATE public.student_phone_login_attempts
      SET failed_attempts = 0, locked_until = now() + interval '15 minutes'
      WHERE registry_id = v_reg.id;
      RETURN jsonb_build_object('success', false, 'status', 'locked', 'retry_minutes', 15);
    END IF;
    UPDATE public.student_phone_login_attempts SET failed_attempts = failed_attempts + 1 WHERE registry_id = v_reg.id;
    RETURN jsonb_build_object('success', false, 'status', 'invalid');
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
