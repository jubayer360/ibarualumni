-- Functions, grants, and policies. Appended to migration 003 and to schema.sql.

CREATE OR REPLACE FUNCTION public.normalize_phone_number(raw_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
DECLARE
  compact TEXT;
BEGIN
  IF raw_phone IS NULL OR btrim(raw_phone) = '' THEN
    RETURN NULL;
  END IF;

  compact := regexp_replace(btrim(raw_phone), '[[:space:]\-\(\)\.]', '', 'g');

  IF compact ~ '^\+8801[3-9][0-9]{8}$' THEN
    RETURN '0' || substring(compact FROM 5);
  END IF;

  IF compact ~ '^8801[3-9][0-9]{8}$' THEN
    RETURN '0' || substring(compact FROM 4);
  END IF;

  IF compact ~ '^01[3-9][0-9]{8}$' THEN
    RETURN compact;
  END IF;

  RETURN NULL;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.normalize_entity_name(raw_name TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT nullif(
    btrim(
      regexp_replace(
        regexp_replace(lower(btrim(coalesce(raw_name, ''))), '[^[:alnum:]]+', ' ', 'g'),
        '[[:space:]]+',
        ' ',
        'g'
      )
    ),
    ''
  );
$fn$;

CREATE OR REPLACE FUNCTION public.safe_uuid(raw TEXT)
RETURNS UUID
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
BEGIN
  IF raw IS NULL OR btrim(raw) = '' OR lower(btrim(raw)) = 'null' THEN
    RETURN NULL;
  END IF;
  IF btrim(raw) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Invalid identifier';
  END IF;
  RETURN btrim(raw)::uuid;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.safe_date(raw TEXT)
RETURNS DATE
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
BEGIN
  IF raw IS NULL OR btrim(raw) = '' OR lower(btrim(raw)) = 'null' THEN
    RETURN NULL;
  END IF;
  IF btrim(raw) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
    RAISE EXCEPTION 'Invalid date';
  END IF;
  RETURN btrim(raw)::date;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.safe_int(raw TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
BEGIN
  IF raw IS NULL OR btrim(raw) = '' OR lower(btrim(raw)) = 'null' THEN
    RETURN NULL;
  END IF;
  IF btrim(raw) !~ '^[0-9]+$' THEN
    RAISE EXCEPTION 'Invalid number';
  END IF;
  RETURN btrim(raw)::integer;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$fn$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin')
  );
$fn$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.current_user_role() = 'super_admin';
$fn$;

CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_profile_id UUID,
  p_submission_id UUID,
  p_before JSONB,
  p_after JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.audit_logs (
    actor_user_id, actor_role, action, entity_type, entity_id,
    profile_id, submission_id, before_data, after_data
  ) VALUES (
    auth.uid(),
    public.current_user_role(),
    p_action,
    p_entity_type,
    p_entity_id,
    p_profile_id,
    p_submission_id,
    p_before,
    p_after
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.resolve_batch_id(p_payload JSONB)
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
  v_number_text TEXT;
  v_code TEXT;
  v_count INTEGER;
BEGIN
  v_id := public.safe_uuid(coalesce(p_payload->>'batch_id', p_payload #>> '{profile,batch_id}'));
  IF v_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.batches WHERE id = v_id) THEN
      RETURN v_id;
    END IF;
    RAISE EXCEPTION 'Batch was not found';
  END IF;

  v_number_text := nullif(btrim(coalesce(p_payload->>'batch_number', p_payload #>> '{profile,batch_number}', '')), '');
  IF v_number_text IS NULL THEN
    v_code := upper(btrim(coalesce(p_payload->>'batch_code', '')));
    IF v_code ~ '^BB[0-9]+$' THEN
      v_number_text := substring(v_code FROM 3);
    ELSIF v_code ~ '^BBA[0-9]+$' THEN
      v_number_text := substring(v_code FROM 4);
    ELSE
      RETURN NULL;
    END IF;
  END IF;

  IF v_number_text !~ '^[0-9]+$' THEN
    RAISE EXCEPTION 'Batch number is invalid';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.batches
  WHERE batch_number = v_number_text::integer AND is_active;

  IF v_count = 1 THEN
    SELECT id INTO v_id
    FROM public.batches
    WHERE batch_number = v_number_text::integer AND is_active;
    RETURN v_id;
  END IF;

  IF v_count = 0 THEN
    RAISE EXCEPTION 'Batch number % was not found', v_number_text;
  END IF;

  RAISE EXCEPTION 'Batch number % matches more than one program; pass batch_id', v_number_text;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.require_reason(p_reason TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
BEGIN
  IF p_reason IS NULL OR char_length(btrim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'A reason is required';
  END IF;
  RETURN btrim(p_reason);
END;
$fn$;
