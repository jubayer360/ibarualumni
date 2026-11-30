-- Main Super Admin, more Super Admins, and a private main account.
--
-- - The account that was the only Super Admin when this ran becomes the
--   main Super Admin (admin_owner). It is never listed, changed or removed
--   through the admin functions.
-- - Only the main Super Admin can make an admin a Super Admin, make a Super
--   Admin an admin again, or change or delete a Super Admin.
-- - Other Super Admins never see the main account: it is left out of the
--   admin list and "added by", and its activity is hidden in the activity
--   log unless the main Super Admin turns on show_activity. Even then its
--   email is left out.
-- - A Super Admin other than the main one can be turned off like an admin.

-- ---------------------------------------------------------------------------
-- 1. Main Super Admin
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admin_owner (
  singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  -- Whether other admins see the main Super Admin's entries in Activities.
  show_activity BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_owner ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_owner FROM anon, authenticated;

DO $do$
DECLARE
  v_count INTEGER;
BEGIN
  IF EXISTS (SELECT 1 FROM public.admin_owner) THEN
    RETURN;
  END IF;
  SELECT count(*) INTO v_count FROM public.user_roles WHERE role = 'super_admin';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one Super Admin to make the main one, found %', v_count;
  END IF;
  INSERT INTO public.admin_owner (user_id)
  SELECT user_id FROM public.user_roles WHERE role = 'super_admin';
END;
$do$;

CREATE OR REPLACE FUNCTION public.admin_owner_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT user_id FROM public.admin_owner LIMIT 1;
$fn$;

CREATE OR REPLACE FUNCTION public.is_main_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT auth.uid() IS NOT NULL AND auth.uid() = public.admin_owner_id();
$fn$;

-- ---------------------------------------------------------------------------
-- 2. Role checks: a Super Admin other than the main one needs an active
--    admin_access row, so turning one off works like turning off an admin.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles r
    WHERE r.user_id = auth.uid()
      AND r.role = 'super_admin'
      AND (
        r.user_id = public.admin_owner_id()
        OR EXISTS (SELECT 1 FROM public.admin_access a WHERE a.user_id = r.user_id AND a.is_active)
      )
  );
$fn$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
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
    WHERE r.user_id = auth.uid() AND r.role = 'admin' AND a.is_active
  );
$fn$;

CREATE OR REPLACE FUNCTION public.current_admin_access()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT CASE
    WHEN r.role = 'super_admin' AND r.user_id = o.user_id THEN jsonb_build_object(
      'role', 'super_admin',
      'display_name', '',
      'full_access', true,
      'permissions', '[]'::jsonb,
      'is_active', true,
      'is_main', true,
      'show_activity', o.show_activity
    )
    WHEN r.role = 'super_admin' AND a.user_id IS NOT NULL THEN jsonb_build_object(
      'role', 'super_admin',
      'display_name', a.display_name,
      'full_access', true,
      'permissions', '[]'::jsonb,
      'is_active', a.is_active,
      'is_main', false
    )
    WHEN r.role = 'admin' AND a.user_id IS NOT NULL THEN jsonb_build_object(
      'role', 'admin',
      'display_name', a.display_name,
      'full_access', a.full_access,
      'permissions', to_jsonb(a.permissions),
      'is_active', a.is_active,
      'is_main', false
    )
    ELSE NULL
  END
  FROM public.user_roles r
  LEFT JOIN public.admin_access a ON a.user_id = r.user_id
  LEFT JOIN public.admin_owner o ON true
  WHERE r.user_id = auth.uid()
  LIMIT 1;
$fn$;

-- ---------------------------------------------------------------------------
-- 3. Who may manage whom
-- ---------------------------------------------------------------------------

