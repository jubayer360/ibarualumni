-- Import split, administration, directory projection, and access grants.

CREATE OR REPLACE FUNCTION public.import_student_ids(p_file_name TEXT, p_rows JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  RAISE EXCEPTION 'Use preview_student_id_import, then commit_student_id_import. Preview does not write student IDs.';
END;
$fn$;

CREATE OR REPLACE FUNCTION public.preview_student_id_import(
  p_file_name TEXT,
  p_rows JSONB,
  p_batch_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row JSONB;
  v_index INTEGER := 0;
  v_student_id TEXT;
  v_name TEXT;
  v_email TEXT;
  v_phone TEXT;
  v_batch_id UUID;
  v_program_id UUID;
  v_batch_count INTEGER;
  v_batch_number INTEGER;
  v_seen TEXT[] := ARRAY[]::TEXT[];
  v_errors JSONB := '[]'::jsonb;
  v_duplicates JSONB := '[]'::jsonb;
  v_valid JSONB := '[]'::jsonb;
  v_import_id UUID;
  v_existing public.student_id_registry%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can import student IDs';
  END IF;
  IF nullif(btrim(coalesce(p_file_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'File name is required';
  END IF;
  IF jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'Import rows must be an array';
  END IF;
  IF jsonb_array_length(p_rows) > 2000 OR octet_length(p_rows::text) > 2000000 THEN
    RAISE EXCEPTION 'Import file is too large';
  END IF;

  FOR v_row IN SELECT * FROM jsonb_array_elements(p_rows)
  LOOP
    v_index := v_index + 1;
    v_student_id := btrim(coalesce(v_row->>'student_id', ''));
    v_name := btrim(coalesce(v_row->>'name', v_row->>'official_name', ''));
    v_email := nullif(lower(btrim(coalesce(v_row->>'email', ''))), '');
    v_phone := public.normalize_phone_number(v_row->>'phone');
    IF coalesce(v_row->>'batch_id', '') <> ''
       AND btrim(v_row->>'batch_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'batch_id is not a UUID'));
      CONTINUE;
    END IF;
    v_batch_id := public.safe_uuid(v_row->>'batch_id');
    IF v_batch_id IS NULL THEN
      v_batch_id := p_batch_id;
    END IF;

    IF v_batch_id IS NULL AND coalesce(v_row->>'batch_number', '') ~ '^[0-9]+$' THEN
      v_batch_number := (v_row->>'batch_number')::integer;
    ELSIF v_batch_id IS NULL AND upper(btrim(coalesce(v_row->>'batch_code', ''))) ~ '^BB[0-9]+$' THEN
      v_batch_number := substring(upper(btrim(v_row->>'batch_code')) FROM 3)::integer;
    ELSE
      v_batch_number := NULL;
    END IF;

    IF v_batch_id IS NULL AND v_batch_number IS NOT NULL THEN
      SELECT count(*) INTO v_batch_count
      FROM public.batches WHERE batch_number = v_batch_number AND is_active;
      IF v_batch_count = 1 THEN
        SELECT id INTO v_batch_id FROM public.batches WHERE batch_number = v_batch_number AND is_active;
      END IF;
    ELSE
      v_batch_count := CASE WHEN v_batch_id IS NULL THEN 0 ELSE 1 END;
    END IF;

    IF v_student_id !~ '^[0-9]{7,12}$' THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Student ID must be 7 to 12 digits'));
      CONTINUE;
    END IF;
    IF v_student_id = ANY (v_seen) THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'type', 'duplicate_in_file'));
      CONTINUE;
    END IF;
    v_seen := v_seen || v_student_id;
    -- A Super Admin roster row is the student ID only. Name and contact stay blank until sign-up.
    IF char_length(v_name) < 2 THEN
      v_name := NULL;
    END IF;
    IF v_email IS NOT NULL AND v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Invalid email'));
      CONTINUE;
    END IF;
    IF nullif(btrim(coalesce(v_row->>'phone', '')), '') IS NOT NULL AND v_phone IS NULL THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Invalid phone number'));
      CONTINUE;
    END IF;
    IF v_batch_id IS NULL THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Pass batch_id or batch_number. Display names are not a batch key.'));
      CONTINUE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.batches WHERE id = v_batch_id AND is_active) THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Batch was not found'));
      CONTINUE;
    END IF;

    SELECT * INTO v_existing FROM public.student_id_registry WHERE student_id = v_student_id;
    IF FOUND THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object(
        'row', v_index,
        'student_id', v_student_id,
        'type', CASE
          WHEN v_email IS NOT NULL AND nullif(lower(coalesce(v_existing.seed_email, '')), '') IS NOT NULL
               AND lower(coalesce(v_existing.seed_email, '')) <> v_email THEN 'conflicting_contact'
          WHEN v_name IS NOT NULL AND lower(coalesce(v_existing.official_name, '')) <> lower(v_name) THEN 'name_discrepancy'
          ELSE 'exact_duplicate'
        END
      ));
      CONTINUE;
    END IF;

    SELECT program_id INTO v_program_id FROM public.batches WHERE id = v_batch_id;
    v_valid := v_valid || jsonb_build_array(jsonb_build_object(
      'student_id', v_student_id,
      'official_name', v_name,
      'seed_email', v_email,
      'phone_local', v_phone,
      'batch_id', v_batch_id,
      'program_id', v_program_id
    ));
  END LOOP;

  INSERT INTO public.student_id_imports (
    file_name, uploaded_by, status, total_rows, valid_rows, duplicate_rows, invalid_rows,
    error_report, batch_id, preview_payload, expires_at
  ) VALUES (
    btrim(p_file_name), auth.uid(), 'preview', v_index, jsonb_array_length(v_valid),
    jsonb_array_length(v_duplicates), jsonb_array_length(v_errors),
    v_errors || v_duplicates, p_batch_id,
    jsonb_build_object('rows', v_valid),
    now() + interval '24 hours'
  )
  RETURNING id INTO v_import_id;

  PERFORM public.write_audit_log(
    'STUDENT_ID_IMPORT_PREVIEWED', 'student_id_imports', v_import_id, NULL, NULL,
    NULL, jsonb_build_object('valid', jsonb_array_length(v_valid), 'errors', jsonb_array_length(v_errors), 'duplicates', jsonb_array_length(v_duplicates))
  );

  RETURN jsonb_build_object(
    'success', true,
    'import_id', v_import_id,
    'status', 'preview',
    'valid', jsonb_array_length(v_valid),
    'errors', v_errors,
    'duplicates', v_duplicates,
    'registry_writes', 0
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.commit_student_id_import(p_import_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_imp public.student_id_imports%ROWTYPE;
  v_row JSONB;
  v_inserted INTEGER := 0;
  v_duplicates JSONB := '[]'::jsonb;
  v_summary JSONB;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can commit a student ID import';
  END IF;

  SELECT * INTO v_imp FROM public.student_id_imports WHERE id = p_import_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Import was not found';
  END IF;
  IF v_imp.status IN ('completed', 'completed_with_errors') THEN
    RETURN coalesce(v_imp.result_summary, jsonb_build_object('success', true, 'idempotent', true, 'import_id', p_import_id));
  END IF;
  IF v_imp.status = 'cancelled' THEN
    RAISE EXCEPTION 'This preview was cancelled';
  END IF;
  IF v_imp.status <> 'preview' THEN
    RAISE EXCEPTION 'Only a preview can be committed';
  END IF;
  IF v_imp.expires_at IS NOT NULL AND v_imp.expires_at < now() THEN
    RAISE EXCEPTION 'This preview has expired';
  END IF;

  FOR v_row IN SELECT * FROM jsonb_array_elements(coalesce(v_imp.preview_payload->'rows', '[]'::jsonb))
  LOOP
    IF EXISTS (SELECT 1 FROM public.student_id_registry WHERE student_id = v_row->>'student_id') THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object('student_id', v_row->>'student_id', 'type', 'exact_duplicate'));
      CONTINUE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.batches WHERE id = public.safe_uuid(v_row->>'batch_id') AND is_active) THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object('student_id', v_row->>'student_id', 'type', 'batch_missing'));
      CONTINUE;
    END IF;
    BEGIN
      INSERT INTO public.student_id_registry (
        student_id, program_id, batch_id, import_id, claim_status, enabled,
        official_name, seed_email, seed_phone, normalized_phone, created_by
      ) VALUES (
        v_row->>'student_id',
        public.safe_uuid(v_row->>'program_id'),
        public.safe_uuid(v_row->>'batch_id'),
        v_imp.id,
        'available',
        true,
        nullif(btrim(coalesce(v_row->>'official_name', '')), ''),
        nullif(btrim(coalesce(v_row->>'seed_email', '')), ''),
        nullif(btrim(coalesce(v_row->>'phone_local', '')), ''),
        nullif(btrim(coalesce(v_row->>'phone_local', '')), ''),
        auth.uid()
      );
      v_inserted := v_inserted + 1;
    EXCEPTION WHEN unique_violation THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object('student_id', v_row->>'student_id', 'type', 'exact_duplicate'));
    END;
  END LOOP;

  v_summary := jsonb_build_object(
    'success', true,
    'import_id', v_imp.id,
    'inserted', v_inserted,
    'duplicates', v_duplicates,
    'idempotent', false
  );

  UPDATE public.student_id_imports
  SET status = CASE WHEN jsonb_array_length(v_duplicates) > 0 THEN 'completed_with_errors' ELSE 'completed' END,
      inserted_rows = v_inserted,
      duplicate_rows = duplicate_rows + jsonb_array_length(v_duplicates),
      result_summary = v_summary,
      completed_at = now()
  WHERE id = v_imp.id;

  PERFORM public.write_audit_log(
    'STUDENT_IDS_IMPORTED', 'student_id_imports', v_imp.id, NULL, NULL,
    NULL, v_summary
  );
  RETURN v_summary;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.cancel_student_id_import(p_import_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_status TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can cancel a student ID import';
  END IF;
  SELECT status INTO v_status FROM public.student_id_imports WHERE id = p_import_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Import was not found';
  END IF;
  IF v_status IN ('completed', 'completed_with_errors') THEN
    RAISE EXCEPTION 'A committed import cannot be cancelled';
  END IF;
  UPDATE public.student_id_imports
  SET status = 'cancelled', completed_at = now()
  WHERE id = p_import_id AND status = 'preview';
  RETURN jsonb_build_object('success', true, 'status', 'cancelled', 'registry_writes', 0);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.assign_user_role(p_target_user_id UUID, p_role TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_old TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can assign roles';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'A Super Admin cannot change their own role with this action';
  END IF;
  IF p_role NOT IN ('super_admin', 'admin', 'alumni', 'viewer') THEN
    RAISE EXCEPTION 'Unknown role';
  END IF;
  v_reason := public.require_reason(p_reason);
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_target_user_id) THEN
    RAISE EXCEPTION 'User was not found';
  END IF;

  SELECT role INTO v_old FROM public.user_roles WHERE user_id = p_target_user_id FOR UPDATE;
  IF v_old = 'super_admin' AND p_role <> 'super_admin' AND (
    SELECT count(*) FROM public.user_roles WHERE role = 'super_admin'
  ) <= 1 THEN
    RAISE EXCEPTION 'The last Super Admin cannot be removed';
  END IF;

  INSERT INTO public.user_roles (user_id, role, granted_by)
  VALUES (p_target_user_id, p_role, auth.uid())
  ON CONFLICT (user_id) DO UPDATE
  SET role = EXCLUDED.role, granted_by = auth.uid();

  INSERT INTO public.role_change_logs (target_user_id, old_role, new_role, changed_by, reason)
  VALUES (p_target_user_id, v_old, p_role, auth.uid(), v_reason);

  PERFORM public.write_audit_log(
    'ROLE_CHANGED', 'user_roles', p_target_user_id, NULL, NULL,
    jsonb_build_object('role', v_old),
    jsonb_build_object('role', p_role, 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'old_role', v_old, 'new_role', p_role);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.upsert_batch(
  p_program_id UUID,
  p_batch_number INTEGER,
  p_display_name TEXT,
  p_is_active BOOLEAN,
  p_reason TEXT,
  p_id UUID DEFAULT NULL,
  p_admission_year INTEGER DEFAULT NULL,
  p_graduation_year INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_id UUID;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage batches';
  END IF;
  v_reason := public.require_reason(p_reason);
  IF p_batch_number IS NULL OR p_batch_number < 1 OR nullif(btrim(coalesce(p_display_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Batch number and display name are required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academic_programs WHERE id = p_program_id) THEN
    RAISE EXCEPTION 'Program was not found';
  END IF;

  IF p_id IS NOT NULL THEN
    UPDATE public.batches
    SET display_name = btrim(p_display_name),
        is_active = coalesce(p_is_active, is_active),
        admission_year = p_admission_year,
        graduation_year = p_graduation_year,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = p_id AND program_id = p_program_id AND batch_number = p_batch_number
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Batch was not found';
    END IF;
  ELSE
    INSERT INTO public.batches (program_id, batch_number, display_name, admission_year, graduation_year, is_active, created_by)
    VALUES (p_program_id, p_batch_number, btrim(p_display_name), p_admission_year, p_graduation_year, coalesce(p_is_active, true), auth.uid())
    ON CONFLICT (program_id, batch_number) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        is_active = EXCLUDED.is_active,
        admission_year = EXCLUDED.admission_year,
        graduation_year = EXCLUDED.graduation_year,
        updated_by = auth.uid(),
        updated_at = now()
    RETURNING id INTO v_id;
  END IF;

  PERFORM public.write_audit_log(
    'BATCH_UPSERTED', 'batches', v_id, NULL, NULL,
    NULL, jsonb_build_object('batch_number', p_batch_number, 'display_name', btrim(p_display_name), 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'batch_id', v_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.manage_canonical_catalog(p_entity TEXT, p_action TEXT, p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_name TEXT;
  v_norm TEXT;
  v_id UUID;
  v_slug TEXT;
  v_active BOOLEAN;
BEGIN
  IF p_action NOT IN ('create', 'update', 'deactivate') THEN
    RAISE EXCEPTION 'Unsupported catalog action';
  END IF;
  IF p_entity = 'job_role' THEN
    RETURN public.upsert_job_role(
      p_payload->>'name',
      p_payload->>'reason',
      public.safe_uuid(p_payload->>'id'),
      CASE WHEN p_action = 'deactivate' THEN false ELSE coalesce((p_payload->>'is_active')::boolean, true) END
    );
  END IF;
  IF NOT public.is_super_admin() AND NOT (public.is_admin_or_super() AND p_entity = 'company' AND p_action = 'create') THEN
    RAISE EXCEPTION 'Not authorized to manage this catalog';
  END IF;
  IF p_action = 'deactivate' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can deactivate canonical records';
  END IF;
  v_reason := public.require_reason(p_payload->>'reason');
  v_name := btrim(coalesce(p_payload->>'name', ''));
  v_norm := public.normalize_entity_name(v_name);
  v_id := public.safe_uuid(p_payload->>'id');
  v_active := CASE WHEN p_action = 'deactivate' THEN false ELSE coalesce((p_payload->>'is_active')::boolean, true) END;
  IF p_action <> 'deactivate' AND v_norm IS NULL THEN
    RAISE EXCEPTION 'Name is required';
  END IF;
  v_slug := trim(both '-' FROM regexp_replace(coalesce(v_norm, 'item'), '[^a-z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);

  IF p_entity = 'company' THEN
    IF v_id IS NOT NULL THEN
      UPDATE public.companies
      SET name = CASE WHEN p_action = 'deactivate' THEN name ELSE v_name END,
          normalized_name = CASE WHEN p_action = 'deactivate' THEN normalized_name ELSE v_norm END,
          is_active = v_active,
          industry_id = CASE WHEN p_action = 'deactivate' THEN industry_id ELSE coalesce(public.safe_uuid(p_payload->>'industry_id'), industry_id) END,
          updated_by = auth.uid(),
          updated_at = now()
      WHERE id = v_id RETURNING id INTO v_id;
    ELSE
      SELECT id INTO v_id FROM public.companies WHERE normalized_name = v_norm;
      IF v_id IS NULL THEN
        INSERT INTO public.companies (name, normalized_name, slug, industry_id, is_active, created_by)
        VALUES (v_name, v_norm, v_slug, public.safe_uuid(p_payload->>'industry_id'), v_active, auth.uid())
        RETURNING id INTO v_id;
      END IF;
    END IF;
  ELSIF p_entity = 'industry' THEN
    IF v_id IS NOT NULL THEN
      UPDATE public.industries
      SET name = CASE WHEN p_action = 'deactivate' THEN name ELSE v_name END,
          is_active = v_active, updated_by = auth.uid(), updated_at = now()
      WHERE id = v_id RETURNING id INTO v_id;
    ELSE
      INSERT INTO public.industries (name, slug, is_active, created_by) VALUES (v_name, v_slug, v_active, auth.uid()) RETURNING id INTO v_id;
    END IF;
  ELSIF p_entity = 'skill' THEN
    SELECT id INTO v_id FROM public.skills WHERE normalized_name = v_norm AND p_action = 'create';
    IF v_id IS NULL THEN
      IF p_action = 'create' THEN
        INSERT INTO public.skills (name, normalized_name, is_active) VALUES (v_name, v_norm, v_active) RETURNING id INTO v_id;
      ELSE
        UPDATE public.skills SET name = coalesce(nullif(v_name, ''), name), is_active = v_active, updated_at = now()
        WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
      END IF;
    END IF;
  ELSIF p_entity IN ('organization', 'institution', 'certification') THEN
    IF p_entity = 'organization' THEN
      SELECT id INTO v_id FROM public.organizations WHERE normalized_name = v_norm AND p_action = 'create';
      IF v_id IS NULL AND p_action = 'create' THEN
        INSERT INTO public.organizations (name, normalized_name, is_active, created_by) VALUES (v_name, v_norm, v_active, auth.uid()) RETURNING id INTO v_id;
      ELSIF p_action <> 'create' THEN
        UPDATE public.organizations SET is_active = v_active, name = coalesce(nullif(v_name, ''), name), updated_by = auth.uid(), updated_at = now()
        WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
      END IF;
    ELSIF p_entity = 'institution' THEN
      SELECT id INTO v_id FROM public.institutions WHERE normalized_name = v_norm AND p_action = 'create';
      IF v_id IS NULL AND p_action = 'create' THEN
        INSERT INTO public.institutions (name, normalized_name, is_active) VALUES (v_name, v_norm, v_active) RETURNING id INTO v_id;
      ELSIF p_action <> 'create' THEN
        UPDATE public.institutions SET is_active = v_active, name = coalesce(nullif(v_name, ''), name), updated_at = now()
        WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
      END IF;
    ELSE
      SELECT id INTO v_id FROM public.certifications WHERE normalized_name = v_norm AND p_action = 'create';
      IF v_id IS NULL AND p_action = 'create' THEN
        INSERT INTO public.certifications (name, normalized_name, is_active) VALUES (v_name, v_norm, v_active) RETURNING id INTO v_id;
      ELSIF p_action <> 'create' THEN
        UPDATE public.certifications SET is_active = v_active, name = coalesce(nullif(v_name, ''), name), updated_at = now()
        WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
      END IF;
    END IF;
  ELSIF p_entity = 'employment_type' THEN
    IF p_action = 'create' THEN
      INSERT INTO public.employment_types (name, slug, is_active) VALUES (v_name, v_slug, v_active) RETURNING id INTO v_id;
    ELSE
      UPDATE public.employment_types SET is_active = v_active, updated_at = now() WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
    END IF;
  ELSIF p_entity = 'activity_type' THEN
    IF p_action = 'create' THEN
      INSERT INTO public.activity_types (name, slug, is_active) VALUES (v_name, v_slug, v_active) RETURNING id INTO v_id;
    ELSE
      UPDATE public.activity_types SET is_active = v_active, updated_at = now() WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
    END IF;
  ELSIF p_entity = 'job_function' THEN
    IF p_action = 'create' THEN
      INSERT INTO public.job_functions (name, slug, is_active) VALUES (v_name, v_slug, v_active) RETURNING id INTO v_id;
    ELSE
      UPDATE public.job_functions SET is_active = v_active, updated_at = now() WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
    END IF;
  ELSIF p_entity = 'activity' THEN
    IF public.safe_uuid(p_payload->>'activity_type_id') IS NULL AND p_action = 'create' THEN
      RAISE EXCEPTION 'Activity type is required';
    END IF;
    IF p_action = 'create' THEN
      INSERT INTO public.activities (activity_type_id, name, normalized_name, organization_id, is_active, created_by)
      VALUES (public.safe_uuid(p_payload->>'activity_type_id'), v_name, v_norm, public.safe_uuid(p_payload->>'organization_id'), v_active, auth.uid())
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.activities SET is_active = v_active, updated_by = auth.uid(), updated_at = now()
      WHERE id = public.safe_uuid(p_payload->>'id') RETURNING id INTO v_id;
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported catalog entity';
  END IF;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Catalog record was not found';
  END IF;
  PERFORM public.write_audit_log(
    'CATALOG_CHANGED', p_entity, v_id, NULL, NULL,
    NULL, jsonb_build_object('action', p_action, 'name', v_name, 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'id', v_id, 'entity', p_entity, 'action', p_action);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.resolve_reference_suggestion(
  p_suggestion_id UUID,
  p_resolved_id UUID,
  p_note TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.reference_data_suggestions%ROWTYPE;
  v_note TEXT;
  v_id UUID;
  v_norm TEXT;
  v_slug TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can resolve a suggestion';
  END IF;
  v_note := public.require_reason(p_note);
  SELECT * INTO v_row FROM public.reference_data_suggestions WHERE id = p_suggestion_id FOR UPDATE;
  IF NOT FOUND OR v_row.status <> 'pending' THEN
    RAISE EXCEPTION 'Pending suggestion was not found';
  END IF;
  v_id := p_resolved_id;
  v_norm := public.normalize_entity_name(v_row.proposed_name);
  v_slug := trim(both '-' FROM regexp_replace(coalesce(v_norm, 'item'), '[^a-z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);

  IF v_row.entity_type = 'company' THEN
    IF v_id IS NULL THEN
      SELECT id INTO v_id FROM public.companies WHERE normalized_name = v_norm;
      IF v_id IS NULL THEN
        INSERT INTO public.companies (name, normalized_name, slug, is_active, created_by)
        VALUES (v_row.proposed_name, v_norm, v_slug, true, auth.uid()) RETURNING id INTO v_id;
      END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = v_id) THEN
      RAISE EXCEPTION 'Company was not found';
    END IF;
    UPDATE public.reference_data_suggestions
    SET status = 'approved', resolved_company_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now()
    WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'job_role' THEN
    IF v_id IS NULL THEN
      SELECT id INTO v_id FROM public.job_roles WHERE normalized_name = v_norm;
      IF v_id IS NULL THEN
        INSERT INTO public.job_roles (name, normalized_name, slug, is_active, created_by)
        VALUES (v_row.proposed_name, v_norm, v_slug, true, auth.uid()) RETURNING id INTO v_id;
      END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM public.job_roles WHERE id = v_id) THEN
      RAISE EXCEPTION 'Job role was not found';
    END IF;
    UPDATE public.reference_data_suggestions
    SET status = 'approved', resolved_job_role_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now()
    WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'industry' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.industries WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing industry';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_industry_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'organization' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.organizations WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing organization';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_organization_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'activity' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.activities WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing activity';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_activity_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'institution' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.institutions WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing institution';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_institution_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'skill' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.skills WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing skill';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_skill_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSIF v_row.entity_type = 'certification' THEN
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.certifications WHERE id = v_id) THEN
      RAISE EXCEPTION 'Choose an existing certification';
    END IF;
    UPDATE public.reference_data_suggestions SET status = 'approved', resolved_certification_id = v_id, reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note, updated_at = now() WHERE id = v_row.id;
  ELSE
    RAISE EXCEPTION 'Unsupported suggestion type';
  END IF;

  PERFORM public.write_audit_log(
    'SUGGESTION_RESOLVED', 'reference_data_suggestions', v_row.id, NULL, NULL,
    jsonb_build_object('status', 'pending', 'proposed_name', v_row.proposed_name),
    jsonb_build_object('status', 'approved', 'resolved_id', coalesce(v_id, p_resolved_id), 'note', v_note)
  );
  RETURN jsonb_build_object('success', true, 'resolved_id', coalesce(v_id, p_resolved_id));
END;
$fn$;

CREATE OR REPLACE FUNCTION public.relink_profile_account(p_profile_id UUID, p_auth_user_id UUID, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_link public.profile_accounts%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can relink a profile';
  END IF;
  v_reason := public.require_reason(p_reason);
  IF NOT EXISTS (SELECT 1 FROM public.alumni_profiles WHERE id = p_profile_id) THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_auth_user_id) THEN
    RAISE EXCEPTION 'User was not found';
  END IF;

  FOR v_link IN
    SELECT * FROM public.profile_accounts
    WHERE status = 'active' AND (profile_id = p_profile_id OR auth_user_id = p_auth_user_id)
    FOR UPDATE
  LOOP
    UPDATE public.profile_accounts
    SET status = 'revoked', revoked_by = auth.uid(), revoked_at = now(), updated_at = now()
    WHERE id = v_link.id;
    INSERT INTO public.profile_account_events (profile_id, auth_user_id, event_type, actor_user_id, reason)
    VALUES (v_link.profile_id, v_link.auth_user_id, 'revoked', auth.uid(), v_reason);
  END LOOP;

  INSERT INTO public.profile_accounts (profile_id, auth_user_id, status, linked_by)
  VALUES (p_profile_id, p_auth_user_id, 'active', auth.uid());
  INSERT INTO public.profile_account_events (profile_id, auth_user_id, event_type, actor_user_id, reason)
  VALUES (p_profile_id, p_auth_user_id, 'relinked', auth.uid(), v_reason);

  UPDATE public.student_id_registry
  SET claimed_auth_user_id = p_auth_user_id, updated_by = auth.uid(), updated_at = now()
  WHERE claimed_profile_id = p_profile_id AND claim_status = 'claimed';

  PERFORM public.write_audit_log(
    'PROFILE_RELINKED', 'profile_accounts', p_profile_id, p_profile_id, NULL,
    NULL, jsonb_build_object('auth_user_id', p_auth_user_id, 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.upsert_custom_field(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reason TEXT;
  v_id UUID;
  v_option JSONB;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can manage custom fields';
  END IF;
  v_reason := public.require_reason(p_payload->>'reason');
  IF nullif(btrim(coalesce(p_payload->>'field_key', '')), '') IS NULL
     OR nullif(btrim(coalesce(p_payload->>'label', '')), '') IS NULL THEN
    RAISE EXCEPTION 'Field key and label are required';
  END IF;
  IF p_payload->>'value_type' NOT IN ('text', 'long_text', 'integer', 'decimal', 'boolean', 'date', 'url', 'single_select', 'multi_select') THEN
    RAISE EXCEPTION 'Unsupported custom field type';
  END IF;

  v_id := public.safe_uuid(p_payload->>'id');
  IF v_id IS NULL THEN
    INSERT INTO public.custom_field_definitions (
      entity_type, field_key, label, description, value_type, is_required, is_public, is_searchable, is_active, created_by
    ) VALUES (
      coalesce(nullif(btrim(coalesce(p_payload->>'entity_type', '')), ''), 'alumni_profile'),
      btrim(p_payload->>'field_key'), btrim(p_payload->>'label'), p_payload->>'description',
      p_payload->>'value_type',
      coalesce((p_payload->>'is_required')::boolean, false),
      coalesce((p_payload->>'is_public')::boolean, false),
      coalesce((p_payload->>'is_searchable')::boolean, false),
      coalesce((p_payload->>'is_active')::boolean, true),
      auth.uid()
    )
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.custom_field_definitions
    SET label = btrim(p_payload->>'label'),
        description = p_payload->>'description',
        is_required = coalesce((p_payload->>'is_required')::boolean, is_required),
        is_public = coalesce((p_payload->>'is_public')::boolean, is_public),
        is_active = coalesce((p_payload->>'is_active')::boolean, is_active),
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = v_id
    RETURNING id INTO v_id;
  END IF;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Custom field was not found';
  END IF;

  IF jsonb_typeof(p_payload->'options') = 'array' THEN
    FOR v_option IN SELECT * FROM jsonb_array_elements(p_payload->'options')
    LOOP
      INSERT INTO public.custom_field_options (field_definition_id, value, label, sort_order, is_active)
      VALUES (v_id, btrim(v_option->>'value'), btrim(v_option->>'label'), coalesce((v_option->>'sort_order')::integer, 0), true)
      ON CONFLICT (field_definition_id, value) DO UPDATE
      SET label = EXCLUDED.label, sort_order = EXCLUDED.sort_order, is_active = true;
    END LOOP;
  END IF;

  PERFORM public.write_audit_log(
    'CUSTOM_FIELD_UPSERTED', 'custom_field_definitions', v_id, NULL, NULL,
    NULL, jsonb_build_object('field_key', p_payload->>'field_key', 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true, 'field_definition_id', v_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_read_profile(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row JSONB;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read private profile fields';
  END IF;
  SELECT jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'full_name', p.full_name,
    'contact_email', p.contact_email,
    'phone_local', p.phone_local,
    'student_id', r.student_id,
    'publication_status', p.publication_status,
    'share_contact_email', p.share_contact_email,
    'share_phone', p.share_phone
  ) INTO v_row
  FROM public.alumni_profiles p
  LEFT JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
  WHERE p.id = p_profile_id;
  IF v_row IS NULL THEN
    RAISE EXCEPTION 'Profile was not found';
  END IF;
  RETURN v_row;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.read_own_profile()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in is required';
  END IF;
  SELECT jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'full_name', p.full_name,
    'contact_email', p.contact_email,
    'phone_local', p.phone_local,
    'student_id', r.student_id,
    'publication_status', p.publication_status,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name
  ) INTO v_row
  FROM public.profile_accounts a
  JOIN public.alumni_profiles p ON p.id = a.profile_id
  LEFT JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
  WHERE a.auth_user_id = auth.uid() AND a.status = 'active'
  LIMIT 1;
  RETURN coalesce(v_row, jsonb_build_object('success', false));
END;
$fn$;
