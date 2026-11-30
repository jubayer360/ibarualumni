-- Admin accounts with section-level access.
--
-- The super admin creates admin accounts (email + password) from /superadmin.
-- Each admin signs in at /admin and sees only the sections they were given.
-- The server enforces the same sections: every admin RPC checks
-- has_admin_access(<sections>) instead of the old any-admin check.
--
-- Account creation itself runs in the manage-admin Edge Function, because
-- creating an auth user needs the service-role key. That function calls
-- admin_register_admin / admin_remove_admin below as the signed-in super
-- admin, so the role rows and audit entries are written here.

-- ---------------------------------------------------------------------------
-- 1. Access table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admin_access (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  full_access BOOLEAN NOT NULL DEFAULT false,
  permissions TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT admin_access_known_sections CHECK (
    permissions <@ ARRAY['dashboard','people','companies','catalog','batches','submissions','roster','activities','database']::TEXT[]
  )
);

ALTER TABLE public.admin_access ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read their own access" ON public.admin_access;
CREATE POLICY "Admins read their own access"
  ON public.admin_access
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_super_admin());

REVOKE ALL ON public.admin_access FROM anon, authenticated;
GRANT SELECT ON public.admin_access TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. Role checks
-- ---------------------------------------------------------------------------

-- An 'admin' role only counts while its admin_access row is active, so a
-- disabled admin loses every admin read policy at once.
CREATE OR REPLACE FUNCTION public.is_admin_or_super()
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
      AND (
        r.role = 'super_admin'
        OR (
          r.role = 'admin'
          AND EXISTS (
            SELECT 1 FROM public.admin_access a
            WHERE a.user_id = r.user_id AND a.is_active
          )
        )
      )
  );
$fn$;

-- True for the super admin, and for an active admin with full access or with
-- any of the given sections.
CREATE OR REPLACE FUNCTION public.has_admin_access(p_sections TEXT[])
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
      AND (a.full_access OR a.permissions && p_sections)
  );
$fn$;

