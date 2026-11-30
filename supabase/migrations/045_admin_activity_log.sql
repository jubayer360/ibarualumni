-- Activity log polish for admin accounts.
--
-- 1. Admin account entries (ADMIN_CREATED / UPDATED / REMOVED) now store the
--    admin's email, so the log still names them after the login is deleted.
-- 2. Admin sign-ins are logged as ADMIN_SIGNED_IN, with the panel used.

-- What the log keeps about an admin account. Email is read now, while the
-- auth account still exists.
CREATE OR REPLACE FUNCTION public.admin_audit_payload(p_row public.admin_access)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'email', (SELECT u.email FROM auth.users u WHERE u.id = p_row.user_id),
    'display_name', p_row.display_name,
    'full_access', p_row.full_access,
    'permissions', to_jsonb(p_row.permissions),
    'is_active', p_row.is_active
  );
$fn$;

REVOKE ALL ON FUNCTION public.admin_audit_payload(public.admin_access) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_register_admin(
  p_user_id UUID,
  p_display_name TEXT,
  p_full_access BOOLEAN,
  p_permissions TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_perms TEXT[] := public.admin_clean_permissions(p_permissions);
  v_row public.admin_access;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Account not found';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'This account already has a role';
  END IF;
  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section, or give full access';
  END IF;

  INSERT INTO public.user_roles (user_id, role, granted_by)
  VALUES (p_user_id, 'admin', auth.uid());

  INSERT INTO public.admin_access (user_id, display_name, full_access, permissions, created_by)
  VALUES (p_user_id, left(btrim(coalesce(p_display_name, '')), 120), coalesce(p_full_access, false), v_perms, auth.uid())
  RETURNING * INTO v_row;

  PERFORM public.write_audit_log(
    'ADMIN_CREATED', 'admin_access', p_user_id, NULL, NULL, NULL,
    public.admin_audit_payload(v_row)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;


CREATE OR REPLACE FUNCTION public.admin_update_admin(
  p_user_id UUID,
  p_display_name TEXT,
  p_full_access BOOLEAN,
  p_permissions TEXT[],
  p_is_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_perms TEXT[] := public.admin_clean_permissions(p_permissions);
  v_before public.admin_access;
  v_after public.admin_access;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;

  SELECT a.* INTO v_before
  FROM public.admin_access a
  JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
  WHERE a.user_id = p_user_id
  FOR UPDATE OF a;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;
  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section, or give full access';
  END IF;

  UPDATE public.admin_access
  SET display_name = left(btrim(coalesce(p_display_name, '')), 120),
      full_access = coalesce(p_full_access, false),
      permissions = v_perms,
      is_active = coalesce(p_is_active, true),
      updated_at = now()
  WHERE user_id = p_user_id
  RETURNING * INTO v_after;

  PERFORM public.write_audit_log(
    'ADMIN_UPDATED', 'admin_access', p_user_id, NULL, NULL,
    public.admin_audit_payload(v_before),
    public.admin_audit_payload(v_after)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;


CREATE OR REPLACE FUNCTION public.admin_remove_admin(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.admin_access;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
  END IF;

  SELECT a.* INTO v_before
  FROM public.admin_access a
  JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
  WHERE a.user_id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  DELETE FROM public.admin_access WHERE user_id = p_user_id;
  DELETE FROM public.user_roles WHERE user_id = p_user_id AND role = 'admin';

  PERFORM public.write_audit_log(
    'ADMIN_REMOVED', 'admin_access', p_user_id, NULL, NULL,
    public.admin_audit_payload(v_before),
    NULL
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;


-- Called by the admin panel right after a successful sign-in.
CREATE OR REPLACE FUNCTION public.record_admin_sign_in(p_panel TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can record a sign-in';
  END IF;

  PERFORM public.write_audit_log(
    'ADMIN_SIGNED_IN', 'admin_session', auth.uid(), NULL, NULL, NULL,
    jsonb_build_object(
      'email', (SELECT u.email FROM auth.users u WHERE u.id = auth.uid()),
      'panel', CASE WHEN p_panel = 'super' THEN '/superadmin' ELSE '/admin' END
    )
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

REVOKE ALL ON FUNCTION public.record_admin_sign_in(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_admin_sign_in(TEXT) TO authenticated;
