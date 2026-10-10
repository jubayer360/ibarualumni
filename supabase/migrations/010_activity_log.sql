-- The Activities tab reads audit_logs.
-- Every public-table write is logged. Rejections are logged even when the
-- published profile is left unchanged. A new auth account is logged as a signup.
-- Safe to re-run.

CREATE OR REPLACE FUNCTION public.audit_public_snapshot(p_row JSONB)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
DECLARE
  v_key TEXT;
  v_clean JSONB := '{}'::jsonb;
  v_value JSONB;
  v_text TEXT;
BEGIN
  IF p_row IS NULL THEN
    RETURN NULL;
  END IF;

  FOR v_key IN SELECT jsonb_object_keys(p_row) LOOP
    IF v_key ~* '(password|token|secret|hash|otp|jwt)' THEN
      CONTINUE;
    END IF;
    v_value := p_row -> v_key;
    IF jsonb_typeof(v_value) = 'string' THEN
      v_text := v_value #>> '{}';
      IF length(v_text) > 180 THEN
        v_value := to_jsonb(left(v_text, 180) || '…');
      END IF;
    ELSIF jsonb_typeof(v_value) IN ('object', 'array') THEN
      v_text := v_value::text;
      IF length(v_text) > 400 THEN
        v_value := to_jsonb(left(v_text, 400) || '…');
      END IF;
    END IF;
    v_clean := v_clean || jsonb_build_object(v_key, v_value);
  END LOOP;

  RETURN v_clean;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.audit_row_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_old JSONB;
  v_new JSONB;
  v_before JSONB := '{}'::jsonb;
  v_after JSONB := '{}'::jsonb;
  v_key TEXT;
  v_id UUID;
  v_profile_id UUID;
  v_submission_id UUID;
  v_row JSONB;
BEGIN
  IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'audit_logs' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_after := public.audit_public_snapshot(to_jsonb(NEW));
    v_row := v_after;
  ELSIF TG_OP = 'DELETE' THEN
    v_before := public.audit_public_snapshot(to_jsonb(OLD));
    v_row := v_before;
  ELSE
    v_old := public.audit_public_snapshot(to_jsonb(OLD));
    v_new := public.audit_public_snapshot(to_jsonb(NEW));
    FOR v_key IN
      SELECT jsonb_object_keys(v_old)
      UNION
      SELECT jsonb_object_keys(v_new)
    LOOP
      IF (v_old -> v_key) IS DISTINCT FROM (v_new -> v_key) THEN
        IF v_old ? v_key THEN
          v_before := v_before || jsonb_build_object(v_key, v_old -> v_key);
        END IF;
        IF v_new ? v_key THEN
          v_after := v_after || jsonb_build_object(v_key, v_new -> v_key);
        END IF;
      END IF;
    END LOOP;
    IF v_before = '{}'::jsonb AND v_after = '{}'::jsonb THEN
      RETURN NEW;
    END IF;
    v_row := v_new;
  END IF;

  v_id := public.safe_uuid(v_row ->> 'id');
  v_profile_id := public.safe_uuid(v_row ->> 'profile_id');
  v_submission_id := public.safe_uuid(v_row ->> 'submission_id');
  IF TG_TABLE_NAME = 'alumni_profiles' THEN
    v_profile_id := v_id;
  ELSIF TG_TABLE_NAME = 'submissions' THEN
    v_submission_id := v_id;
  END IF;

  PERFORM public.write_audit_log(
    TG_OP,
    TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME,
    v_id,
    v_profile_id,
    v_submission_id,
    NULLIF(v_before, '{}'::jsonb),
    NULLIF(v_after, '{}'::jsonb)
  );

  RETURN COALESCE(NEW, OLD);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.audit_auth_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.audit_logs (
    actor_user_id, actor_role, action, entity_type, entity_id, after_data, source
  ) VALUES (
    NEW.id,
    'signed_up',
    'USER_SIGNED_UP',
    'auth.users',
    NEW.id,
    jsonb_strip_nulls(jsonb_build_object('email', NEW.email, 'user_id', NEW.id)),
    'auth'
  );
  RETURN NEW;
END;
$fn$;

DO $attach$
DECLARE
  v_table TEXT;
BEGIN
  FOR v_table IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> 'audit_logs'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS audit_row_change ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER audit_row_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_row_change()',
      v_table
    );
  END LOOP;
END;
$attach$;

DO $auth_signup$
BEGIN
  DROP TRIGGER IF EXISTS audit_auth_signup ON auth.users;
  CREATE TRIGGER audit_auth_signup
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.audit_auth_signup();
EXCEPTION WHEN insufficient_privilege OR undefined_table THEN
  RAISE NOTICE 'Signup audit trigger was not attached: %', SQLERRM;
END;
$auth_signup$;

DO $storage_audit$
BEGIN
  DROP TRIGGER IF EXISTS audit_row_change ON storage.objects;
  CREATE TRIGGER audit_row_change
    AFTER INSERT OR UPDATE OR DELETE ON storage.objects
    FOR EACH ROW EXECUTE FUNCTION public.audit_row_change();
EXCEPTION WHEN insufficient_privilege OR undefined_table THEN
  RAISE NOTICE 'Storage audit trigger was not attached: %', SQLERRM;
END;
$storage_audit$;

CREATE OR REPLACE FUNCTION public.record_activity(
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_after JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can record an activity';
  END IF;
  IF p_action NOT IN (
    'SUBMISSION_REJECTED',
    'SUBMISSION_RETURNED_FOR_CHANGES',
    'PROFILE_UPDATE_REJECTED',
    'PROFILE_UPDATE_CHANGES_REQUESTED'
  ) THEN
    RAISE EXCEPTION 'Unsupported activity';
  END IF;

  PERFORM public.write_audit_log(
    p_action,
    coalesce(nullif(btrim(p_entity_type), ''), 'decision'),
    p_entity_id,
    NULL,
    CASE WHEN p_entity_type = 'submissions' THEN p_entity_id ELSE NULL END,
    NULL,
    public.audit_public_snapshot(coalesce(p_after, '{}'::jsonb))
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.list_activity_log(p_limit INTEGER DEFAULT 200)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_limit INTEGER := least(greatest(coalesce(p_limit, 200), 1), 300);
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read the activity log';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(entry) ORDER BY entry.created_at DESC)
    FROM (
      SELECT
        a.id,
        a.actor_user_id,
        a.actor_role,
        u.email AS actor_email,
        a.action,
        a.entity_type,
        a.entity_id,
        a.profile_id,
        a.submission_id,
        a.before_data,
        a.after_data,
        a.source,
        a.metadata,
        a.created_at
      FROM public.audit_logs a
      LEFT JOIN auth.users u ON u.id = a.actor_user_id
      ORDER BY a.created_at DESC
      LIMIT v_limit
    ) entry
  ), '[]'::jsonb);
END;
$fn$;

DROP POLICY IF EXISTS "Super admins read audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Admins read audit logs" ON public.audit_logs;
CREATE POLICY "Admins read audit logs"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

REVOKE ALL ON FUNCTION public.audit_public_snapshot(JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.audit_row_change() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.audit_auth_signup() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_activity(TEXT, TEXT, UUID, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_activity_log(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_activity(TEXT, TEXT, UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_activity_log(INTEGER) TO authenticated;

DO $realtime$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs;
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END;
$realtime$;
