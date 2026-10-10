-- Admin edits for sectors (industries) and job roles.
-- Direct table writes stay revoked. Safe to re-run.

CREATE OR REPLACE FUNCTION public.save_directory_industry(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
  v_existing UUID;
  v_name TEXT;
  v_slug TEXT;
  v_description TEXT;
  v_active BOOLEAN;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can save a sector';
  END IF;

  v_name := btrim(coalesce(p_payload->>'name', ''));
  IF v_name = '' THEN
    RAISE EXCEPTION 'Sector name is required';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(
    lower(btrim(coalesce(nullif(p_payload->>'slug', ''), v_name))),
    '[^a-z0-9]+',
    '-',
    'g'
  ));
  IF v_slug = '' THEN
    RAISE EXCEPTION 'Sector slug is required';
  END IF;

  v_description := nullif(btrim(coalesce(p_payload->>'description', '')), '');
  v_active := coalesce((p_payload->>'is_active')::boolean, true);

  IF coalesce(p_payload->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_id := (p_payload->>'id')::uuid;
  END IF;

  IF v_id IS NOT NULL THEN
    SELECT id INTO v_existing FROM public.industries WHERE id = v_id;
    IF v_existing IS NULL THEN
      RAISE EXCEPTION 'Sector was not found';
    END IF;
    IF EXISTS (SELECT 1 FROM public.industries WHERE slug = v_slug AND id <> v_existing) THEN
      RAISE EXCEPTION 'A sector with this slug already exists';
    END IF;
    UPDATE public.industries
    SET name = v_name,
        slug = v_slug,
        description = v_description,
        is_active = v_active,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = v_existing;
  ELSE
    SELECT id INTO v_existing FROM public.industries WHERE slug = v_slug;
    IF v_existing IS NULL THEN
      INSERT INTO public.industries (name, slug, description, is_active, created_by)
      VALUES (v_name, v_slug, v_description, v_active, auth.uid())
      RETURNING id INTO v_existing;
    ELSE
      UPDATE public.industries
      SET name = v_name,
          description = v_description,
          is_active = v_active,
          updated_by = auth.uid(),
          updated_at = now()
      WHERE id = v_existing;
    END IF;
  END IF;

  PERFORM public.write_audit_log(
    'SECTOR_SAVED', 'industries', v_existing, NULL, NULL,
    NULL, jsonb_build_object('name', v_name, 'slug', v_slug)
  );

  RETURN (
    SELECT jsonb_build_object(
      'success', true,
      'id', i.id,
      'name', i.name,
      'slug', i.slug,
      'description', i.description,
      'is_active', i.is_active
    )
    FROM public.industries i
    WHERE i.id = v_existing
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.save_directory_job_role(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
  v_existing UUID;
  v_name TEXT;
  v_norm TEXT;
  v_slug TEXT;
  v_description TEXT;
  v_active BOOLEAN;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can save a role';
  END IF;

  v_name := btrim(coalesce(p_payload->>'name', ''));
  v_norm := public.normalize_entity_name(v_name);
  IF v_norm IS NULL THEN
    RAISE EXCEPTION 'Role name is required';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(
    lower(btrim(coalesce(nullif(p_payload->>'slug', ''), v_norm))),
    '[^a-z0-9]+',
    '-',
    'g'
  ));
  IF v_slug = '' THEN
    RAISE EXCEPTION 'Role slug is required';
  END IF;

  v_description := nullif(btrim(coalesce(p_payload->>'description', '')), '');
  v_active := coalesce((p_payload->>'is_active')::boolean, true);

  IF coalesce(p_payload->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_id := (p_payload->>'id')::uuid;
  END IF;

  IF v_id IS NOT NULL THEN
    SELECT id INTO v_existing FROM public.job_roles WHERE id = v_id;
    IF v_existing IS NULL THEN
      RAISE EXCEPTION 'Role was not found';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.job_roles
      WHERE id <> v_existing AND (slug = v_slug OR normalized_name = v_norm)
    ) THEN
      RAISE EXCEPTION 'A role with this name or slug already exists';
    END IF;
    UPDATE public.job_roles
    SET name = v_name,
        normalized_name = v_norm,
        slug = v_slug,
        description = v_description,
        is_active = v_active,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = v_existing;
  ELSE
    SELECT id INTO v_existing FROM public.job_roles WHERE normalized_name = v_norm OR slug = v_slug LIMIT 1;
    IF v_existing IS NULL THEN
      INSERT INTO public.job_roles (name, normalized_name, slug, description, is_active, created_by)
      VALUES (v_name, v_norm, v_slug, v_description, v_active, auth.uid())
      RETURNING id INTO v_existing;
    ELSE
      UPDATE public.job_roles
      SET name = v_name,
          normalized_name = v_norm,
          slug = v_slug,
          description = v_description,
          is_active = v_active,
          updated_by = auth.uid(),
          updated_at = now()
      WHERE id = v_existing;
    END IF;
  END IF;

  PERFORM public.write_audit_log(
    'ROLE_SAVED', 'job_roles', v_existing, NULL, NULL,
    NULL, jsonb_build_object('name', v_name, 'slug', v_slug)
  );

  RETURN (
    SELECT jsonb_build_object(
      'success', true,
      'id', r.id,
      'name', r.name,
      'slug', r.slug,
      'description', r.description,
      'is_active', r.is_active
    )
    FROM public.job_roles r
    WHERE r.id = v_existing
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.save_directory_industry(JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_directory_job_role(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_directory_industry(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_directory_job_role(JSONB) TO authenticated;

NOTIFY pgrst, 'reload schema';
