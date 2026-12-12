-- Email sender sets, managed from the Super Admin panel (section "Email sending").
--
-- Every email the site sends (sign-in and sign-up codes from send-otp-email,
-- the welcome email from send-approval-email, and test emails from
-- email-sender-admin) goes through one "set": a Gmail API account or any SMTP
-- account. One set is active. Other sets can be put in a fallback order: when
-- the active set fails, the same email is tried with the next set, and a set
-- that hits its sending limit is paused for a number of hours (default 24), so
-- later emails go straight to the next set until the pause ends.
--
-- - Non-secret values (label, sender address, SMTP host/port/user) are columns.
-- - Secrets (Gmail client ID, client secret, refresh token, SMTP password) live
--   in Supabase Vault. secret_names maps each field to its Vault secret.
--   Set 1 is the Gmail account the site already used: it points at the existing
--   Vault secrets gmail_client_id / gmail_client_secret / gmail_refresh_token,
--   so get_gmail_credentials() and every existing flow keep working.
-- - Only Super Admins can read or change any of this. Secrets never reach the
--   browser except through admin_email_set_reveal(), which a Super Admin calls
--   for one field at a time, and every reveal is written to Activities.
-- - The edge functions read the sending chain with email_sender_chain(), which
--   only the service role may call.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.email_sender_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('gmail_api', 'smtp')),
  sender_email TEXT NOT NULL,
  sender_name TEXT NOT NULL DEFAULT 'IBA RU Network',
  smtp_host TEXT,
  smtp_port INTEGER CHECK (smtp_port IS NULL OR smtp_port BETWEEN 1 AND 65535),
  smtp_secure BOOLEAN NOT NULL DEFAULT true,
  smtp_username TEXT,
  is_active BOOLEAN NOT NULL DEFAULT false,
  fallback_rank INTEGER,
  secret_names JSONB NOT NULL DEFAULT '{}'::jsonb,
  secret_hints JSONB NOT NULL DEFAULT '{}'::jsonb,
  paused_until TIMESTAMPTZ,
  last_sent_at TIMESTAMPTZ,
  last_error TEXT,
  last_error_at TIMESTAMPTZ,
  sent_count_day DATE,
  sent_count INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS email_sender_sets_one_active ON public.email_sender_sets (is_active) WHERE is_active;