-- Main Super Admin: every admin and Super Admin except itself.
-- Other Super Admins: admins only.
-- Admins: only admins they created.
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
    JOIN public.user_roles tr ON tr.user_id = t.user_id AND tr.role IN ('admin', 'super_admin')
    WHERE t.user_id = p_user_id
      AND t.user_id <> auth.uid()
      AND t.user_id IS DISTINCT FROM public.admin_owner_id()
      AND (
        public.is_main_super_admin()
        OR (public.is_super_admin() AND tr.role = 'admin')
        OR (
          tr.role = 'admin'
          AND t.created_by = auth.uid()
          AND public.is_admin_or_super()
        )
      )
  );
$fn$;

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
    'role', (SELECT r.role FROM public.user_roles r WHERE r.user_id = p_row.user_id),
    'full_access', p_row.full_access,
    'permissions', to_jsonb(p_row.permissions),
    'is_active', p_row.is_active
  );
$fn$;

-- Super Admins see every admin and Super Admin except the main one; admins
-- see the admins they created. can_manage says which rows the caller may change.
CREATE OR REPLACE FUNCTION public.admin_list_admins()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_super BOOLEAN := public.is_super_admin();
  v_main BOOLEAN := public.is_main_super_admin();
  v_owner UUID := public.admin_owner_id();
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can manage admins';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(row_data) ORDER BY row_data.role DESC, row_data.created_at DESC)
    FROM (
      SELECT
        a.user_id,
        u.email,
        r.role,
        a.display_name,
        a.full_access,
        a.permissions,
        a.is_active,
        a.created_at,
        a.updated_at,
        u.last_sign_in_at,
        public.admin_can_manage(a.user_id) AS can_manage,
        -- Only Super Admins are told who added each admin, and only the main
        -- Super Admin is told when it was the main account.
        CASE WHEN v_super AND (v_main OR a.created_by IS DISTINCT FROM v_owner) THEN cu.email END AS created_by_email,
        CASE WHEN v_super AND (v_main OR a.created_by IS DISTINCT FROM v_owner) THEN ca.display_name END AS created_by_name
      FROM public.admin_access a
      JOIN public.user_roles r ON r.user_id = a.user_id AND r.role IN ('admin', 'super_admin')
      JOIN auth.users u ON u.id = a.user_id
      LEFT JOIN auth.users cu ON cu.id = a.created_by
      LEFT JOIN public.admin_access ca ON ca.user_id = a.created_by
      WHERE a.user_id IS DISTINCT FROM v_owner
        AND a.user_id <> auth.uid()
        AND (
          v_super
          OR (r.role = 'admin' AND a.created_by = auth.uid())
        )
    ) row_data
  ), '[]'::jsonb);
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 4. Changing roles (main Super Admin only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id UUID, p_role TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.admin_access;
  v_old_role TEXT;
BEGIN
  IF NOT public.is_main_super_admin() THEN
    RAISE EXCEPTION 'Only the main Super Admin can change roles';
  END IF;
  IF p_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Unknown role';
  END IF;
  IF NOT public.admin_can_manage(p_user_id) THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  SELECT role INTO v_old_role FROM public.user_roles WHERE user_id = p_user_id FOR UPDATE;
  IF v_old_role = p_role THEN
    RETURN jsonb_build_object('success', true);
  END IF;

  SELECT a.* INTO v_before FROM public.admin_access a WHERE a.user_id = p_user_id;
  UPDATE public.user_roles SET role = p_role WHERE user_id = p_user_id;
  UPDATE public.admin_access SET updated_at = now() WHERE user_id = p_user_id;

  PERFORM public.write_audit_log(
    CASE WHEN p_role = 'super_admin' THEN 'ADMIN_PROMOTED' ELSE 'ADMIN_DEMOTED' END,
    'admin_access', p_user_id, NULL, NULL,
    public.admin_audit_payload(v_before) || jsonb_build_object('role', v_old_role),
    public.admin_audit_payload(v_before) || jsonb_build_object('role', p_role)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- Removes the admin or Super Admin role. The Edge Function then deletes the
-- auth account. admin_can_manage keeps Super Admins to the main account.
CREATE OR REPLACE FUNCTION public.admin_remove_admin(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_before public.admin_access;
  v_payload JSONB;
BEGIN
  IF NOT public.admin_can_manage(p_user_id) THEN
    RAISE EXCEPTION 'Admin not found';
  END IF;

  SELECT a.* INTO v_before FROM public.admin_access a WHERE a.user_id = p_user_id;
  v_payload := public.admin_audit_payload(v_before);

  UPDATE public.admin_access SET created_by = NULL WHERE created_by = p_user_id;
  DELETE FROM public.admin_access WHERE user_id = p_user_id;
  DELETE FROM public.user_roles WHERE user_id = p_user_id AND role IN ('admin', 'super_admin');

  PERFORM public.write_audit_log('ADMIN_REMOVED', 'admin_access', p_user_id, NULL, NULL, v_payload, NULL);

  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_end_sessions(p_user_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  DELETE FROM auth.sessions
  WHERE user_id = p_user_id
    AND p_user_id IS DISTINCT FROM public.admin_owner_id()
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = p_user_id AND role IN ('admin', 'super_admin')
    );
$fn$;

REVOKE ALL ON FUNCTION public.admin_end_sessions(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_end_sessions(UUID) TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Activity log privacy for the main Super Admin
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_set_owner_activity_visible(p_visible BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_main_super_admin() THEN
    RAISE EXCEPTION 'Only the main Super Admin can change this';
  END IF;
  UPDATE public.admin_owner SET show_activity = coalesce(p_visible, false), updated_at = now();
  RETURN jsonb_build_object('success', true, 'show_activity', coalesce(p_visible, false));
END;
$fn$;

-- The main Super Admin sees everything. Everyone else does not see entries
-- made by or about the main account, unless show_activity is on; then they
-- see them without its email.
CREATE OR REPLACE FUNCTION public.list_activity_log(p_limit INTEGER DEFAULT 200)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_limit INTEGER := least(greatest(coalesce(p_limit, 200), 1), 300);
  v_main BOOLEAN := public.is_main_super_admin();
  v_owner UUID := public.admin_owner_id();
  v_show BOOLEAN := coalesce((SELECT show_activity FROM public.admin_owner LIMIT 1), false);
BEGIN
  IF NOT public.has_admin_access(ARRAY['activities']::TEXT[]) THEN
    RAISE EXCEPTION 'Only an Admin can read the activity log';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(entry) ORDER BY entry.created_at DESC)
    FROM (
      SELECT
        a.id,
        a.actor_user_id,
        a.actor_role,
        CASE WHEN NOT v_main AND a.actor_user_id = v_owner THEN NULL ELSE u.email END AS actor_email,
        a.action,
        a.entity_type,
        a.entity_id,
        a.profile_id,
        a.submission_id,
        CASE WHEN NOT v_main AND (a.actor_user_id = v_owner OR a.entity_id = v_owner)
          THEN a.before_data - 'email' ELSE a.before_data END AS before_data,
        CASE WHEN NOT v_main AND (a.actor_user_id = v_owner OR a.entity_id = v_owner)
          THEN a.after_data - 'email' ELSE a.after_data END AS after_data,
        a.source,
        a.metadata,
        a.created_at
      FROM public.audit_logs a
      LEFT JOIN auth.users u ON u.id = a.actor_user_id
      WHERE v_main
        OR v_show
        OR (
          a.actor_user_id IS DISTINCT FROM v_owner
          AND a.entity_id IS DISTINCT FROM v_owner
        )
      ORDER BY a.created_at DESC
      LIMIT v_limit
    ) entry
  ), '[]'::jsonb);
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_owner_id() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_main_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_role(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_owner_activity_visible(BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_main_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_role(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_owner_activity_visible(BOOLEAN) TO authenticated;
