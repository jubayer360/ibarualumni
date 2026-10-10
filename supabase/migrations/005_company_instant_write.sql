-- Company creates, edits, and deletes from the admin app.
-- Direct table writes stay revoked. A signed-in admin calls these functions instead.
-- Safe to re-run.

CREATE OR REPLACE FUNCTION public.save_directory_company(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
  v_industry UUID;
  v_existing UUID;
  v_name TEXT;
  v_norm TEXT;
  v_slug TEXT;
  v_active BOOLEAN;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can save a company';
  END IF;

  v_name := btrim(coalesce(p_payload->>'name', ''));
  v_norm := public.normalize_entity_name(v_name);
  IF v_norm IS NULL THEN
    RAISE EXCEPTION 'Company name is required';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(
    lower(btrim(coalesce(nullif(p_payload->>'slug', ''), v_norm))),
    '[^a-z0-9]+',
    '-',
    'g'
  ));
  IF v_slug IS NULL OR v_slug = '' THEN
    RAISE EXCEPTION 'Company slug is required';
  END IF;

  v_active := coalesce((p_payload->>'is_active')::boolean, true);

  IF coalesce(p_payload->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_id := (p_payload->>'id')::uuid;
  END IF;
  IF coalesce(p_payload->>'industry_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_industry := (p_payload->>'industry_id')::uuid;
    IF NOT EXISTS (SELECT 1 FROM public.industries WHERE id = v_industry) THEN
      v_industry := NULL;
    END IF;
  END IF;

  IF v_id IS NOT NULL THEN
    SELECT id INTO v_existing FROM public.companies WHERE id = v_id;
  END IF;
  IF v_existing IS NULL THEN
    SELECT id INTO v_existing FROM public.companies WHERE normalized_name = v_norm;
  END IF;
  IF v_existing IS NULL THEN
    SELECT id INTO v_existing FROM public.companies WHERE slug = v_slug;
  END IF;

  IF v_existing IS NULL THEN
    INSERT INTO public.companies (
      id, name, normalized_name, slug, website_url, logo_path, industry_id,
      description, headquarters, is_active, created_by
    ) VALUES (
      coalesce(v_id, gen_random_uuid()),
      v_name,
      v_norm,
      v_slug,
      nullif(btrim(coalesce(p_payload->>'website_url', '')), ''),
      nullif(p_payload->>'logo_path', ''),
      v_industry,
      nullif(btrim(coalesce(p_payload->>'description', '')), ''),
      nullif(btrim(coalesce(p_payload->>'headquarters', '')), ''),
      v_active,
      auth.uid()
    )
    RETURNING id INTO v_existing;
  ELSE
    UPDATE public.companies
    SET name = v_name,
        normalized_name = v_norm,
        slug = v_slug,
        website_url = nullif(btrim(coalesce(p_payload->>'website_url', '')), ''),
        logo_path = nullif(p_payload->>'logo_path', ''),
        industry_id = coalesce(v_industry, industry_id),
        description = nullif(btrim(coalesce(p_payload->>'description', '')), ''),
        headquarters = nullif(btrim(coalesce(p_payload->>'headquarters', '')), ''),
        is_active = v_active,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = v_existing;
  END IF;

  PERFORM public.write_audit_log(
    'COMPANY_SAVED', 'companies', v_existing, NULL, NULL,
    NULL, jsonb_build_object('name', v_name, 'slug', v_slug)
  );

  RETURN (
    SELECT jsonb_build_object(
      'success', true,
      'id', c.id,
      'slug', c.slug,
      'name', c.name
    )
    FROM public.companies c
    WHERE c.id = v_existing
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.delete_directory_company(p_id UUID, p_slug TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_id UUID;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a company';
  END IF;

  SELECT id INTO v_id
  FROM public.companies
  WHERE (p_id IS NOT NULL AND id = p_id)
     OR (p_slug IS NOT NULL AND btrim(p_slug) <> '' AND slug = btrim(p_slug))
  LIMIT 1;

  IF v_id IS NULL THEN
    RETURN jsonb_build_object('success', true, 'deleted', false);
  END IF;

  DELETE FROM public.companies WHERE id = v_id;

  PERFORM public.write_audit_log(
    'COMPANY_DELETED', 'companies', v_id, NULL, NULL,
    NULL, jsonb_build_object('slug', p_slug)
  );

  RETURN jsonb_build_object('success', true, 'deleted', true, 'id', v_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.save_directory_company(JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_directory_company(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_directory_company(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_directory_company(UUID, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
