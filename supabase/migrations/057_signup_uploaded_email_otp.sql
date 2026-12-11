-- 057: From BBA 08 onward, sign-up codes go to the email an admin uploaded with
-- the student ID, never to an address the student types. The account is created
-- as soon as the code and a password check out; the profile stays a draft (off
-- the directory) until the member adds a phone number.
--
-- BBA 01-07 keep the old flow: the student fills in the profile and the code
-- goes to the email they typed.
--
-- Admin uploads: each line can carry "ID, Name, Email". An ID already on the
-- roster that nobody has signed up with gets the email attached (or replaced).

-- ------------------------------------------------------------ which batches

CREATE OR REPLACE FUNCTION public.auth_batch_uses_seed_email(p_batch_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT coalesce((SELECT batch_number >= 8 FROM public.batches WHERE id = p_batch_id), false);
$fn$;
REVOKE ALL ON FUNCTION public.auth_batch_uses_seed_email(UUID) FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------ roll lookup

CREATE OR REPLACE FUNCTION public.lookup_student_roll(p_student_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_batch_name TEXT;
  v_year INTEGER;
  v_email_otp BOOLEAN;
BEGIN
  IF btrim(coalesce(p_student_id, '')) !~ '^[0-9]+$' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = btrim(p_student_id);

  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;

  v_email_otp := public.auth_batch_uses_seed_email(v_reg.batch_id);
  IF v_email_otp AND public.normalize_email(v_reg.seed_email) IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'no_email_on_file');
  END IF;

  SELECT display_name, graduation_year INTO v_batch_name, v_year
  FROM public.batches WHERE id = v_reg.batch_id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'available',
    'student_id', v_reg.student_id,
    'official_name', v_reg.official_name,
    'batch_id', v_reg.batch_id,
    'batch_name', v_batch_name,
    'graduation_year', v_year,
    'email_otp', v_email_otp
  );
END;
$function$;

-- ------------------------------------------------------------ issue code

