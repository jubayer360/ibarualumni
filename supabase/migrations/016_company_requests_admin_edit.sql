-- A company typed during onboarding, and not already in the directory,
-- becomes a pending request every admin can see. Admins can edit any profile.

CREATE OR REPLACE FUNCTION public.notify_unknown_company()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT;
  v_normalized TEXT;
  v_person TEXT;
  v_source TEXT;
BEGIN
  IF TG_TABLE_NAME = 'employment_records' THEN
    v_name := nullif(btrim(coalesce(NEW.custom_company_name, '')), '');
    v_source := 'experience';
  ELSE
    v_name := nullif(btrim(coalesce(NEW.company_name, '')), '');
    v_source := 'achievement';
  END IF;
  IF v_name IS NULL THEN
    RETURN NEW;
  END IF;

  v_normalized := public.normalize_entity_name(v_name);
  IF v_normalized IS NULL THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.companies
    WHERE normalized_name = v_normalized AND is_active
  ) THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.reference_data_suggestions
    WHERE entity_type = 'company'
      AND normalized_name = v_normalized
      AND status = 'pending'
  ) THEN
    RETURN NEW;
  END IF;

  SELECT full_name INTO v_person FROM public.alumni_profiles WHERE id = NEW.profile_id;

  INSERT INTO public.reference_data_suggestions (
    entity_type, proposed_name, normalized_name, payload, status
  ) VALUES (
    'company',
    v_name,
    v_normalized,
    jsonb_build_object(
      'profile_id', NEW.profile_id,
      'person_name', v_person,
      'source', v_source
    ),
    'pending'
  );

  PERFORM public.write_audit_log(
    'COMPANY_DATA_REQUESTED',
    'companies',
    NULL,
    NEW.profile_id,
    NULL,
    NULL,
    jsonb_build_object(
      'company_name', v_name,
      'person_name', v_person,
      'source', v_source,
      'message', 'Add company data for ' || v_name || coalesce(' (' || v_person || ')', '')
    )
  );

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS employment_unknown_company ON public.employment_records;
CREATE TRIGGER employment_unknown_company
  AFTER INSERT ON public.employment_records
  FOR EACH ROW EXECUTE FUNCTION public.notify_unknown_company();

DROP TRIGGER IF EXISTS achievement_unknown_company ON public.achievements;
CREATE TRIGGER achievement_unknown_company
  AFTER INSERT ON public.achievements
  FOR EACH ROW EXECUTE FUNCTION public.notify_unknown_company();

CREATE OR REPLACE FUNCTION public.admin_company_requests()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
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
    WHERE s.entity_type = 'company' AND s.status = 'pending'
  ), '[]'::jsonb);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_list_profiles()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can list profiles';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', p.id,
      'full_name', p.full_name,
      'phone', p.phone_local,
      'batch_name', b.display_name,
      'publication_status', p.publication_status,
      'student_id', r.student_id,
      'updated_at', p.updated_at
    ) ORDER BY p.updated_at DESC)
    FROM public.alumni_profiles p
    LEFT JOIN public.batches b ON b.id = p.batch_id
    LEFT JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
    WHERE p.profile_state = 'active'
  ), '[]'::jsonb);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_profile_payload(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read a profile';
  END IF;
  RETURN public.profile_payload(p_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_save_profile(
  p_profile_id UUID,
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can edit a profile';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.alumni_profiles WHERE id = p_profile_id) THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  UPDATE public.alumni_profiles
  SET full_name = v_name,
      preferred_name = v_name,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      graduation_year = v_year,
      headline = nullif(btrim(coalesce(p_headline, '')), ''),
      bio = nullif(btrim(coalesce(p_bio, '')), ''),
      contact_email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
      phone_local = v_phone,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_profile_id;

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id,
      normalized_phone = v_phone,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE claimed_profile_id = p_profile_id;

  PERFORM public.replace_submitted_roles(p_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(p_profile_id, p_achievements);

  PERFORM public.write_audit_log(
    'PROFILE_EDITED_BY_ADMIN', 'alumni_profiles', p_profile_id, p_profile_id, NULL,
    NULL, jsonb_build_object('full_name', v_name)
  );

  RETURN public.profile_payload(p_profile_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_unknown_company() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_company_requests() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_list_profiles() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_profile_payload(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_company_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_profiles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_profile_payload(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_profile(UUID, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) TO authenticated;

NOTIFY pgrst, 'reload schema';
