-- Super Admin roster rows store a student ID only.
-- Name, email, and phone stay null until the student signs up.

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
