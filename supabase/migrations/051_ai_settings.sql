-- Gemini API key for the CV checker (ATS check), set from the admin panels.
--
-- - New admin section 'ai' ("CV checker AI key"). Super Admins and full-access
--   admins have it; a limited admin has it only when it is ticked for them.
-- - The key itself lives in Supabase Vault (encrypted, secret name
--   'gemini_api_key'). Browsers never read it back: admins see only the last
--   4 characters, who changed it and when.
-- - The ats-check Edge Function reads the key and model through
--   get_gemini_config(), which only the service role may call. A saved key is
--   used on the very next check, with no redeploy.

-- ---------------------------------------------------------------------------
-- 1. New section 'ai'
-- ---------------------------------------------------------------------------

ALTER TABLE public.admin_access DROP CONSTRAINT IF EXISTS admin_access_known_sections;
ALTER TABLE public.admin_access ADD CONSTRAINT admin_access_known_sections CHECK (
  permissions <@ ARRAY['dashboard','people','companies','catalog','batches','submissions','roster','activities','database','ai']::TEXT[]
);

CREATE OR REPLACE FUNCTION public.admin_clean_permissions(p_permissions TEXT[])
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT coalesce(array_agg(DISTINCT s ORDER BY s), '{}')
  FROM unnest(coalesce(p_permissions, '{}')) s
  WHERE s = ANY (ARRAY['dashboard','people','companies','catalog','batches','submissions','roster','activities','database','ai']);
$fn$;

-- ---------------------------------------------------------------------------
-- 2. Settings row (no secret in it)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.ai_settings (
  singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
  model TEXT NOT NULL DEFAULT 'gemini-3.8-flash',
  key_hint TEXT,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_settings FROM anon, authenticated;

INSERT INTO public.ai_settings (singleton) VALUES (true) ON CONFLICT DO NOTHING;

-- Name shown for whoever last changed the key. The main Super Admin stays
-- private, as everywhere else in the admin area.
CREATE OR REPLACE FUNCTION public.ai_settings_actor_name(p_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT CASE
    WHEN p_user_id IS NULL THEN NULL
    WHEN p_user_id = public.admin_owner_id() THEN 'Super Admin'
    ELSE coalesce(
      nullif((SELECT a.display_name FROM public.admin_access a WHERE a.user_id = p_user_id), ''),
      'An admin'
    )
  END;
$fn$;

REVOKE ALL ON FUNCTION public.ai_settings_actor_name(UUID) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Admin functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_ai_settings_get()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.ai_settings;
  v_has_key BOOLEAN;
BEGIN
  IF NOT public.has_admin_access(ARRAY['ai']::TEXT[]) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT * INTO v_row FROM public.ai_settings WHERE singleton;
  SELECT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'gemini_api_key') INTO v_has_key;

  RETURN jsonb_build_object(
    'configured', v_has_key,
    'key_hint', CASE WHEN v_has_key THEN v_row.key_hint END,
    'model', coalesce(v_row.model, 'gemini-3.8-flash'),
    'updated_at', v_row.updated_at,
    'updated_by', public.ai_settings_actor_name(v_row.updated_by)
  );
END;
$fn$;

-- Saves a new key and/or model. An empty key keeps the saved key.
CREATE OR REPLACE FUNCTION public.admin_ai_settings_save(p_key TEXT, p_model TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_key TEXT := btrim(coalesce(p_key, ''));
  v_model TEXT := btrim(coalesce(p_model, ''));
  v_secret_id UUID;
  v_before public.ai_settings;
BEGIN
  IF NOT public.has_admin_access(ARRAY['ai']::TEXT[]) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF v_model !~ '^[a-z0-9][a-z0-9.\-]{2,60}$' THEN
    RAISE EXCEPTION 'Choose a valid model name';
  END IF;
  IF v_key <> '' AND (length(v_key) < 20 OR length(v_key) > 200 OR v_key ~ '\s') THEN
    RAISE EXCEPTION 'That does not look like a Gemini API key';
  END IF;

  SELECT * INTO v_before FROM public.ai_settings WHERE singleton;

  IF v_key <> '' THEN
    SELECT id INTO v_secret_id FROM vault.secrets WHERE name = 'gemini_api_key';
    IF v_secret_id IS NULL THEN
      PERFORM vault.create_secret(v_key, 'gemini_api_key', 'Gemini API key for the CV checker (ats-check)');
    ELSE
      PERFORM vault.update_secret(v_secret_id, v_key);
    END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'gemini_api_key') THEN
    RAISE EXCEPTION 'Paste the Gemini API key first';
  END IF;

  INSERT INTO public.ai_settings (singleton, model, key_hint, updated_by, updated_at)
  VALUES (true, v_model, CASE WHEN v_key <> '' THEN right(v_key, 4) END, auth.uid(), now())
  ON CONFLICT (singleton) DO UPDATE SET
    model = EXCLUDED.model,
    key_hint = coalesce(EXCLUDED.key_hint, public.ai_settings.key_hint),
    updated_by = EXCLUDED.updated_by,
    updated_at = EXCLUDED.updated_at;

  PERFORM public.write_audit_log(
    CASE WHEN v_key <> '' THEN 'AI_KEY_UPDATED' ELSE 'AI_MODEL_UPDATED' END,
    'ai_settings', NULL, NULL, NULL,
    jsonb_build_object('model', v_before.model, 'key_hint', v_before.key_hint),
    jsonb_build_object('model', v_model, 'key_hint', CASE WHEN v_key <> '' THEN right(v_key, 4) ELSE v_before.key_hint END)
  );

  RETURN public.admin_ai_settings_get();
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_ai_settings_clear()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.ai_settings;
BEGIN
  IF NOT public.has_admin_access(ARRAY['ai']::TEXT[]) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT * INTO v_before FROM public.ai_settings WHERE singleton;
  DELETE FROM vault.secrets WHERE name = 'gemini_api_key';
  UPDATE public.ai_settings SET key_hint = NULL, updated_by = auth.uid(), updated_at = now() WHERE singleton;

  PERFORM public.write_audit_log(
    'AI_KEY_REMOVED', 'ai_settings', NULL, NULL, NULL,
    jsonb_build_object('model', v_before.model, 'key_hint', v_before.key_hint), NULL
  );

  RETURN public.admin_ai_settings_get();
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_ai_settings_get() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_ai_settings_save(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_ai_settings_clear() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_ai_settings_get() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_ai_settings_save(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_ai_settings_clear() TO authenticated;

-- Whether the signed-in admin may manage the key (used by ats-check's key test).
CREATE OR REPLACE FUNCTION public.admin_can_manage_ai()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.has_admin_access(ARRAY['ai']::TEXT[]);
$fn$;

REVOKE ALL ON FUNCTION public.admin_can_manage_ai() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_can_manage_ai() TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. For the ats-check Edge Function only
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_gemini_config()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'key', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'gemini_api_key' LIMIT 1),
    'model', (SELECT model FROM public.ai_settings WHERE singleton)
  );
$fn$;

REVOKE ALL ON FUNCTION public.get_gemini_config() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_gemini_config() TO service_role;
