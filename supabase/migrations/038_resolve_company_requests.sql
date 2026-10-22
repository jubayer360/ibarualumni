-- ==============================================================================
-- Migration 038: Company requests clear themselves once the company exists
-- When an alumnus enters a company that is not in the catalog, a pending row
-- lands in reference_data_suggestions and the admin dashboard warns about it.
-- Adding that company linked the employment records but left the request
-- pending, so the warning never went away.
--
-- - The companies trigger now also approves matching pending requests.
-- - Requests that already match an active company are approved now.
-- - admin_company_requests skips any request whose company already exists.
-- - admin_dismiss_company_request lets an admin clear a request for good.
-- Safe to re-run.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.link_existing_employment_to_company()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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

    UPDATE public.reference_data_suggestions
    SET status = 'approved',
        resolved_company_id = NEW.id,
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        review_note = coalesce(review_note, 'Resolved when the company was added to the catalog'),
        updated_at = now()
    WHERE entity_type = 'company'
      AND status = 'pending'
      AND (
        public.normalize_entity_name(proposed_name) = NEW.normalized_name
        OR lower(btrim(proposed_name)) = lower(btrim(NEW.name))
        OR lower(btrim(proposed_name)) = NEW.slug
      );
  END IF;
  RETURN NEW;
END;
$$;

UPDATE public.reference_data_suggestions s
SET status = 'approved',
    resolved_company_id = c.id,
    reviewed_at = now(),
    review_note = coalesce(s.review_note, 'Resolved when the company was added to the catalog'),
    updated_at = now()
FROM public.companies c
WHERE s.entity_type = 'company'
  AND s.status = 'pending'
  AND c.is_active
  AND (
    public.normalize_entity_name(s.proposed_name) = c.normalized_name
    OR lower(btrim(s.proposed_name)) = lower(btrim(c.name))
    OR lower(btrim(s.proposed_name)) = c.slug
  );

CREATE OR REPLACE FUNCTION public.admin_company_requests()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read company requests';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id,
      'company_name', s.proposed_name,
      'profile_id', s.payload->>'profile_id',
      'person_name', s.payload->>'person_name',
      'source', s.payload->>'source',
      'created_at', s.created_at
    ) ORDER BY s.created_at DESC)
    FROM public.reference_data_suggestions s
    WHERE s.entity_type = 'company'
      AND s.status = 'pending'
      AND NOT EXISTS (
        SELECT 1 FROM public.companies c
        WHERE c.is_active
          AND (
            public.normalize_entity_name(s.proposed_name) = c.normalized_name
            OR lower(btrim(s.proposed_name)) = lower(btrim(c.name))
            OR lower(btrim(s.proposed_name)) = c.slug
          )
      )
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_dismiss_company_request(p_request_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can dismiss a company request';
  END IF;
  UPDATE public.reference_data_suggestions
  SET status = 'cancelled',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = coalesce(review_note, 'Dismissed by admin'),
      updated_at = now()
  WHERE id = p_request_id
    AND entity_type = 'company'
    AND status = 'pending';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_dismiss_company_request(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_dismiss_company_request(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