REVOKE ALL ON FUNCTION public.has_admin_access(TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_admin_access(TEXT[]) TO authenticated;

-- What the signed-in user may open in the admin area.
CREATE OR REPLACE FUNCTION public.current_admin_access()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT CASE
    WHEN r.role = 'super_admin' THEN jsonb_build_object(
      'role', 'super_admin',
      'display_name', '',
      'full_access', true,
      'permissions', '[]'::jsonb,
      'is_active', true
    )
    WHEN r.role = 'admin' AND a.user_id IS NOT NULL THEN jsonb_build_object(
      'role', 'admin',
      'display_name', a.display_name,
      'full_access', a.full_access,
      'permissions', to_jsonb(a.permissions),
      'is_active', a.is_active
    )
    ELSE NULL
  END
  FROM public.user_roles r
  LEFT JOIN public.admin_access a ON a.user_id = r.user_id
  WHERE r.user_id = auth.uid()
  LIMIT 1;
$fn$;

REVOKE ALL ON FUNCTION public.current_admin_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_admin_access() TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Section checks on existing admin RPCs
-- ---------------------------------------------------------------------------
-- Rewrites the role check inside each function to has_admin_access(...).
-- Functions that were super-admin only (batches, student IDs) become open to
-- admins given that section.

DO $do$
DECLARE
  v_map CONSTANT JSONB := $map$
  {
    "admin_list_profiles": ["people"],
    "admin_save_profile": ["people"],
    "admin_delete_profile_signup": ["people"],
    "admin_profile_payload": ["people","submissions"],
    "admin_set_profile_photo": ["people","submissions"],
    "admin_pending_updates": ["dashboard","submissions"],
    "admin_list_submissions": ["submissions"],
    "admin_decide_submission": ["submissions"],
    "admin_delete_submission": ["submissions"],
    "create_company_for_submission": ["submissions","companies"],
    "admin_company_requests": ["dashboard","companies","submissions"],
    "admin_dismiss_company_request": ["companies","submissions"],
    "save_directory_company": ["companies","submissions"],
    "delete_directory_company": ["companies"],
    "save_directory_industry": ["catalog","companies"],
    "delete_directory_industry": ["catalog"],
    "save_directory_job_role": ["catalog","companies","submissions"],
    "delete_directory_job_role": ["catalog"],
    "upsert_batch": ["batches"],
    "preview_student_id_import": ["batches","roster"],
    "commit_student_id_import": ["batches","roster"],
    "delete_registry_student": ["batches","roster"],
    "update_registry_student": ["batches","roster"],
    "reset_student_id_claim": ["roster"],
    "list_activity_log": ["activities"]
  }
  $map$::JSONB;
  v_name TEXT;
  v_sections TEXT;
  v_fn RECORD;
  v_def TEXT;
  v_new TEXT;
BEGIN
  FOR v_name IN SELECT jsonb_object_keys(v_map) LOOP
    SELECT string_agg(quote_literal(s), ',')
      INTO v_sections
      FROM jsonb_array_elements_text(v_map -> v_name) s;

    FOR v_fn IN
      SELECT p.oid
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = v_name AND p.prokind = 'f'
    LOOP
      v_def := pg_get_functiondef(v_fn.oid);
      v_new := regexp_replace(
        v_def,
        '(public\.)?is_(admin_or_super|super_admin)\(\)',
        format('public.has_admin_access(ARRAY[%s]::TEXT[])', v_sections),
        'g'
      );
      IF v_new = v_def THEN
        RAISE EXCEPTION 'No role check found in %', v_name;
      END IF;
      EXECUTE v_new;
    END LOOP;
  END LOOP;
END;
$do$;

-- Roster screens read these tables directly.
DROP POLICY IF EXISTS "Super admins read student imports" ON public.student_id_imports;
DROP POLICY IF EXISTS "Admins read student imports" ON public.student_id_imports;
CREATE POLICY "Admins read student imports"
  ON public.student_id_imports
  FOR SELECT
  TO authenticated
  USING (public.has_admin_access(ARRAY['batches','roster']::TEXT[]));

DROP POLICY IF EXISTS "Super admins read claim attempts" ON public.student_id_claim_attempts;
DROP POLICY IF EXISTS "Admins read claim attempts" ON public.student_id_claim_attempts;
CREATE POLICY "Admins read claim attempts"
  ON public.student_id_claim_attempts
  FOR SELECT
  TO authenticated
  USING (public.has_admin_access(ARRAY['roster']::TEXT[]));

-- ---------------------------------------------------------------------------
-- 4. Admin management (super admin only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_clean_permissions(p_permissions TEXT[])
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT coalesce(array_agg(DISTINCT s ORDER BY s), '{}')
  FROM unnest(coalesce(p_permissions, '{}')) s
  WHERE s = ANY (ARRAY['dashboard','people','companies','catalog','batches','submissions','roster','activities','database']);
$fn$;

CREATE OR REPLACE FUNCTION public.admin_list_admins()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the Super Admin can manage admins';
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
        u.last_sign_in_at
      FROM public.admin_access a
      JOIN public.user_roles r ON r.user_id = a.user_id AND r.role = 'admin'
      JOIN auth.users u ON u.id = a.user_id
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
    jsonb_build_object('display_name', v_row.display_name, 'full_access', v_row.full_access, 'permissions', v_row.permissions)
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
    jsonb_build_object('display_name', v_before.display_name, 'full_access', v_before.full_access, 'permissions', v_before.permissions, 'is_active', v_before.is_active),
    jsonb_build_object('display_name', v_after.display_name, 'full_access', v_after.full_access, 'permissions', v_after.permissions, 'is_active', v_after.is_active)
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- Removes the admin role. The Edge Function then deletes the auth account.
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
    jsonb_build_object('display_name', v_before.display_name, 'full_access', v_before.full_access, 'permissions', v_before.permissions),
    NULL
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- Lets the Edge Function confirm a target is a removable admin before it
-- touches the auth account (never the super admin or an alumni account).
CREATE OR REPLACE FUNCTION public.admin_is_managed_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT public.is_super_admin() AND EXISTS (
    SELECT 1 FROM public.user_roles r
    JOIN public.admin_access a ON a.user_id = r.user_id
    WHERE r.user_id = p_user_id AND r.role = 'admin'
  );
$fn$;

REVOKE ALL ON FUNCTION public.admin_clean_permissions(TEXT[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_admins() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_register_admin(UUID, TEXT, BOOLEAN, TEXT[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_update_admin(UUID, TEXT, BOOLEAN, TEXT[], BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_remove_admin(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_is_managed_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_clean_permissions(TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_admins() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_register_admin(UUID, TEXT, BOOLEAN, TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_admin(UUID, TEXT, BOOLEAN, TEXT[], BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_is_managed_admin(UUID) TO authenticated;

-- Ends every session of an admin after a password reset. Service role only:
-- the manage-admin Edge Function calls it once the new password is set.
CREATE OR REPLACE FUNCTION public.admin_end_sessions(p_user_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  DELETE FROM auth.sessions
  WHERE user_id = p_user_id
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id AND role = 'admin');
$fn$;

REVOKE ALL ON FUNCTION public.admin_end_sessions(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_end_sessions(UUID) TO service_role;
