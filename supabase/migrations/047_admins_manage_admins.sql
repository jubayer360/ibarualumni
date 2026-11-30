-- Admins can add and manage their own admins.
--
-- An admin may create an admin with at most the access they have: a
-- full-access admin can give anything; any other admin can give only sections
-- they have themselves. An admin can edit, re-key, turn off and delete only
-- the admins they created. The Super Admin still manages every admin.
--
-- The manage-admin Edge Function now accepts any active admin as caller and
-- relies on these checks.

-- ---------------------------------------------------------------------------
-- Checks
-- ---------------------------------------------------------------------------

-- Whether the caller may give this access to another admin.
CREATE OR REPLACE FUNCTION public.admin_can_grant(p_full_access BOOLEAN, p_permissions TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.user_roles r
    JOIN public.admin_access a ON a.user_id = r.user_id
    WHERE r.user_id = auth.uid()
      AND r.role = 'admin'
      AND a.is_active
      AND (
        a.full_access
        OR (
          NOT coalesce(p_full_access, false)
          AND public.admin_clean_permissions(p_permissions) <@ a.permissions
        )
      )
  );
$fn$;

-- Whether the caller may change or remove this admin: the Super Admin for
-- any admin, an active admin only for admins they created.
CREATE OR REPLACE FUNCTION public.admin_can_manage(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_access t
    JOIN public.user_roles tr ON tr.user_id = t.user_id AND tr.role = 'admin'
    WHERE t.user_id = p_user_id
      AND (
        public.is_super_admin()
        OR (
          t.created_by = auth.uid()
          AND t.user_id <> auth.uid()
          AND public.is_admin_or_super()
        )
      )
  );
$fn$;

-- Kept for the Edge Function: now means "the caller may manage this admin".
CREATE OR REPLACE FUNCTION public.admin_is_managed_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.admin_can_manage(p_user_id);
$fn$;

-- ---------------------------------------------------------------------------
-- Management functions
-- ---------------------------------------------------------------------------

-- The Super Admin sees every admin; an admin sees the admins they created.
CREATE OR REPLACE FUNCTION public.admin_list_admins()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_super BOOLEAN := public.is_super_admin();
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can manage admins';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(row_data) ORDER BY row_data.created_at DESC)
    FROM (
      SELECT
        a.user_id,
        u.email,
        a.display_name,
        a.full_access,
        a.permissions,
        a.is_active,
        a.created_at,
        a.updated_at,
        u.last_sign_in_at,
        a.created_by,
        -- Only the Super Admin is told who added each admin.
        CASE WHEN v_super THEN cu.email END AS created_by_email,
        CASE WHEN v_super THEN ca.display_name END AS created_by_name
      FROM public.admin_access a
      JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
      JOIN auth.users u ON u.id = a.user_id
      LEFT JOIN auth.users cu ON cu.id = a.created_by
      LEFT JOIN public.admin_access ca ON ca.user_id = a.created_by
      WHERE v_super OR (a.created_by = auth.uid() AND a.user_id <> auth.uid())
    ) row_data
  ), '[]'::jsonb);
END;
$fn$;

-- Called by the manage-admin Edge Function right after it creates the auth user.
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
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can manage admins';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Account not found';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'This account already has a role';
  END IF;
  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section';
  END IF;
  IF NOT public.admin_can_grant(p_full_access, v_perms) THEN
    RAISE EXCEPTION 'You can only give sections you can open yourself';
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
  IF NOT public.admin_can_manage(p_user_id) THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  SELECT a.* INTO v_before
  FROM public.admin_access a
  WHERE a.user_id = p_user_id
  FOR UPDATE;

  IF NOT coalesce(p_full_access, false) AND cardinality(v_perms) = 0 THEN
    RAISE EXCEPTION 'Choose at least one section';
  END IF;
  -- Unchanged access is allowed, so a name fix or turning an admin off still
  -- works after the caller's own access was narrowed.
  IF NOT (
    (coalesce(p_full_access, false) = v_before.full_access AND v_perms = v_before.permissions)
    OR public.admin_can_grant(p_full_access, v_perms)
  ) THEN
    RAISE EXCEPTION 'You can only give sections you can open yourself';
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

-- Removes the admin role. The Edge Function then deletes the auth account.
-- Admins this admin had created stay, and the Super Admin keeps managing them.
CREATE OR REPLACE FUNCTION public.admin_remove_admin(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.admin_access;
BEGIN
  IF NOT public.admin_can_manage(p_user_id) THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  SELECT a.* INTO v_before FROM public.admin_access a WHERE a.user_id = p_user_id;

  UPDATE public.admin_access SET created_by = NULL WHERE created_by = p_user_id;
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

REVOKE ALL ON FUNCTION public.admin_can_grant(BOOLEAN, TEXT[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_can_manage(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_can_grant(BOOLEAN, TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_can_manage(UUID) TO authenticated;