ALTER TABLE public.email_sender_sets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_sender_sets FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.email_sender_settings (
  singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
  auto_switch BOOLEAN NOT NULL DEFAULT true,
  pause_hours INTEGER NOT NULL DEFAULT 24 CHECK (pause_hours BETWEEN 1 AND 168),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.email_sender_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_sender_settings FROM anon, authenticated;
INSERT INTO public.email_sender_settings (singleton) VALUES (true) ON CONFLICT DO NOTHING;

-- Set 1: the Gmail account already in use. Values stay in Vault; only the
-- sender address (not a secret) is copied into the row.
INSERT INTO public.email_sender_sets (label, kind, sender_email, is_active, secret_names, secret_hints)
SELECT
  'Current Gmail account',
  'gmail_api',
  coalesce((SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'gmail_sender' LIMIT 1), 'not-set@example.com'),
  true,
  jsonb_build_object('client_id', 'gmail_client_id', 'client_secret', 'gmail_client_secret', 'refresh_token', 'gmail_refresh_token'),
  jsonb_strip_nulls(jsonb_build_object(
    'client_id', (SELECT right(decrypted_secret, 4) FROM vault.decrypted_secrets WHERE name = 'gmail_client_id' LIMIT 1),
    'client_secret', (SELECT right(decrypted_secret, 4) FROM vault.decrypted_secrets WHERE name = 'gmail_client_secret' LIMIT 1),
    'refresh_token', (SELECT right(decrypted_secret, 4) FROM vault.decrypted_secrets WHERE name = 'gmail_refresh_token' LIMIT 1)
  ))
WHERE NOT EXISTS (SELECT 1 FROM public.email_sender_sets);

-- ---------------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------------

-- Secret fields each kind needs.
CREATE OR REPLACE FUNCTION public.email_set_secret_fields(p_kind TEXT)
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT CASE p_kind
    WHEN 'gmail_api' THEN ARRAY['client_id', 'client_secret', 'refresh_token']
    WHEN 'smtp' THEN ARRAY['password']
    ELSE ARRAY[]::TEXT[]
  END;
$fn$;

CREATE OR REPLACE FUNCTION public.email_set_public_row(p_row public.email_sender_sets)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_fields JSONB := '{}'::jsonb;
  v_field TEXT;
  v_name TEXT;
BEGIN
  FOREACH v_field IN ARRAY public.email_set_secret_fields(p_row.kind) LOOP
    v_name := p_row.secret_names ->> v_field;
    v_fields := v_fields || jsonb_build_object(v_field, jsonb_build_object(
      'saved', v_name IS NOT NULL AND EXISTS (SELECT 1 FROM vault.secrets s WHERE s.name = v_name),
      'hint', p_row.secret_hints ->> v_field
    ));
  END LOOP;

  RETURN jsonb_build_object(
    'id', p_row.id,
    'label', p_row.label,
    'kind', p_row.kind,
    'sender_email', p_row.sender_email,
    'sender_name', p_row.sender_name,
    'smtp_host', p_row.smtp_host,
    'smtp_port', p_row.smtp_port,
    'smtp_secure', p_row.smtp_secure,
    'smtp_username', p_row.smtp_username,
    'is_active', p_row.is_active,
    'fallback_rank', p_row.fallback_rank,
    'secrets', v_fields,
    'paused_until', CASE WHEN p_row.paused_until > now() THEN p_row.paused_until END,
    'last_sent_at', p_row.last_sent_at,
    'last_error', p_row.last_error,
    'last_error_at', p_row.last_error_at,
    'sent_today', CASE WHEN p_row.sent_count_day = (now() AT TIME ZONE 'Asia/Dhaka')::date THEN p_row.sent_count ELSE 0 END,
    'updated_at', p_row.updated_at,
    'updated_by', public.ai_settings_actor_name(p_row.updated_by)
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.email_set_public_row(public.email_sender_sets) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.email_set_audit(p_action TEXT, p_id UUID, p_message TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.write_audit_log(p_action, 'email_sender', p_id, NULL, NULL, NULL, jsonb_build_object('message', p_message));
END;
$fn$;

REVOKE ALL ON FUNCTION public.email_set_audit(TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Super Admin functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_email_sets_get()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_settings public.email_sender_settings;
  v_sets JSONB;
  v_now_sending UUID;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage email sending';
  END IF;

  SELECT * INTO v_settings FROM public.email_sender_settings WHERE singleton;

  SELECT coalesce(jsonb_agg(public.email_set_public_row(s) ORDER BY s.is_active DESC, s.fallback_rank NULLS LAST, s.created_at), '[]'::jsonb)
  INTO v_sets
  FROM public.email_sender_sets s;

  SELECT (c ->> 'id')::uuid INTO v_now_sending
  FROM jsonb_array_elements(public.email_sender_chain_order()) c
  WHERE NOT (c ->> 'paused')::boolean
  LIMIT 1;

  RETURN jsonb_build_object(
    'sets', v_sets,
    'auto_switch', coalesce(v_settings.auto_switch, true),
    'pause_hours', coalesce(v_settings.pause_hours, 24),
    'now_sending', v_now_sending
  );
END;
$fn$;

-- Order sets are tried in, without secrets: active first, then the fallback
-- order (when automatic switching is on). Paused sets keep their place in the
-- list but are tried only after every set that is not paused.
CREATE OR REPLACE FUNCTION public.email_sender_chain_order()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH settings AS (
    SELECT coalesce((SELECT auto_switch FROM public.email_sender_settings WHERE singleton), true) AS auto_switch
  ), chain AS (
    SELECT s.*, (s.paused_until IS NOT NULL AND s.paused_until > now()) AS paused,
           CASE WHEN s.is_active THEN 0 ELSE s.fallback_rank END AS pos
    FROM public.email_sender_sets s, settings
    WHERE s.is_active OR (settings.auto_switch AND s.fallback_rank IS NOT NULL)
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'paused', paused) ORDER BY paused, is_active DESC, pos, created_at), '[]'::jsonb)
  FROM chain;
$fn$;

REVOKE ALL ON FUNCTION public.email_sender_chain_order() FROM PUBLIC, anon, authenticated;

-- Creates (p_id NULL) or updates a set. In p_secrets, a missing or empty value
-- keeps the saved secret.
CREATE OR REPLACE FUNCTION public.admin_email_set_save(
  p_id UUID,
  p_label TEXT,
  p_kind TEXT,
  p_sender_email TEXT,
  p_sender_name TEXT,
  p_smtp_host TEXT,
  p_smtp_port INTEGER,
  p_smtp_secure BOOLEAN,
  p_smtp_username TEXT,
  p_secrets JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.email_sender_sets;
  v_label TEXT := btrim(coalesce(p_label, ''));
  v_email TEXT := lower(btrim(coalesce(p_sender_email, '')));
  v_name TEXT := btrim(coalesce(p_sender_name, ''));
  v_host TEXT := lower(btrim(coalesce(p_smtp_host, '')));
  v_user TEXT := btrim(coalesce(p_smtp_username, ''));
  v_field TEXT;
  v_value TEXT;
  v_secret_name TEXT;
  v_secret_id UUID;
  v_names JSONB;
  v_hints JSONB;
  v_is_new BOOLEAN := p_id IS NULL;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage email sending';
  END IF;
  IF p_kind NOT IN ('gmail_api', 'smtp') THEN
    RAISE EXCEPTION 'Choose Gmail API or SMTP';
  END IF;
  IF v_label = '' OR length(v_label) > 60 THEN
    RAISE EXCEPTION 'Give the set a name (up to 60 characters)';
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Enter the sender email address';
  END IF;
  IF v_name = '' THEN v_name := 'IBA RU Network'; END IF;
  IF length(v_name) > 60 OR v_name ~ '["<>\r\n]' THEN
    RAISE EXCEPTION 'The sender name can have up to 60 characters and no quotes or angle brackets';
  END IF;
  IF p_kind = 'smtp' THEN
    IF v_host !~ '^[a-z0-9.\-]+\.[a-z]{2,}$' THEN
      RAISE EXCEPTION 'Enter the SMTP server, for example smtp.gmail.com';
    END IF;
    IF p_smtp_port IS NULL OR p_smtp_port NOT BETWEEN 1 AND 65535 THEN
      RAISE EXCEPTION 'Enter the SMTP port, for example 465';
    END IF;
    IF p_smtp_port IN (25, 587) THEN
      RAISE EXCEPTION 'Supabase blocks ports 25 and 587. Use port 465 (SSL) or another port your provider offers, such as 2465';
    END IF;
    IF v_user = '' THEN
      RAISE EXCEPTION 'Enter the SMTP username (usually the full email address)';
    END IF;
  END IF;

  IF v_is_new THEN
    INSERT INTO public.email_sender_sets (label, kind, sender_email, created_by, updated_by, fallback_rank)
    VALUES (v_label, p_kind, v_email, auth.uid(), auth.uid(),
            (SELECT coalesce(max(fallback_rank), 0) + 1 FROM public.email_sender_sets))
    RETURNING * INTO v_row;
  ELSE
    SELECT * INTO v_row FROM public.email_sender_sets WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'That set no longer exists'; END IF;
    IF v_row.kind <> p_kind THEN
      RAISE EXCEPTION 'A set cannot change between Gmail API and SMTP. Add a new set instead';
    END IF;
  END IF;

  v_names := v_row.secret_names;
  v_hints := v_row.secret_hints;

  FOREACH v_field IN ARRAY public.email_set_secret_fields(p_kind) LOOP
    v_value := btrim(coalesce(p_secrets ->> v_field, ''));
    IF v_field = 'password' THEN v_value := replace(v_value, ' ', ''); END IF;
    IF v_value <> '' THEN
      IF length(v_value) > 2000 OR v_value ~ '\s' THEN
        RAISE EXCEPTION 'The % does not look right. Paste it again without spaces', replace(v_field, '_', ' ');
      END IF;
      v_secret_name := coalesce(v_names ->> v_field, 'email_set_' || replace(v_row.id::text, '-', '') || '_' || v_field);
      SELECT id INTO v_secret_id FROM vault.secrets WHERE name = v_secret_name;
      IF v_secret_id IS NULL THEN
        PERFORM vault.create_secret(v_value, v_secret_name, 'Email sender set ' || v_row.id || ': ' || v_field);
      ELSE
        PERFORM vault.update_secret(v_secret_id, v_value);
      END IF;
      v_names := v_names || jsonb_build_object(v_field, v_secret_name);
      v_hints := v_hints || jsonb_build_object(v_field, right(v_value, 4));
    ELSIF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = v_names ->> v_field) THEN
      RAISE EXCEPTION 'Paste the % first', replace(v_field, '_', ' ');
    END IF;
  END LOOP;

  UPDATE public.email_sender_sets SET
    label = v_label,
    sender_email = v_email,
    sender_name = v_name,
    smtp_host = CASE WHEN p_kind = 'smtp' THEN v_host END,
    smtp_port = CASE WHEN p_kind = 'smtp' THEN p_smtp_port END,
    smtp_secure = coalesce(p_smtp_secure, true),
    smtp_username = CASE WHEN p_kind = 'smtp' THEN v_user END,
    secret_names = v_names,
    secret_hints = v_hints,
    updated_by = auth.uid(),
    updated_at = now()
  WHERE id = v_row.id;

  -- Keep the legacy sender secret in step with set 1.
  IF v_names ->> 'refresh_token' = 'gmail_refresh_token' THEN
    SELECT id INTO v_secret_id FROM vault.secrets WHERE name = 'gmail_sender';
    IF v_secret_id IS NULL THEN
      PERFORM vault.create_secret(v_email, 'gmail_sender', 'Gmail sender address');
    ELSE
      PERFORM vault.update_secret(v_secret_id, v_email);
    END IF;
  END IF;

  PERFORM public.email_set_audit(
    CASE WHEN v_is_new THEN 'EMAIL_SET_CREATED' ELSE 'EMAIL_SET_UPDATED' END,
    v_row.id,
    (CASE WHEN v_is_new THEN 'Added email sender set "' ELSE 'Updated email sender set "' END) || v_label || '" (' || v_email || ')'
  );

  RETURN public.admin_email_sets_get();
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_email_set_activate(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.email_sender_sets;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage email sending';
  END IF;
  SELECT * INTO v_row FROM public.email_sender_sets WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'That set no longer exists'; END IF;

  -- The set that was active becomes the first fallback, unless it already has a place.
  UPDATE public.email_sender_sets
  SET is_active = false,
      fallback_rank = coalesce(fallback_rank, (SELECT coalesce(min(fallback_rank), 1) - 1 FROM public.email_sender_sets))
  WHERE is_active AND id <> p_id;
  UPDATE public.email_sender_sets SET is_active = true, paused_until = NULL, updated_by = auth.uid(), updated_at = now() WHERE id = p_id;

  PERFORM public.email_set_audit('EMAIL_SET_ACTIVATED', p_id, 'Made "' || v_row.label || '" (' || v_row.sender_email || ') the active email sender');
  RETURN public.admin_email_sets_get();
END;
$fn$;

-- Fallback order: p_ids in the order to try them. Sets left out are not used
-- as fallbacks.
CREATE OR REPLACE FUNCTION public.admin_email_set_order(p_ids UUID[])
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_labels TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage email sending';
  END IF;

  UPDATE public.email_sender_sets s
  SET fallback_rank = o.rank
  FROM (SELECT id, min(ord)::int AS rank FROM unnest(coalesce(p_ids, '{}')) WITH ORDINALITY AS u(id, ord) GROUP BY id) o
  WHERE s.id = o.id;

  UPDATE public.email_sender_sets SET fallback_rank = NULL WHERE NOT (id = ANY (coalesce(p_ids, '{}')));

  SELECT string_agg(label, ' → ' ORDER BY fallback_rank) INTO v_labels
  FROM public.email_sender_sets WHERE fallback_rank IS NOT NULL AND NOT is_active;

  PERFORM public.email_set_audit('EMAIL_SET_ORDER', NULL, 'Changed the email fallback order: ' || coalesce(v_labels, 'no fallback sets'));
  RETURN public.admin_email_sets_get();
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_email_settings_save(p_auto_switch BOOLEAN, p_pause_hours INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage email sending';
  END IF;
  IF p_pause_hours IS NULL OR p_pause_hours NOT BETWEEN 1 AND 168 THEN
    RAISE EXCEPTION 'Pause hours must be between 1 and 168';
  END IF;

  UPDATE public.email_sender_settings
  SET auto_switch = coalesce(p_auto_switch, true), pause_hours = p_pause_hours, updated_by = auth.uid(), updated_at = now()
  WHERE singleton;

  PERFORM public.email_set_audit('EMAIL_SETTINGS_UPDATED', NULL,
    'Automatic switching ' || CASE WHEN coalesce(p_auto_switch, true) THEN 'on' ELSE 'off' END || ', pause after limit ' || p_pause_hours || ' h');
  RETURN public.admin_email_sets_get();
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_email_set_resume(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage email sending';
  END IF;
  UPDATE public.email_sender_sets SET paused_until = NULL WHERE id = p_id;
  RETURN public.admin_email_sets_get();
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_email_set_delete(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.email_sender_sets;
  v_name TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage email sending';
  END IF;
  SELECT * INTO v_row FROM public.email_sender_sets WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That set no longer exists'; END IF;
  IF v_row.is_active THEN
    RAISE EXCEPTION 'Make another set active before deleting this one';
  END IF;

  -- The original gmail_* secrets stay in Vault; only a set's own secrets go.
  FOR v_name IN SELECT value FROM jsonb_each_text(v_row.secret_names) LOOP
    IF v_name LIKE 'email_set_%' THEN
      DELETE FROM vault.secrets WHERE name = v_name;
    END IF;
  END LOOP;
  DELETE FROM public.email_sender_sets WHERE id = p_id;

  PERFORM public.email_set_audit('EMAIL_SET_DELETED', p_id, 'Deleted email sender set "' || v_row.label || '" (' || v_row.sender_email || ')');
  RETURN public.admin_email_sets_get();
END;
$fn$;

-- Shows one saved secret to a Super Admin. Each reveal is logged.
CREATE OR REPLACE FUNCTION public.admin_email_set_reveal(p_id UUID, p_field TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.email_sender_sets;
  v_value TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can see saved keys';
  END IF;
  SELECT * INTO v_row FROM public.email_sender_sets WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'That set no longer exists'; END IF;
  IF NOT (p_field = ANY (public.email_set_secret_fields(v_row.kind))) THEN
    RAISE EXCEPTION 'Unknown field';
  END IF;

  SELECT decrypted_secret INTO v_value FROM vault.decrypted_secrets WHERE name = v_row.secret_names ->> p_field LIMIT 1;

  PERFORM public.email_set_audit('EMAIL_SECRET_REVEALED', p_id,
    'Viewed the saved ' || replace(p_field, '_', ' ') || ' of email sender set "' || v_row.label || '"');
  RETURN v_value;
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 4. Service-role functions for the edge functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.email_sender_config(p_row public.email_sender_sets)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_secrets JSONB := '{}'::jsonb;
  v_field TEXT;
BEGIN
  FOREACH v_field IN ARRAY public.email_set_secret_fields(p_row.kind) LOOP
    v_secrets := v_secrets || jsonb_build_object(v_field,
      (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = p_row.secret_names ->> v_field LIMIT 1));
  END LOOP;
  RETURN jsonb_build_object(
    'id', p_row.id,
    'label', p_row.label,
    'kind', p_row.kind,
    'sender_email', p_row.sender_email,
    'sender_name', p_row.sender_name,
    'smtp_host', p_row.smtp_host,
    'smtp_port', p_row.smtp_port,
    'smtp_secure', p_row.smtp_secure,
    'smtp_username', p_row.smtp_username,
    'paused', p_row.paused_until IS NOT NULL AND p_row.paused_until > now(),
    'secrets', v_secrets
  );
END;
$fn$;

-- Sets to try, in order, with their secrets. p_only_id: just that set (test emails).
CREATE OR REPLACE FUNCTION public.email_sender_chain(p_only_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_result JSONB := '[]'::jsonb;
  v_item JSONB;
  v_row public.email_sender_sets;
BEGIN
  IF p_only_id IS NOT NULL THEN
    SELECT * INTO v_row FROM public.email_sender_sets WHERE id = p_only_id;
    IF FOUND THEN v_result := jsonb_build_array(public.email_sender_config(v_row)); END IF;
    RETURN v_result;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(public.email_sender_chain_order()) LOOP
    SELECT * INTO v_row FROM public.email_sender_sets WHERE id = (v_item ->> 'id')::uuid;
    IF FOUND THEN v_result := v_result || jsonb_build_array(public.email_sender_config(v_row)); END IF;
  END LOOP;
  RETURN v_result;
END;
$fn$;

-- Records how a send went. p_limit: the provider said the account hit its
-- sending limit, so the set is paused for pause_hours.
CREATE OR REPLACE FUNCTION public.email_sender_report(p_id UUID, p_ok BOOLEAN, p_error TEXT DEFAULT NULL, p_limit BOOLEAN DEFAULT false)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_today DATE := (now() AT TIME ZONE 'Asia/Dhaka')::date;
  v_hours INTEGER := coalesce((SELECT pause_hours FROM public.email_sender_settings WHERE singleton), 24);
BEGIN
  IF p_ok THEN
    UPDATE public.email_sender_sets SET
      last_sent_at = now(),
      sent_count = CASE WHEN sent_count_day = v_today THEN sent_count + 1 ELSE 1 END,
      sent_count_day = v_today,
      paused_until = NULL
    WHERE id = p_id;
  ELSE
    UPDATE public.email_sender_sets SET
      last_error = left(coalesce(p_error, 'Unknown error'), 500),
      last_error_at = now(),
      paused_until = CASE WHEN p_limit THEN now() + make_interval(hours => v_hours) ELSE paused_until END
    WHERE id = p_id;
  END IF;
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 5. Grants
-- ---------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.email_set_secret_fields(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.email_sender_config(public.email_sender_sets) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.email_sender_chain(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.email_sender_report(UUID, BOOLEAN, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_sender_chain(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.email_sender_report(UUID, BOOLEAN, TEXT, BOOLEAN) TO service_role;

REVOKE ALL ON FUNCTION public.admin_email_sets_get() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_email_set_save(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN, TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_email_set_activate(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_email_set_order(UUID[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_email_settings_save(BOOLEAN, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_email_set_resume(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_email_set_delete(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_email_set_reveal(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_email_sets_get() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_email_set_save(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_email_set_activate(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_email_set_order(UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_email_settings_save(BOOLEAN, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_email_set_resume(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_email_set_delete(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_email_set_reveal(UUID, TEXT) TO authenticated;
