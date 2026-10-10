-- Admin delete for sectors (industries) and job roles.
-- A sector delete clears company.industry_id. A role delete is refused
-- while an employment record or suggestion still points at it.
-- Safe to re-run.

CREATE OR REPLACE FUNCTION public.delete_directory_industry(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a sector';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Sector was not found';
  END IF;

  SELECT name INTO v_name FROM public.industries WHERE id = p_id;
  IF v_name IS NULL THEN
    RETURN jsonb_build_object('success', true, 'deleted', false);
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.reference_data_suggestions
    WHERE resolved_industry_id = p_id
  ) THEN
    RAISE EXCEPTION 'This sector is still attached to a reference suggestion';
  END IF;

  UPDATE public.companies
  SET industry_id = NULL, updated_by = auth.uid(), updated_at = now()
  WHERE industry_id = p_id;

  DELETE FROM public.industries WHERE id = p_id;

  PERFORM public.write_audit_log(
    'SECTOR_DELETED', 'industries', p_id, NULL, NULL,
    NULL, jsonb_build_object('name', v_name)
  );

  RETURN jsonb_build_object('success', true, 'deleted', true, 'id', p_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.delete_directory_job_role(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a role';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Role was not found';
  END IF;

  SELECT name INTO v_name FROM public.job_roles WHERE id = p_id;
  IF v_name IS NULL THEN
    RETURN jsonb_build_object('success', true, 'deleted', false);
  END IF;

  IF EXISTS (SELECT 1 FROM public.employment_records WHERE job_role_id = p_id) THEN
    RAISE EXCEPTION 'This role is still used by an employment record';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.reference_data_suggestions
    WHERE resolved_job_role_id = p_id
  ) THEN
    RAISE EXCEPTION 'This role is still attached to a reference suggestion';
  END IF;

  DELETE FROM public.job_roles WHERE id = p_id;

  PERFORM public.write_audit_log(
    'ROLE_DELETED', 'job_roles', p_id, NULL, NULL,
    NULL, jsonb_build_object('name', v_name)
  );

  RETURN jsonb_build_object('success', true, 'deleted', true, 'id', p_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.delete_directory_industry(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_directory_job_role(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_directory_industry(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_directory_job_role(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