CREATE OR REPLACE FUNCTION public.issue_auth_otp(p_purpose text, p_student_id text, p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
  v_email TEXT;
  v_name TEXT;
  v_last TIMESTAMPTZ;
  v_recent INTEGER;
  v_id UUID := gen_random_uuid();
  v_code TEXT;
  v_rnd BYTEA;
BEGIN
  IF p_purpose NOT IN ('login', 'signup') OR v_sid IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_sid;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF p_purpose = 'login' THEN
    IF v_reg.claimed_profile_id IS NULL OR v_reg.claim_status <> 'claimed' THEN
      RETURN jsonb_build_object('status', 'not_registered');
    END IF;
    SELECT contact_email, full_name INTO v_email, v_name
    FROM public.alumni_profiles WHERE id = v_reg.claimed_profile_id;
    v_email := public.normalize_email(v_email);
    IF v_email IS NULL THEN
      RETURN jsonb_build_object('status', 'no_email');
    END IF;
  ELSE
    IF v_reg.claimed_profile_id IS NOT NULL THEN
      RETURN jsonb_build_object('status', 'already_used');
    END IF;
    IF public.auth_batch_uses_seed_email(v_reg.batch_id) THEN
      -- BBA 08 onward: only the admin-uploaded address, whatever was typed.
      v_email := public.normalize_email(v_reg.seed_email);
      IF v_email IS NULL THEN
        RETURN jsonb_build_object('status', 'no_email_on_file');
      END IF;
    ELSE
      v_email := public.normalize_email(p_email);
      IF v_email IS NULL THEN
        RETURN jsonb_build_object('status', 'invalid_email');
      END IF;
    END IF;
    v_name := v_reg.official_name;
  END IF;

  SELECT max(created_at) INTO v_last
  FROM public.auth_otps WHERE purpose = p_purpose AND student_id = v_sid;
  IF v_last IS NOT NULL AND v_last > now() - interval '60 seconds' THEN
    RETURN jsonb_build_object(
      'status', 'wait',
      'retry_after', greatest(1, ceil(extract(epoch FROM (v_last + interval '60 seconds' - now())))::integer)
    );
  END IF;
  SELECT count(*) INTO v_recent
  FROM public.auth_otps
  WHERE purpose = p_purpose AND student_id = v_sid AND created_at > now() - interval '1 hour';
  IF v_recent >= 5 THEN
    RETURN jsonb_build_object('status', 'too_many');
  END IF;

  DELETE FROM public.auth_otps WHERE created_at < now() - interval '1 day';
  UPDATE public.auth_otps SET used_at = now()
  WHERE purpose = p_purpose AND student_id = v_sid AND used_at IS NULL;

  v_rnd := extensions.gen_random_bytes(4);
  v_code := lpad((
    (get_byte(v_rnd, 0)::bigint * 16777216
     + get_byte(v_rnd, 1)::bigint * 65536
     + get_byte(v_rnd, 2)::bigint * 256
     + get_byte(v_rnd, 3)::bigint) % 1000000
  )::text, 6, '0');

  INSERT INTO public.auth_otps (id, purpose, student_id, email, code_hash, expires_at)
  VALUES (
    v_id, p_purpose, v_sid, v_email,
    encode(sha256(convert_to(v_code || v_id::text, 'UTF8')), 'hex'),
    now() + interval '10 minutes'
  );

  RETURN jsonb_build_object(
    'status', 'ok', 'otp_id', v_id, 'code', v_code, 'email', v_email, 'name', coalesce(v_name, '')
  );
END;
$function$;

-- ------------------------------------------- BBA 08+: account from the code

/**
 * Creates the account from the emailed code and a password, before any profile
 * details. The profile is a draft (not listed) until a phone number is added.
 */
CREATE OR REPLACE FUNCTION public.register_student_with_code(p_student_id TEXT, p_code TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sid TEXT := public.auth_normalize_student_id(p_student_id);
  v_reg public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_email TEXT;
  v_name TEXT;
  v_slug TEXT;
  v_profile_id UUID;
  v_problem TEXT := public.auth_password_problem(p_password);
  v_status TEXT;
BEGIN
  IF v_sid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_problem IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'weak_password', 'message', v_problem);
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_sid FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;
  IF NOT public.auth_batch_uses_seed_email(v_reg.batch_id) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  v_email := public.normalize_email(v_reg.seed_email);
  IF v_email IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'no_email_on_file');
  END IF;

  v_status := public.auth_check_otp('signup', v_sid, p_code, v_email, true);
  IF v_status <> 'ok' THEN
    RETURN jsonb_build_object('success', false, 'status', v_status);
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = v_reg.batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This roll is not attached to an active batch';
  END IF;

  v_name := coalesce(nullif(btrim(coalesce(v_reg.official_name, '')), ''), 'New member');
  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'student';
  END IF;
  v_slug := v_slug || '-' || substr(v_reg.id::text, 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    contact_email, phone_local, graduation_year,
    profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    v_email, NULL, v_batch.graduation_year,
    'active', 'draft', 'unverified', 'student_onboarding'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_reg.id AND claimed_profile_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  PERFORM public.auth_store_password(v_reg.id, p_password);

  RETURN public.auth_payload(v_profile_id, public.auth_issue_session(v_profile_id))
    || jsonb_build_object('success', true);
END;
$fn$;
REVOKE ALL ON FUNCTION public.register_student_with_code(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_student_with_code(TEXT, TEXT, TEXT) TO anon, authenticated;

-- ------------------------------------------------------------ phone number

/**
 * Adds a phone number to a signed-in member's profile that has none. A number
 * already on the profile is not changed here. The first number also publishes
 * a draft sign-up and queues it for an admin to verify the ID.
 */
CREATE OR REPLACE FUNCTION public.set_profile_phone(p_token TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile_id UUID := public.auth_session_profile(p_token);
  v_phone TEXT := public.normalize_phone_number(p_phone);
  v_prof public.alumni_profiles%ROWTYPE;
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;

  SELECT * INTO v_prof FROM public.alumni_profiles WHERE id = v_profile_id FOR UPDATE;
  IF nullif(btrim(coalesce(v_prof.phone_local, '')), '') IS NOT NULL THEN
    RETURN public.auth_payload(v_profile_id, p_token) || jsonb_build_object('success', true, 'unchanged', true);
  END IF;

  UPDATE public.alumni_profiles
  SET phone_local = v_phone,
      publication_status = CASE WHEN publication_status = 'draft' THEN 'published' ELSE publication_status END,
      published_at = CASE WHEN publication_status = 'draft' THEN now() ELSE published_at END,
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.student_id_registry
  SET seed_phone = coalesce(seed_phone, v_phone),
      normalized_phone = v_phone,
      updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  IF v_prof.publication_status = 'draft' AND NOT EXISTS (
    SELECT 1 FROM public.submissions WHERE profile_id = v_profile_id AND submission_type = 'new_profile'
  ) THEN
    INSERT INTO public.submissions (
      profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
    ) VALUES (
      v_profile_id, 'new_profile', 'pending', 'student_onboarding', v_prof.full_name, v_phone, 1, now()
    );
  END IF;

  RETURN public.auth_payload(v_profile_id, p_token) || jsonb_build_object('success', true);
END;
$fn$;
REVOKE ALL ON FUNCTION public.set_profile_phone(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_profile_phone(TEXT, TEXT) TO anon, authenticated;

-- ------------------------------------------------------ admin upload: email

CREATE OR REPLACE FUNCTION public.preview_student_id_import(p_file_name text, p_rows jsonb, p_batch_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  v_set_name TEXT;
  v_set_email TEXT;
BEGIN
  IF NOT public.has_admin_access(ARRAY['batches','roster']::TEXT[]) THEN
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
    v_name := nullif(btrim(coalesce(v_row->>'name', v_row->>'official_name', '')), '');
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

    IF v_email IS NOT NULL AND public.normalize_email(v_email) IS NULL THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Invalid email'));
      CONTINUE;
    END IF;
    v_email := coalesce(public.normalize_email(v_email), v_email);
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
      -- Already on the roster: fill in a missing name, and attach the email
      -- while nobody has signed up with this ID.
      v_set_name := CASE
        WHEN v_name IS NOT NULL AND nullif(btrim(coalesce(v_existing.official_name, '')), '') IS NULL THEN v_name
        ELSE NULL END;
      v_set_email := CASE
        WHEN v_email IS NOT NULL AND v_existing.claimed_profile_id IS NULL
             AND v_email IS DISTINCT FROM lower(btrim(coalesce(v_existing.seed_email, ''))) THEN v_email
        ELSE NULL END;

      IF v_set_name IS NOT NULL OR v_set_email IS NOT NULL THEN
        v_valid := v_valid || jsonb_build_array(jsonb_build_object(
          'action', 'update_existing',
          'student_id', v_student_id,
          'official_name', v_set_name,
          'seed_email', v_set_email,
          'batch_id', v_existing.batch_id,
          'program_id', v_existing.program_id,
          'registry_id', v_existing.id
        ));
        CONTINUE;
      END IF;

      IF v_email IS NOT NULL AND v_existing.claimed_profile_id IS NOT NULL THEN
        v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object(
          'row', v_index,
          'student_id', v_student_id,
          'name', v_existing.official_name,
          'type', 'exact_duplicate',
          'message', 'Already signed up, so the email was not changed.'
        ));
      ELSIF v_email IS NOT NULL THEN
        v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object(
          'row', v_index,
          'student_id', v_student_id,
          'name', v_existing.official_name,
          'type', 'exact_duplicate',
          'message', 'Already on the roster with this email.'
        ));
      ELSIF nullif(btrim(coalesce(v_existing.official_name, '')), '') IS NOT NULL THEN
        v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object(
          'row', v_index,
          'student_id', v_student_id,
          'name', v_existing.official_name,
          'type', 'duplicate_both_exist',
          'message', 'Both student ID and name already exist in registry.'
        ));
      ELSE
        v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object(
          'row', v_index,
          'student_id', v_student_id,
          'type', 'exact_duplicate',
          'message', 'Student ID already exists on the roster.'
        ));
      END IF;
      CONTINUE;
    END IF;

    SELECT program_id INTO v_program_id FROM public.batches WHERE id = v_batch_id;
    v_valid := v_valid || jsonb_build_array(jsonb_build_object(
      'action', 'insert',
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
$function$;

CREATE OR REPLACE FUNCTION public.commit_student_id_import(p_import_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_imp public.student_id_imports%ROWTYPE;
  v_row JSONB;
  v_inserted INTEGER := 0;
  v_names_taken INTEGER := 0;
  v_emails_added INTEGER := 0;
  v_duplicates JSONB := '[]'::jsonb;
  v_summary JSONB;
  v_n INTEGER;
BEGIN
  IF NOT public.has_admin_access(ARRAY['batches','roster']::TEXT[]) THEN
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
    IF coalesce(v_row->>'action', '') IN ('update_name_only', 'update_existing') THEN
      IF nullif(btrim(coalesce(v_row->>'official_name', '')), '') IS NOT NULL THEN
        UPDATE public.student_id_registry
        SET official_name = btrim(v_row->>'official_name'),
            updated_by = auth.uid(),
            updated_at = now()
        WHERE student_id = v_row->>'student_id'
          AND (official_name IS NULL OR btrim(official_name) = '');
        GET DIAGNOSTICS v_n = ROW_COUNT;
        v_names_taken := v_names_taken + v_n;
      END IF;
      IF nullif(btrim(coalesce(v_row->>'seed_email', '')), '') IS NOT NULL THEN
        UPDATE public.student_id_registry
        SET seed_email = btrim(v_row->>'seed_email'),
            updated_by = auth.uid(),
            updated_at = now()
        WHERE student_id = v_row->>'student_id'
          AND claimed_profile_id IS NULL;
        GET DIAGNOSTICS v_n = ROW_COUNT;
        v_emails_added := v_emails_added + v_n;
      END IF;
      CONTINUE;
    END IF;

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
    'names_taken', v_names_taken,
    'emails_added', v_emails_added,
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
$function$;
