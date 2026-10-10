-- Workflow functions, directory projection, grants, and policies.

CREATE OR REPLACE FUNCTION public.upsert_job_role(
  p_name TEXT,
  p_reason TEXT,
  p_id UUID DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_norm TEXT;
  v_existing UUID;
  v_slug TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can manage job roles';
  END IF;
  IF p_is_active IS NOT TRUE AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can deactivate a job role';
  END IF;
  v_reason := public.require_reason(p_reason);
  v_norm := public.normalize_entity_name(p_name);
  IF v_norm IS NULL THEN
    RAISE EXCEPTION 'Job role name is required';
  END IF;

  IF p_id IS NOT NULL THEN
    UPDATE public.job_roles
    SET name = btrim(p_name), normalized_name = v_norm, is_active = p_is_active, updated_by = auth.uid(), updated_at = now()
    WHERE id = p_id
    RETURNING id INTO v_existing;
    IF v_existing IS NULL THEN
      RAISE EXCEPTION 'Job role was not found';
    END IF;
  ELSE
    SELECT id INTO v_existing FROM public.job_roles WHERE normalized_name = v_norm;
    IF v_existing IS NULL THEN
      v_slug := trim(both '-' FROM regexp_replace(v_norm, '[^a-z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
      INSERT INTO public.job_roles (name, normalized_name, slug, is_active, created_by)
      VALUES (btrim(p_name), v_norm, v_slug, coalesce(p_is_active, true), auth.uid())
      RETURNING id INTO v_existing;
    END IF;
  END IF;

  PERFORM public.write_audit_log(
    'JOB_ROLE_UPSERTED', 'job_roles', v_existing, NULL, NULL,
    NULL, jsonb_build_object('name', btrim(p_name), 'active', p_is_active, 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'job_role_id', v_existing, 'normalized_name', v_norm);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.submit_alumni_data(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_role TEXT;
  v_phone TEXT;
  v_company_id UUID;
  v_company_name TEXT;
  v_norm TEXT;
  v_submission_id UUID;
  v_version_id UUID;
  v_type TEXT;
  v_source TEXT;
  v_batch_id UUID;
BEGIN
  IF octet_length(coalesce(p_payload, '{}'::jsonb)::text) > 200000 THEN
    RAISE EXCEPTION 'Payload is too large';
  END IF;

  v_role := public.current_user_role();
  IF auth.uid() IS NULL OR v_role IS NULL OR v_role NOT IN ('viewer', 'alumni', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'Sign in before submitting alumni data';
  END IF;

  v_phone := public.normalize_phone_number(p_payload->>'submitter_phone');
  IF coalesce(p_payload->>'submitter_phone', '') <> '' AND v_phone IS NULL THEN
    RAISE EXCEPTION 'Invalid phone number';
  END IF;

  v_source := CASE v_role
    WHEN 'alumni' THEN 'alumni_self_submission'
    WHEN 'admin' THEN 'admin_entry'
    WHEN 'super_admin' THEN 'super_admin_entry'
    ELSE 'viewer_submission'
  END;

  v_type := CASE
    WHEN p_payload->>'submission_type' IN (
      'new_profile', 'profile_update', 'employment_update', 'activity_update',
      'education_update', 'reference_suggestion', 'other'
    ) THEN p_payload->>'submission_type'
    ELSE 'new_profile'
  END;

  v_company_name := nullif(btrim(coalesce(p_payload #>> '{submission_data,current_company}', '')), '');
  v_norm := public.normalize_entity_name(v_company_name);
  IF v_norm IS NOT NULL THEN
    SELECT id INTO v_company_id
    FROM public.companies
    WHERE normalized_name = v_norm OR public.normalize_entity_name(name) = v_norm
    LIMIT 1;
  END IF;

  BEGIN
    v_batch_id := public.resolve_batch_id(p_payload);
  EXCEPTION WHEN OTHERS THEN
    RAISE;
  END;

  INSERT INTO public.submissions (
    submission_type, status, submitted_by, submitted_as_role, source_type,
    summary, normalized_phone, current_company_id, current_version, submitted_at
  ) VALUES (
    v_type, 'pending', auth.uid(), v_role, v_source,
    p_payload->>'submitter_name', v_phone, v_company_id, 1, now()
  )
  RETURNING id INTO v_submission_id;

  INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
  VALUES (
    v_submission_id,
    1,
    p_payload || jsonb_build_object(
      'contract_version', 1,
      'normalized_phone', v_phone,
      'batch_id', v_batch_id,
      'source_type', v_source,
      'submission_data',
      coalesce(p_payload->'submission_data', '{}'::jsonb) || jsonb_build_object('current_company_id', v_company_id)
    ),
    auth.uid()
  )
  RETURNING id INTO v_version_id;

  PERFORM public.write_audit_log(
    'SUBMISSION_CREATED', 'submissions', v_submission_id, NULL, v_submission_id,
    NULL, jsonb_build_object('submitter_name', p_payload->>'submitter_name', 'role', v_role, 'source_type', v_source)
  );

  RETURN jsonb_build_object('success', true, 'submission_id', v_submission_id, 'version_id', v_version_id, 'status', 'pending', 'current_version', 1);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.create_company_for_submission(
  p_submission_id UUID,
  p_name TEXT,
  p_industry_id UUID,
  p_city TEXT,
  p_website TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_company_id UUID;
  v_norm TEXT;
  v_slug TEXT;
  v_payload JSONB;
  v_version INTEGER;
  v_status TEXT := 'created';
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can create a company during review';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.submissions WHERE id = p_submission_id AND status IN ('pending', 'in_review', 'draft')) THEN
    RAISE EXCEPTION 'Pending submission not found';
  END IF;

  v_norm := public.normalize_entity_name(p_name);
  IF v_norm IS NULL THEN
    RAISE EXCEPTION 'Company name is required';
  END IF;

  SELECT id INTO v_company_id FROM public.companies WHERE normalized_name = v_norm;
  IF v_company_id IS NOT NULL THEN
    v_status := 'existing';
  ELSE
    v_slug := trim(both '-' FROM regexp_replace(v_norm, '[^a-z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
    INSERT INTO public.companies (name, normalized_name, slug, industry_id, headquarters, website_url, is_active, created_by)
    VALUES (btrim(p_name), v_norm, v_slug, p_industry_id, nullif(btrim(coalesce(p_city, '')), ''), nullif(btrim(coalesce(p_website, '')), ''), true, auth.uid())
    RETURNING id INTO v_company_id;
  END IF;

  SELECT payload, version_number INTO v_payload, v_version
  FROM public.submission_versions
  WHERE submission_id = p_submission_id
  ORDER BY version_number DESC
  LIMIT 1
  FOR UPDATE;

  v_payload := jsonb_set(coalesce(v_payload, '{}'::jsonb), '{submission_data,current_company_id}', to_jsonb(v_company_id::text), true);
  v_payload := jsonb_set(v_payload, '{submission_data,current_company}', to_jsonb(btrim(p_name)), true);

  INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
  VALUES (p_submission_id, coalesce(v_version, 0) + 1, v_payload, auth.uid());

  UPDATE public.submissions
  SET current_company_id = v_company_id,
      current_version = coalesce(v_version, 0) + 1,
      updated_at = now()
  WHERE id = p_submission_id;

  PERFORM public.write_audit_log(
    'SUBMISSION_COMPANY_RESOLVED', 'companies', v_company_id, NULL, p_submission_id,
    NULL, jsonb_build_object('company_id', v_company_id, 'company_name', btrim(p_name), 'status', v_status)
  );

  RETURN jsonb_build_object('success', true, 'company_id', v_company_id, 'status', v_status);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.apply_submission_snapshot(
  p_profile_id UUID,
  p_payload JSONB,
  p_batch_id UUID,
  p_program_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile JSONB;
  v_item JSONB;
  v_full_name TEXT;
  v_phone TEXT;
  v_photo TEXT;
  v_company_id UUID;
  v_role_id UUID;
  v_existing UUID;
  v_exception BOOLEAN;
  v_is_current BOOLEAN;
  v_start DATE;
  v_end DATE;
  v_start_year INTEGER;
  v_end_year INTEGER;
  v_reg_batch UUID;
  v_reg_program UUID;
  v_batch_id UUID;
  v_program_id UUID;
  v_keep UUID[];
BEGIN
  IF octet_length(p_payload::text) > 200000 THEN
    RAISE EXCEPTION 'Payload is too large';
  END IF;

  v_profile := coalesce(p_payload->'profile', '{}'::jsonb);
  v_full_name := nullif(btrim(coalesce(v_profile->>'full_name', p_payload->>'submitter_name', '')), '');
  IF v_full_name IS NULL THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;

  SELECT r.batch_id, r.program_id INTO v_reg_batch, v_reg_program
  FROM public.alumni_profiles p
  JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
  WHERE p.id = p_profile_id;

  v_batch_id := p_batch_id;
  v_program_id := p_program_id;
  IF v_reg_batch IS NOT NULL THEN
    v_batch_id := v_reg_batch;
    v_program_id := v_reg_program;
  END IF;

  IF v_batch_id IS NULL OR v_program_id IS NULL THEN
    RAISE EXCEPTION 'Batch must be a batch_id or batch_number';
  END IF;

  IF v_profile ? 'phone_local' OR p_payload ? 'submitter_phone' OR p_payload ? 'normalized_phone' THEN
    v_phone := public.normalize_phone_number(coalesce(v_profile->>'phone_local', p_payload->>'normalized_phone', p_payload->>'submitter_phone'));
    IF coalesce(v_profile->>'phone_local', p_payload->>'submitter_phone', '') <> '' AND v_phone IS NULL THEN
      RAISE EXCEPTION 'Invalid phone number';
    END IF;
  ELSE
    SELECT phone_local INTO v_phone FROM public.alumni_profiles WHERE id = p_profile_id;
  END IF;

  v_photo := nullif(btrim(coalesce(v_profile->>'profile_photo_path', '')), '');
  IF v_photo IS NOT NULL AND (v_photo ~ '\.\.|\\|://' OR v_photo !~ '^[A-Za-z0-9][A-Za-z0-9/_.-]{0,240}$') THEN
    RAISE EXCEPTION 'Invalid photo path';
  END IF;

  UPDATE public.alumni_profiles
  SET
    full_name = v_full_name,
    preferred_name = CASE WHEN v_profile ? 'preferred_name' THEN nullif(btrim(v_profile->>'preferred_name'), '') ELSE preferred_name END,
    bio = CASE WHEN v_profile ? 'bio' THEN nullif(v_profile->>'bio', '') ELSE bio END,
    division = CASE WHEN v_profile ? 'division' THEN nullif(btrim(v_profile->>'division'), '') ELSE division END,
    district = CASE WHEN v_profile ? 'district' THEN nullif(btrim(v_profile->>'district'), '') ELSE district END,
    upazila = CASE WHEN v_profile ? 'upazila' THEN nullif(btrim(v_profile->>'upazila'), '') ELSE upazila END,
    union_name = CASE WHEN v_profile ? 'union_name' THEN nullif(btrim(v_profile->>'union_name'), '') ELSE union_name END,
    contact_email = CASE
      WHEN v_profile ? 'contact_email' THEN nullif(lower(btrim(v_profile->>'contact_email')), '')
      WHEN p_payload ? 'submitter_email' THEN nullif(lower(btrim(p_payload->>'submitter_email')), '')
      ELSE contact_email
    END,
    phone_local = CASE
      WHEN v_profile ? 'phone_local' OR p_payload ? 'submitter_phone' OR p_payload ? 'normalized_phone' THEN v_phone
      ELSE phone_local
    END,
    profile_photo_path = coalesce(v_photo, profile_photo_path),
    academic_status = CASE WHEN v_profile ? 'academic_status' THEN nullif(btrim(v_profile->>'academic_status'), '') ELSE academic_status END,
    career_status = CASE WHEN v_profile ? 'career_status' THEN nullif(btrim(v_profile->>'career_status'), '') ELSE career_status END,
    share_contact_email = CASE
      WHEN v_profile ? 'share_contact_email' THEN lower(v_profile->>'share_contact_email') IN ('true', 't', '1')
      ELSE share_contact_email
    END,
    share_phone = CASE
      WHEN v_profile ? 'share_phone' THEN lower(v_profile->>'share_phone') IN ('true', 't', '1')
      ELSE share_phone
    END,
    batch_id = v_batch_id,
    program_id = v_program_id,
    updated_by = auth.uid(),
    updated_at = now()
  WHERE id = p_profile_id;

  IF p_payload ? 'employment' THEN
    IF jsonb_typeof(p_payload->'employment') <> 'array' OR jsonb_array_length(p_payload->'employment') > 50 THEN
      RAISE EXCEPTION 'employment must be an array of at most 50 rows';
    END IF;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'employment')
    LOOP
      v_company_id := public.safe_uuid(v_item->>'company_id');
      v_role_id := public.safe_uuid(v_item->>'job_role_id');
      v_exception := lower(coalesce(v_item->>'canonical_exception', 'false')) IN ('true', 't', '1');
      IF v_exception AND NOT public.is_super_admin() THEN
        RAISE EXCEPTION 'Only a Super Admin can approve a canonical exception';
      END IF;
      IF (v_company_id IS NULL OR v_role_id IS NULL) AND NOT v_exception THEN
        RAISE EXCEPTION 'Unresolved company or job role';
      END IF;
      IF v_exception AND nullif(btrim(coalesce(v_item->>'exception_reason', '')), '') IS NULL THEN
        RAISE EXCEPTION 'A canonical exception requires a reason';
      END IF;
      IF v_company_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.companies WHERE id = v_company_id AND is_active) THEN
        RAISE EXCEPTION 'Unresolved company';
      END IF;
      IF v_role_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.job_roles WHERE id = v_role_id AND is_active) THEN
        RAISE EXCEPTION 'Unresolved job role';
      END IF;
      v_is_current := lower(coalesce(v_item->>'is_current', 'false')) IN ('true', 't', '1');
      v_start := public.safe_date(v_item->>'start_date');
      v_end := CASE WHEN v_is_current THEN NULL ELSE public.safe_date(v_item->>'end_date') END;
      IF v_start IS NOT NULL AND v_end IS NOT NULL AND v_end < v_start THEN
        RAISE EXCEPTION 'Employment end date is before the start date';
      END IF;

      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.employment_records WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        v_existing := NULL;
      END IF;
      IF v_existing IS NULL THEN
        SELECT id INTO v_existing FROM public.employment_records
        WHERE profile_id = p_profile_id
          AND company_id IS NOT DISTINCT FROM v_company_id
          AND job_role_id IS NOT DISTINCT FROM v_role_id
          AND is_current = v_is_current
        LIMIT 1;
      END IF;

      IF v_existing IS NOT NULL THEN
        UPDATE public.employment_records
        SET company_id = v_company_id,
            job_role_id = v_role_id,
            employment_type_id = public.safe_uuid(v_item->>'employment_type_id'),
            job_function_id = public.safe_uuid(v_item->>'job_function_id'),
            location_text = nullif(btrim(coalesce(v_item->>'location_text', '')), ''),
            start_date = v_start,
            end_date = v_end,
            is_current = v_is_current,
            description = nullif(v_item->>'description', ''),
            sort_order = coalesce(public.safe_int(v_item->>'sort_order'), 0),
            canonical_exception = v_exception,
            exception_reason = CASE WHEN v_exception THEN btrim(v_item->>'exception_reason') ELSE NULL END,
            custom_job_title = NULL,
            updated_by = auth.uid(),
            updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      ELSE
        INSERT INTO public.employment_records (
          profile_id, company_id, job_role_id, employment_type_id, job_function_id,
          location_text, start_date, end_date, is_current, description, sort_order,
          canonical_exception, exception_reason, created_by
        ) VALUES (
          p_profile_id, v_company_id, v_role_id, public.safe_uuid(v_item->>'employment_type_id'),
          public.safe_uuid(v_item->>'job_function_id'),
          nullif(btrim(coalesce(v_item->>'location_text', '')), ''),
          v_start, v_end, v_is_current, nullif(v_item->>'description', ''),
          coalesce(public.safe_int(v_item->>'sort_order'), 0),
          v_exception, CASE WHEN v_exception THEN btrim(v_item->>'exception_reason') ELSE NULL END,
          auth.uid()
        );
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'education' THEN
    IF jsonb_typeof(p_payload->'education') <> 'array' OR jsonb_array_length(p_payload->'education') > 50 THEN
      RAISE EXCEPTION 'education must be an array of at most 50 rows';
    END IF;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'education')
    LOOP
      v_company_id := public.safe_uuid(v_item->>'institution_id');
      IF v_company_id IS NULL AND nullif(btrim(coalesce(v_item->>'custom_institution_name', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Education requires an institution';
      END IF;
      IF v_company_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.institutions WHERE id = v_company_id AND is_active) THEN
        RAISE EXCEPTION 'Unresolved institution';
      END IF;
      v_start_year := public.safe_int(v_item->>'start_year');
      v_end_year := public.safe_int(v_item->>'end_year');
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.education_history WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        v_existing := NULL;
      END IF;
      IF v_existing IS NULL THEN
        SELECT id INTO v_existing FROM public.education_history
        WHERE profile_id = p_profile_id
          AND institution_id IS NOT DISTINCT FROM v_company_id
          AND lower(coalesce(degree, '')) = lower(coalesce(v_item->>'degree', ''))
          AND start_year IS NOT DISTINCT FROM v_start_year
        LIMIT 1;
      END IF;
      IF v_existing IS NOT NULL THEN
        UPDATE public.education_history
        SET institution_id = v_company_id,
            custom_institution_name = nullif(btrim(coalesce(v_item->>'custom_institution_name', '')), ''),
            degree = nullif(btrim(coalesce(v_item->>'degree', '')), ''),
            field_of_study = nullif(btrim(coalesce(v_item->>'field_of_study', '')), ''),
            start_year = v_start_year,
            end_year = v_end_year,
            description = nullif(v_item->>'description', ''),
            sort_order = coalesce(public.safe_int(v_item->>'sort_order'), 0),
            updated_by = auth.uid(),
            updated_at = now()
        WHERE id = v_existing;
      ELSE
        INSERT INTO public.education_history (
          profile_id, institution_id, custom_institution_name, degree, field_of_study,
          start_year, end_year, description, sort_order, created_by
        ) VALUES (
          p_profile_id, v_company_id, nullif(btrim(coalesce(v_item->>'custom_institution_name', '')), ''),
          nullif(btrim(coalesce(v_item->>'degree', '')), ''),
          nullif(btrim(coalesce(v_item->>'field_of_study', '')), ''),
          v_start_year, v_end_year, nullif(v_item->>'description', ''),
          coalesce(public.safe_int(v_item->>'sort_order'), 0), auth.uid()
        );
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'activities' THEN
    IF jsonb_typeof(p_payload->'activities') <> 'array' OR jsonb_array_length(p_payload->'activities') > 50 THEN
      RAISE EXCEPTION 'activities must be an array of at most 50 rows';
    END IF;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'activities')
    LOOP
      v_company_id := public.safe_uuid(v_item->>'activity_id');
      IF v_company_id IS NULL AND nullif(btrim(coalesce(v_item->>'custom_activity_name', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Activity name is required';
      END IF;
      v_is_current := lower(coalesce(v_item->>'is_current', 'false')) IN ('true', 't', '1');
      v_start := public.safe_date(v_item->>'start_date');
      v_end := CASE WHEN v_is_current THEN NULL ELSE public.safe_date(v_item->>'end_date') END;
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.alumni_activities WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        INSERT INTO public.alumni_activities (
          profile_id, activity_id, custom_activity_name, role_title, start_date, end_date, is_current, description, created_by
        ) VALUES (
          p_profile_id, v_company_id, nullif(btrim(coalesce(v_item->>'custom_activity_name', '')), ''),
          nullif(btrim(coalesce(v_item->>'role_title', '')), ''),
          v_start, v_end, v_is_current, nullif(v_item->>'description', ''), auth.uid()
        );
      ELSE
        UPDATE public.alumni_activities
        SET activity_id = v_company_id,
            custom_activity_name = nullif(btrim(coalesce(v_item->>'custom_activity_name', '')), ''),
            role_title = nullif(btrim(coalesce(v_item->>'role_title', '')), ''),
            start_date = v_start, end_date = v_end, is_current = v_is_current,
            description = nullif(v_item->>'description', ''),
            updated_by = auth.uid(), updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'social_links' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'social_links')
    LOOP
      IF nullif(btrim(coalesce(v_item->>'platform', '')), '') IS NULL OR nullif(btrim(coalesce(v_item->>'url', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Social links require a platform and URL';
      END IF;
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.profile_social_links WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order, created_by)
        VALUES (
          p_profile_id, btrim(v_item->>'platform'), btrim(v_item->>'url'),
          nullif(btrim(coalesce(v_item->>'label', '')), ''),
          coalesce(public.safe_int(v_item->>'sort_order'), 0), auth.uid()
        )
        ON CONFLICT (profile_id, platform, url) DO UPDATE
        SET label = EXCLUDED.label, sort_order = EXCLUDED.sort_order, updated_by = auth.uid(), updated_at = now();
      ELSE
        UPDATE public.profile_social_links
        SET platform = btrim(v_item->>'platform'), url = btrim(v_item->>'url'),
            label = nullif(btrim(coalesce(v_item->>'label', '')), ''),
            sort_order = coalesce(public.safe_int(v_item->>'sort_order'), 0),
            updated_by = auth.uid(), updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'skills' THEN
    v_keep := ARRAY[]::uuid[];
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'skills')
    LOOP
      v_role_id := public.safe_uuid(v_item->>'skill_id');
      IF v_role_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.skills WHERE id = v_role_id AND is_active) THEN
        RAISE EXCEPTION 'Unresolved skill';
      END IF;
      v_keep := v_keep || v_role_id;
      INSERT INTO public.alumni_skills (profile_id, skill_id, proficiency, sort_order)
      VALUES (p_profile_id, v_role_id, nullif(btrim(coalesce(v_item->>'proficiency', '')), ''), coalesce(public.safe_int(v_item->>'sort_order'), 0))
      ON CONFLICT (profile_id, skill_id) DO UPDATE
      SET proficiency = EXCLUDED.proficiency, sort_order = EXCLUDED.sort_order;
    END LOOP;
    DELETE FROM public.alumni_skills
    WHERE profile_id = p_profile_id AND NOT (skill_id = ANY (v_keep));
  END IF;

  IF p_payload ? 'certifications' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'certifications')
    LOOP
      v_company_id := public.safe_uuid(v_item->>'certification_id');
      IF v_company_id IS NULL AND nullif(btrim(coalesce(v_item->>'custom_name', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Certification name is required';
      END IF;
      v_start := public.safe_date(v_item->>'issue_date');
      v_end := public.safe_date(v_item->>'expiry_date');
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.alumni_certifications WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        INSERT INTO public.alumni_certifications (
          profile_id, certification_id, custom_name, issuer, issue_date, expiry_date, credential_url, credential_id
        ) VALUES (
          p_profile_id, v_company_id, nullif(btrim(coalesce(v_item->>'custom_name', '')), ''),
          nullif(btrim(coalesce(v_item->>'issuer', '')), ''), v_start, v_end,
          nullif(btrim(coalesce(v_item->>'credential_url', '')), ''),
          nullif(btrim(coalesce(v_item->>'credential_id', '')), '')
        );
      ELSE
        UPDATE public.alumni_certifications
        SET certification_id = v_company_id,
            custom_name = nullif(btrim(coalesce(v_item->>'custom_name', '')), ''),
            issuer = nullif(btrim(coalesce(v_item->>'issuer', '')), ''),
            issue_date = v_start, expiry_date = v_end,
            credential_url = nullif(btrim(coalesce(v_item->>'credential_url', '')), ''),
            credential_id = nullif(btrim(coalesce(v_item->>'credential_id', '')), ''),
            updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'achievements' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'achievements')
    LOOP
      IF nullif(btrim(coalesce(v_item->>'title', '')), '') IS NULL THEN
        RAISE EXCEPTION 'Achievement title is required';
      END IF;
      v_existing := public.safe_uuid(v_item->>'id');
      IF v_existing IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.achievements WHERE id = v_existing AND profile_id = p_profile_id
      ) THEN
        INSERT INTO public.achievements (profile_id, title, issuer_or_organization, achievement_date, description, url)
        VALUES (
          p_profile_id, btrim(v_item->>'title'),
          nullif(btrim(coalesce(v_item->>'issuer_or_organization', '')), ''),
          public.safe_date(v_item->>'achievement_date'),
          nullif(v_item->>'description', ''),
          nullif(btrim(coalesce(v_item->>'url', '')), '')
        );
      ELSE
        UPDATE public.achievements
        SET title = btrim(v_item->>'title'),
            issuer_or_organization = nullif(btrim(coalesce(v_item->>'issuer_or_organization', '')), ''),
            achievement_date = public.safe_date(v_item->>'achievement_date'),
            description = nullif(v_item->>'description', ''),
            url = nullif(btrim(coalesce(v_item->>'url', '')), ''),
            updated_at = now()
        WHERE id = v_existing AND profile_id = p_profile_id;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'custom_fields' THEN
    v_keep := ARRAY[]::uuid[];
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'custom_fields')
    LOOP
      v_role_id := public.safe_uuid(v_item->>'field_definition_id');
      IF v_role_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.custom_field_definitions WHERE id = v_role_id AND is_active
      ) THEN
        RAISE EXCEPTION 'Unknown custom field';
      END IF;
      IF v_item->'value_json' IS NULL OR jsonb_typeof(v_item->'value_json') = 'null' THEN
        RAISE EXCEPTION 'Custom field value is required';
      END IF;
      IF EXISTS (
        SELECT 1 FROM public.custom_field_definitions
        WHERE id = v_role_id AND value_type = 'single_select'
      ) AND NOT EXISTS (
        SELECT 1 FROM public.custom_field_options
        WHERE field_definition_id = v_role_id
          AND is_active
          AND value = v_item #>> '{value_json,value}'
      ) THEN
        RAISE EXCEPTION 'Custom field option is not valid';
      END IF;
      v_keep := v_keep || v_role_id;
      INSERT INTO public.profile_field_values (profile_id, field_definition_id, value_json, created_by)
      VALUES (p_profile_id, v_role_id, v_item->'value_json', auth.uid())
      ON CONFLICT (profile_id, field_definition_id) DO UPDATE
      SET value_json = EXCLUDED.value_json, updated_by = auth.uid(), updated_at = now();
    END LOOP;
    DELETE FROM public.profile_field_values
    WHERE profile_id = p_profile_id AND NOT (field_definition_id = ANY (v_keep));
  END IF;
END;
$fn$;
