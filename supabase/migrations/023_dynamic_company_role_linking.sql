-- ==============================================================================
-- Migration 023: Dynamic Automatic Company and Job Role Linking
-- Ensures all employment records automatically bind to canonical companies
-- and job roles, keeping Analytics and Directories fully dynamic and wired.
-- ==============================================================================

-- 1. Function to auto-link company_id and job_role_id before insert/update on employment_records
CREATE OR REPLACE FUNCTION public.sync_employment_company_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  -- Auto-link company_id if not explicitly provided
  IF NEW.company_id IS NULL AND nullif(btrim(coalesce(NEW.custom_company_name, '')), '') IS NOT NULL THEN
    SELECT id INTO NEW.company_id
    FROM public.companies
    WHERE is_active AND (
      normalized_name = public.normalize_entity_name(NEW.custom_company_name)
      OR lower(btrim(name)) = lower(btrim(NEW.custom_company_name))
      OR slug = lower(btrim(NEW.custom_company_name))
    )
    LIMIT 1;
  END IF;

  -- Auto-link job_role_id if not explicitly provided
  IF NEW.job_role_id IS NULL AND nullif(btrim(coalesce(NEW.custom_job_title, '')), '') IS NOT NULL THEN
    SELECT id INTO NEW.job_role_id
    FROM public.job_roles
    WHERE is_active AND (
      normalized_name = public.normalize_entity_name(NEW.custom_job_title)
      OR lower(btrim(name)) = lower(btrim(NEW.custom_job_title))
      OR slug = lower(btrim(NEW.custom_job_title))
    )
    LIMIT 1;
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_sync_employment_company_link ON public.employment_records;
CREATE TRIGGER trg_sync_employment_company_link
  BEFORE INSERT OR UPDATE ON public.employment_records
  FOR EACH ROW EXECUTE FUNCTION public.sync_employment_company_link();

-- 2. When a company is added or updated, retroactively link any unlinked employment records
CREATE OR REPLACE FUNCTION public.link_existing_employment_to_company()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.is_active THEN
    UPDATE public.employment_records
    SET company_id = NEW.id
    WHERE company_id IS NULL
      AND (
        public.normalize_entity_name(custom_company_name) = NEW.normalized_name
        OR lower(btrim(custom_company_name)) = lower(btrim(NEW.name))
        OR lower(btrim(custom_company_name)) = NEW.slug
      );
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_link_existing_employment_to_company ON public.companies;
CREATE TRIGGER trg_link_existing_employment_to_company
  AFTER INSERT OR UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.link_existing_employment_to_company();

-- 3. When a job role is added or updated, retroactively link any unlinked employment records
CREATE OR REPLACE FUNCTION public.link_existing_employment_to_job_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.is_active THEN
    UPDATE public.employment_records
    SET job_role_id = NEW.id
    WHERE job_role_id IS NULL
      AND (
        public.normalize_entity_name(custom_job_title) = NEW.normalized_name
        OR lower(btrim(custom_job_title)) = lower(btrim(NEW.name))
        OR lower(btrim(custom_job_title)) = NEW.slug
      );
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_link_existing_employment_to_job_role ON public.job_roles;
CREATE TRIGGER trg_link_existing_employment_to_job_role
  AFTER INSERT OR UPDATE ON public.job_roles
  FOR EACH ROW EXECUTE FUNCTION public.link_existing_employment_to_job_role();

