-- Whether a member's phone number is also on WhatsApp. Existing numbers count as WhatsApp.
ALTER TABLE public.alumni_profiles
  ADD COLUMN IF NOT EXISTS phone_is_whatsapp BOOLEAN NOT NULL DEFAULT true;

-- A signed-in member sets the flag on their own profile.
CREATE OR REPLACE FUNCTION public.set_phone_whatsapp(p_token TEXT, p_is_whatsapp BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_me UUID := public.member_tools_profile(p_token);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  UPDATE public.alumni_profiles
  SET phone_is_whatsapp = coalesce(p_is_whatsapp, true), updated_at = now()
  WHERE id = v_me;
  RETURN jsonb_build_object('success', true);
END;
$$;
REVOKE ALL ON FUNCTION public.set_phone_whatsapp(TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_phone_whatsapp(TEXT, BOOLEAN) TO anon, authenticated;

-- Return the flag wherever the phone number is returned.
DO $$
DECLARE v_def TEXT;
BEGIN
  v_def := pg_get_functiondef('public.advice_alumni_list(text)'::regprocedure);
  v_def := replace(v_def, $r$'phone', nullif(trim(p.phone_local), ''),$r$,
    $r$'phone', nullif(trim(p.phone_local), ''),
        'phone_is_whatsapp', p.phone_is_whatsapp,$r$);
  EXECUTE v_def;

  v_def := pg_get_functiondef('public.directory_profile_rows(boolean)'::regprocedure);
  v_def := replace(v_def, $r$'phone_local', CASE WHEN p_include_contact THEN p.phone_local END,$r$,
    $r$'phone_local', CASE WHEN p_include_contact THEN p.phone_local END,
    'phone_is_whatsapp', CASE WHEN p_include_contact THEN p.phone_is_whatsapp END,$r$);
  EXECUTE v_def;

  v_def := pg_get_functiondef('public.profile_payload(uuid)'::regprocedure);
  v_def := replace(v_def, $r$'phone', v_profile.phone_local,$r$,
    $r$'phone', v_profile.phone_local,
    'phone_is_whatsapp', v_profile.phone_is_whatsapp,$r$);
  EXECUTE v_def;
END $$;
