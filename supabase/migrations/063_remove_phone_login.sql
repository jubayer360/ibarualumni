-- 063: The mobile number no longer works as a password.
-- Phone numbers are visible to other members and are not secret, so anyone who
-- knew a member's number could log in as them. Members without a password now
-- get an emailed 6-digit code (the login screen sends it automatically) and set
-- a password after it. Every one of these accounts has a contact email.
-- Sessions of accounts that have no password are ended, because some of them
-- may have been opened with a phone number by someone else. Re-runnable.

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
    -- No password yet: log in with an emailed code, then set a password.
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

REVOKE ALL ON FUNCTION public.auth_login_password(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_login_password(TEXT, TEXT) TO anon, authenticated;

-- Lockout counters for phone logins are no longer used.
DROP TABLE IF EXISTS public.student_phone_login_attempts;

-- End sessions of accounts without a password (they may have come from a phone login).
DELETE FROM public.student_sessions s
WHERE NOT EXISTS (
  SELECT 1
  FROM public.student_id_registry r
  JOIN public.student_credentials c ON c.registry_id = r.id
  WHERE r.claimed_profile_id = s.profile_id
);