-- 4. Update replace_submitted_roles to resolve companies and roles automatically
CREATE OR REPLACE FUNCTION public.replace_submitted_roles(p_profile_id UUID, p_employment JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_item JSONB;
  v_index INTEGER := 0;
  v_type TEXT;
  v_type_id UUID;
  v_start DATE;
  v_end DATE;
  v_current BOOLEAN;
  v_comp_id UUID;
  v_role_id UUID;
BEGIN
  DELETE FROM public.employment_records WHERE profile_id = p_profile_id;
  IF p_employment IS NULL OR jsonb_typeof(p_employment) <> 'array' THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_employment)
  LOOP
    IF nullif(btrim(coalesce(v_item->>'organization_name', '')), '') IS NULL
       OR nullif(btrim(coalesce(v_item->>'job_title', '')), '') IS NULL THEN
      CONTINUE;
    END IF;

    v_type := replace(lower(btrim(coalesce(v_item->>'employment_type', ''))), '_', '-');
    IF v_type IN ('self-employed', 'freelance') THEN
      v_type := 'founder';
    END IF;
    SELECT id INTO v_type_id FROM public.employment_types WHERE slug = v_type AND is_active;

    v_current := coalesce((v_item->>'is_current')::boolean, false);
    v_start := NULL;
    v_end := NULL;
    IF coalesce(v_item->>'start_year', '') ~ '^[0-9]{4}$' THEN
      v_start := (v_item->>'start_year' || '-01-01')::date;
    END IF;
    IF NOT v_current AND coalesce(v_item->>'end_year', '') ~ '^[0-9]{4}$' THEN
      v_end := (v_item->>'end_year' || '-01-01')::date;
    END IF;

    -- Look up canonical company by id, or by name / normalized_name / slug
    v_comp_id := public.safe_uuid(v_item->>'company_id');
    IF v_comp_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.companies WHERE id = v_comp_id AND is_active) THEN
      SELECT id INTO v_comp_id FROM public.companies
      WHERE is_active AND (
        normalized_name = public.normalize_entity_name(v_item->>'organization_name')
        OR lower(btrim(name)) = lower(btrim(v_item->>'organization_name'))
        OR slug = lower(btrim(v_item->>'organization_name'))
      )
      LIMIT 1;
    END IF;

    -- Look up canonical job role by id, or by name / normalized_name / slug
    v_role_id := public.safe_uuid(v_item->>'job_role_id');
    IF v_role_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.job_roles WHERE id = v_role_id AND is_active) THEN
      SELECT id INTO v_role_id FROM public.job_roles
      WHERE is_active AND (
        normalized_name = public.normalize_entity_name(v_item->>'job_title')
        OR lower(btrim(name)) = lower(btrim(v_item->>'job_title'))
        OR slug = lower(btrim(v_item->>'job_title'))
      )
      LIMIT 1;
    END IF;

    INSERT INTO public.employment_records (
      profile_id, company_id, job_role_id, employment_type_id, custom_company_name, custom_job_title,
      start_date, end_date, is_current, canonical_exception, exception_reason, sort_order
    ) VALUES (
      p_profile_id, v_comp_id, v_role_id, v_type_id, btrim(v_item->>'organization_name'), btrim(v_item->>'job_title'),
      v_start, CASE WHEN v_current THEN NULL ELSE v_end END, v_current,
      (v_comp_id IS NULL OR v_role_id IS NULL),
      CASE WHEN (v_comp_id IS NULL OR v_role_id IS NULL) THEN 'Submitted by the person. Company and/or title are not catalogued yet.' ELSE NULL END,
      v_index
    );
    v_index := v_index + 1;
  END LOOP;
END;
$fn$;

-- 5. Run immediate sync on existing records
UPDATE public.employment_records er
SET company_id = c.id
FROM public.companies c
WHERE er.company_id IS NULL
  AND c.is_active
  AND (
    public.normalize_entity_name(er.custom_company_name) = c.normalized_name
    OR lower(btrim(er.custom_company_name)) = lower(btrim(c.name))
    OR lower(btrim(er.custom_company_name)) = c.slug
  );

UPDATE public.employment_records er
SET job_role_id = jr.id
FROM public.job_roles jr
WHERE er.job_role_id IS NULL
  AND jr.is_active
  AND (
    public.normalize_entity_name(er.custom_job_title) = jr.normalized_name
    OR lower(btrim(er.custom_job_title)) = lower(btrim(jr.name))
    OR lower(btrim(er.custom_job_title)) = jr.slug
  );

NOTIFY pgrst, 'reload schema';
