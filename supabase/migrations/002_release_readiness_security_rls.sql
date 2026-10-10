-- ==============================================================================
-- GOVERNANCE, PRIVACY, AND ATOMIC DIRECTORY OPERATIONS
-- Version: 2026.10.10_002
-- Safe to re-run. Adds columns only when missing. Does not delete profile rows.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.normalize_phone_number(raw_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  cleaned TEXT;
  compact TEXT;
BEGIN
  IF raw_phone IS NULL OR btrim(raw_phone) = '' THEN
    RETURN NULL;
  END IF;

  compact := regexp_replace(btrim(raw_phone), '[\s\-\(\)\.]', '', 'g');
  cleaned := compact;

  IF cleaned ~ '^\+880' THEN
    cleaned := substring(cleaned FROM 5);
  ELSIF cleaned ~ '^880' THEN
    cleaned := substring(cleaned FROM 4);
  END IF;

  IF cleaned ~ '^0' THEN
    cleaned := substring(cleaned FROM 2);
  END IF;

  IF cleaned ~ '^1[3-9][0-9]{8}$' THEN
    RETURN '+880' || cleaned;
  END IF;

  IF compact ~ '^\+[1-9][0-9]{8,14}$' THEN
    RETURN compact;
  END IF;

  RETURN NULL;
END;
$$;

ALTER TABLE public.student_id_registry
  ADD COLUMN IF NOT EXISTS official_name TEXT,
  ADD COLUMN IF NOT EXISTS seed_email TEXT,
  ADD COLUMN IF NOT EXISTS secondary_email TEXT,
  ADD COLUMN IF NOT EXISTS seed_phone TEXT,
  ADD COLUMN IF NOT EXISTS normalized_phone TEXT;

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS logo_url TEXT;

ALTER TABLE public.profile_accounts DROP CONSTRAINT IF EXISTS profile_accounts_auth_user_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS profile_accounts_one_active_auth_user
  ON public.profile_accounts (auth_user_id)
  WHERE status = 'active';

ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS normalized_phone TEXT,
  ADD COLUMN IF NOT EXISTS current_company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'super_admin';
$$;

CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_profile_id UUID,
  p_submission_id UUID,
  p_before JSONB,
  p_after JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    actor_user_id, actor_role, action, entity_type, entity_id,
    profile_id, submission_id, before_data, after_data
  ) VALUES (
    auth.uid(),
    public.current_user_role(),
    p_action,
    p_entity_type,
    p_entity_id,
    p_profile_id,
    p_submission_id,
    p_before,
    p_after
  );
END;
$$;

-- Remove open policies from schema.sql and the retired accessgrantor script.
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
  END LOOP;
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON
  public.academic_programs,
  public.batches,
  public.industries,
  public.companies,
  public.job_roles,
  public.job_functions,
  public.employment_types,
  public.activity_types,
  public.organizations,
  public.activities,
  public.institutions,
  public.skills,
  public.certifications
TO anon, authenticated;

GRANT SELECT ON
  public.employment_records,
  public.education_history,
  public.profile_social_links,
  public.alumni_activities
TO anon, authenticated;

GRANT SELECT (
  id, public_slug, full_name, preferred_name, program_id, batch_id,
  profile_photo_path, bio, division, district, upazila, union_name,
  academic_status, career_status, profile_state, publication_status,
  verification_status, source_type, published_at, created_at, updated_at
) ON public.alumni_profiles TO anon;

GRANT SELECT ON public.alumni_profiles TO authenticated;

GRANT SELECT ON
  public.user_roles,
  public.submissions,
  public.submission_versions,
  public.approval_events,
  public.student_id_registry,
  public.student_id_imports,
  public.student_id_claim_events,
  public.audit_logs,
  public.reference_data_suggestions
TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

-- Published directory rows only. Pending and private contact fields stay hidden.
CREATE POLICY "Published profiles are readable"
  ON public.alumni_profiles
  FOR SELECT
  TO anon, authenticated
  USING (
    (publication_status = 'published' AND profile_state = 'active')
    OR public.is_admin_or_super()
  );

CREATE POLICY "Published employment is readable"
  ON public.employment_records
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = employment_records.profile_id
        AND p.publication_status = 'published'
        AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published education is readable"
  ON public.education_history
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = education_history.profile_id
        AND p.publication_status = 'published'
        AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published social links are readable"
  ON public.profile_social_links
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = profile_social_links.profile_id
        AND p.publication_status = 'published'
        AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published activities are readable"
  ON public.alumni_activities
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = alumni_activities.profile_id
        AND p.publication_status = 'published'
        AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Active reference data is readable"
  ON public.companies FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active batches are readable"
  ON public.batches FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active programs are readable"
  ON public.academic_programs FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active industries are readable"
  ON public.industries FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active job roles are readable"
  ON public.job_roles FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_super());

DO $$
DECLARE
  catalog TEXT;
BEGIN
  FOREACH catalog IN ARRAY ARRAY[
    'job_functions', 'employment_types', 'activity_types', 'organizations',
    'activities', 'institutions', 'skills', 'certifications'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY "Catalog %1$s is readable" ON public.%1$I FOR SELECT TO anon, authenticated USING (true)',
      catalog
    );
  END LOOP;
END $$;

CREATE POLICY "Users read their own role"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "Authors and admins read submissions"
  ON public.submissions FOR SELECT TO authenticated
  USING (submitted_by = auth.uid() OR public.is_admin_or_super());

CREATE POLICY "Authors and admins read submission versions"
  ON public.submission_versions FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.submissions s
      WHERE s.id = submission_versions.submission_id
        AND s.submitted_by = auth.uid()
    )
  );

CREATE POLICY "Admins read approval events"
  ON public.approval_events FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Admins read the student registry"
  ON public.student_id_registry FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Super admins read student imports"
  ON public.student_id_imports FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Admins read claim history"
  ON public.student_id_claim_events FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Super admins read audit logs"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE OR REPLACE FUNCTION public.submit_alumni_data(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_phone TEXT;
  v_company_id UUID;
  v_company_name TEXT;
  v_submission_id UUID;
  v_version_id UUID;
  v_type TEXT;
BEGIN
  v_role := public.current_user_role();
  IF auth.uid() IS NULL OR v_role IS NULL OR v_role NOT IN ('viewer', 'alumni', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'Sign in as a Viewer before submitting alumni data';
  END IF;

  v_phone := public.normalize_phone_number(p_payload->>'submitter_phone');
  IF coalesce(p_payload->>'submitter_phone', '') <> '' AND v_phone IS NULL THEN
    RAISE EXCEPTION 'Invalid phone number';
  END IF;

  v_company_name := nullif(btrim(p_payload #>> '{submission_data,current_company}'), '');
  IF v_company_name IS NOT NULL THEN
    SELECT id INTO v_company_id
    FROM public.companies
    WHERE lower(name) = lower(v_company_name)
       OR lower(normalized_name) = lower(v_company_name)
    LIMIT 1;
  END IF;

  v_type := CASE
    WHEN p_payload->>'submission_type' IN ('new_profile', 'profile_update', 'employment_update', 'activity_update', 'education_update', 'reference_suggestion', 'other')
      THEN p_payload->>'submission_type'
    ELSE 'new_profile'
  END;

  INSERT INTO public.submissions (
    submission_type, status, submitted_by, submitted_as_role, source_type,
    summary, normalized_phone, current_company_id, submitted_at
  ) VALUES (
    v_type,
    'pending',
    auth.uid(),
    v_role,
    CASE WHEN v_role = 'viewer' THEN 'viewer_submission' ELSE 'alumni_self_submission' END,
    p_payload->>'submitter_name',
    v_phone,
    v_company_id,
    now()
  )
  RETURNING id INTO v_submission_id;

  INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
  VALUES (
    v_submission_id,
    1,
    p_payload || jsonb_build_object(
      'normalized_phone', v_phone,
      'submission_data',
      coalesce(p_payload->'submission_data', '{}'::jsonb) || jsonb_build_object('current_company_id', v_company_id)
    ),
    auth.uid()
  )
  RETURNING id INTO v_version_id;

  PERFORM public.write_audit_log(
    'SUBMISSION_CREATED',
    'submissions',
    v_submission_id,
    NULL,
    v_submission_id,
    NULL,
    jsonb_build_object('submitter_name', p_payload->>'submitter_name', 'role', v_role)
  );

  RETURN jsonb_build_object('success', true, 'submission_id', v_submission_id, 'version_id', v_version_id, 'status', 'pending');
END;
$$;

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
SET search_path = public
AS $$
DECLARE
  v_company_id UUID;
  v_slug TEXT;
  v_payload JSONB;
  v_version INTEGER;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can create a company during review';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.submissions WHERE id = p_submission_id AND status = 'pending') THEN
    RAISE EXCEPTION 'Pending submission not found';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(btrim(p_name)), '[^a-z0-9]+', '-', 'g'));
  INSERT INTO public.companies (name, normalized_name, slug, industry_id, headquarters, website_url, is_active, created_by)
  VALUES (btrim(p_name), lower(btrim(p_name)), v_slug || '-' || substr(uuid_generate_v4()::text, 1, 8), p_industry_id, p_city, nullif(btrim(p_website), ''), true, auth.uid())
  RETURNING id INTO v_company_id;

  SELECT payload, version_number INTO v_payload, v_version
  FROM public.submission_versions
  WHERE submission_id = p_submission_id
  ORDER BY version_number DESC
  LIMIT 1
  FOR UPDATE;

  v_payload := jsonb_set(
    coalesce(v_payload, '{}'::jsonb),
    '{submission_data,current_company_id}',
    to_jsonb(v_company_id::text),
    true
  );
  v_payload := jsonb_set(v_payload, '{submission_data,current_company}', to_jsonb(btrim(p_name)), true);

  INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
  VALUES (p_submission_id, coalesce(v_version, 0) + 1, v_payload, auth.uid());

  UPDATE public.submissions
  SET current_company_id = v_company_id, updated_at = now()
  WHERE id = p_submission_id;

  PERFORM public.write_audit_log(
    'SUBMISSION_COMPANY_RESOLVED', 'companies', v_company_id, NULL, p_submission_id,
    NULL, jsonb_build_object('company_id', v_company_id, 'company_name', btrim(p_name))
  );

  RETURN jsonb_build_object('success', true, 'company_id', v_company_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.save_and_approve_submission(
  p_submission_id UUID,
  p_edits JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_payload JSONB;
  v_company_name TEXT;
  v_company_id UUID;
  v_profile_id UUID;
  v_batch_id UUID;
  v_program_id UUID;
  v_slug TEXT;
  v_phone TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can approve a submission';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be approved';
  END IF;

  SELECT payload INTO v_payload
  FROM public.submission_versions
  WHERE submission_id = p_submission_id
  ORDER BY version_number DESC
  LIMIT 1;

  v_payload := coalesce(v_payload, '{}'::jsonb) || coalesce(p_edits, '{}'::jsonb);
  v_company_name := nullif(btrim(v_payload #>> '{submission_data,current_company}'), '');
  v_company_id := nullif(v_payload #>> '{submission_data,current_company_id}', '')::uuid;

  IF v_company_name IS NOT NULL AND v_company_id IS NULL THEN
    SELECT id INTO v_company_id
    FROM public.companies
    WHERE lower(name) = lower(v_company_name) OR lower(normalized_name) = lower(v_company_name)
    LIMIT 1;
    IF v_company_id IS NULL THEN
      RAISE EXCEPTION 'Unresolved reference: %', v_company_name;
    END IF;
  END IF;

  v_phone := public.normalize_phone_number(coalesce(p_edits->>'submitter_phone', v_payload->>'submitter_phone'));
  v_payload := jsonb_set(v_payload, '{submission_data,current_company_id}', coalesce(to_jsonb(v_company_id::text), 'null'::jsonb), true);
  v_payload := v_payload || jsonb_build_object('normalized_phone', v_phone);

  SELECT b.id, b.program_id INTO v_batch_id, v_program_id
  FROM public.batches b
  WHERE b.display_name ILIKE '%(' || coalesce(v_payload->>'batch_code', 'BB6') || ')%'
  ORDER BY b.batch_number
  LIMIT 1;

  IF v_batch_id IS NULL THEN
    RAISE EXCEPTION 'Batch % was not found', coalesce(v_payload->>'batch_code', '');
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(coalesce(v_payload->>'submitter_name', 'alumnus')), '[^a-z0-9]+', '-', 'g'))
    || '-' || lower(coalesce(v_payload->>'batch_code', 'profile'))
    || '-' || substr(p_submission_id::text, 1, 8);

  IF v_sub.profile_id IS NOT NULL AND v_sub.submission_type = 'profile_update' THEN
    UPDATE public.alumni_profiles
    SET
      full_name = coalesce(v_payload->>'submitter_name', full_name),
      preferred_name = coalesce(v_payload->>'submitter_name', preferred_name),
      bio = coalesce(v_payload #>> '{submission_data,bio}', bio),
      phone_local = coalesce(v_phone, phone_local),
      publication_status = 'published',
      profile_state = 'active',
      published_by = auth.uid(),
      published_at = now(),
      updated_by = auth.uid(),
      updated_at = now()
    WHERE id = v_sub.profile_id
    RETURNING id INTO v_profile_id;
  ELSE
    INSERT INTO public.alumni_profiles (
      public_slug, full_name, preferred_name, program_id, batch_id,
      bio, district, contact_email, phone_local,
      profile_state, publication_status, verification_status, source_type,
      created_by, published_by, published_at
    ) VALUES (
      v_slug,
      coalesce(v_payload->>'submitter_name', 'Alumni'),
      v_payload->>'submitter_name',
      v_program_id,
      v_batch_id,
      v_payload #>> '{submission_data,bio}',
      v_payload #>> '{submission_data,district}',
      v_payload->>'submitter_email',
      v_phone,
      'active',
      'published',
      'admin_verified',
      'viewer_submission',
      auth.uid(),
      auth.uid(),
      now()
    )
    RETURNING id INTO v_profile_id;
  END IF;

  IF v_company_id IS NOT NULL THEN
    INSERT INTO public.employment_records (
      profile_id, company_id, custom_job_title, is_current, created_by
    ) VALUES (
      v_profile_id,
      v_company_id,
      coalesce(v_payload #>> '{submission_data,current_role}', 'Professional'),
      true,
      auth.uid()
    );
  END IF;

  INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
  SELECT p_submission_id, coalesce(max(version_number), 0) + 1, v_payload, auth.uid()
  FROM public.submission_versions
  WHERE submission_id = p_submission_id;

  UPDATE public.submissions
  SET
    status = 'approved',
    profile_id = v_profile_id,
    current_company_id = v_company_id,
    normalized_phone = v_phone,
    reviewed_by = auth.uid(),
    reviewed_at = now(),
    review_note = coalesce(p_edits->>'notes', review_note),
    updated_at = now()
  WHERE id = p_submission_id;

  INSERT INTO public.approval_events (submission_id, action, actor_user_id, note)
  VALUES (p_submission_id, 'approved', auth.uid(), p_edits->>'notes');

  PERFORM public.write_audit_log(
    'SUBMISSION_APPROVED_AND_PUBLISHED', 'submissions', p_submission_id, v_profile_id, p_submission_id,
    NULL, jsonb_build_object('profile_id', v_profile_id, 'company_id', v_company_id, 'slug', v_slug)
  );

  RETURN jsonb_build_object('success', true, 'profile_id', v_profile_id, 'slug', v_slug);
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_pending_submission(p_submission_id UUID, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status TEXT;
  v_name TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a submission';
  END IF;

  SELECT status, summary INTO v_status, v_name
  FROM public.submissions
  WHERE id = p_submission_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be deleted';
  END IF;

  UPDATE public.submissions
  SET status = 'deleted', review_note = coalesce(p_reason, review_note), reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  WHERE id = p_submission_id;

  INSERT INTO public.approval_events (submission_id, action, actor_user_id, note)
  VALUES (p_submission_id, 'deleted', auth.uid(), p_reason);

  PERFORM public.write_audit_log(
    'SUBMISSION_DELETED', 'submissions', p_submission_id, NULL, p_submission_id,
    jsonb_build_object('status', 'pending', 'summary', v_name),
    jsonb_build_object('status', 'deleted', 'reason', p_reason)
  );

  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.import_student_ids(p_file_name TEXT, p_rows JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row JSONB;
  v_index INTEGER := 0;
  v_student_id TEXT;
  v_name TEXT;
  v_email TEXT;
  v_phone TEXT;
  v_batch_code TEXT;
  v_batch_id UUID;
  v_program_id UUID;
  v_existing public.student_id_registry%ROWTYPE;
  v_errors JSONB := '[]'::jsonb;
  v_duplicates JSONB := '[]'::jsonb;
  v_inserted INTEGER := 0;
  v_import_id UUID;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can import student IDs';
  END IF;

  INSERT INTO public.student_id_imports (file_name, uploaded_by, status)
  VALUES (coalesce(nullif(btrim(p_file_name), ''), 'student-id-import.csv'), auth.uid(), 'preview')
  RETURNING id INTO v_import_id;

  FOR v_row IN SELECT value FROM jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
  LOOP
    v_index := v_index + 1;
    v_student_id := btrim(v_row->>'student_id');
    v_name := btrim(v_row->>'name');
    v_email := nullif(btrim(v_row->>'email'), '');
    v_phone := public.normalize_phone_number(v_row->>'phone');
    v_batch_code := coalesce(nullif(btrim(v_row->>'batch_code'), ''), 'BB6');

    IF v_student_id !~ '^[0-9]{7,12}$' THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Student ID must be 7 to 12 digits'));
      CONTINUE;
    END IF;
    IF v_name IS NULL OR char_length(v_name) < 2 THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Official name is required'));
      CONTINUE;
    END IF;
    IF v_email IS NOT NULL AND v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Invalid email'));
      CONTINUE;
    END IF;
    IF nullif(btrim(coalesce(v_row->>'phone', '')), '') IS NOT NULL AND v_phone IS NULL THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Invalid phone number'));
      CONTINUE;
    END IF;

    SELECT * INTO v_existing FROM public.student_id_registry WHERE student_id = v_student_id;
    IF FOUND THEN
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object(
        'student_id', v_student_id,
        'type', CASE
          WHEN v_email IS NOT NULL AND lower(coalesce(v_existing.seed_email, '')) <> lower(v_email) THEN 'conflicting_contact'
          WHEN lower(coalesce(v_existing.official_name, '')) <> lower(v_name) THEN 'name_discrepancy'
          ELSE 'exact_duplicate'
        END,
        'claim_status', v_existing.claim_status
      ));
      CONTINUE;
    END IF;

    SELECT id, program_id INTO v_batch_id, v_program_id
    FROM public.batches
    WHERE display_name ILIKE '%(' || v_batch_code || ')%'
    LIMIT 1;

    IF v_batch_id IS NULL THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_index, 'student_id', v_student_id, 'error', 'Unknown batch'));
      CONTINUE;
    END IF;

    INSERT INTO public.student_id_registry (
      student_id, program_id, batch_id, import_id, claim_status, enabled,
      official_name, seed_email, seed_phone, normalized_phone, created_by
    ) VALUES (
      v_student_id, v_program_id, v_batch_id, v_import_id, 'available', true,
      v_name, v_email, v_row->>'phone', v_phone, auth.uid()
    );
    v_inserted := v_inserted + 1;
  END LOOP;

  UPDATE public.student_id_imports
  SET
    status = CASE WHEN jsonb_array_length(v_errors) > 0 THEN 'completed_with_errors' ELSE 'completed' END,
    total_rows = v_index,
    valid_rows = v_inserted + jsonb_array_length(v_duplicates),
    inserted_rows = v_inserted,
    duplicate_rows = jsonb_array_length(v_duplicates),
    invalid_rows = jsonb_array_length(v_errors),
    error_report = v_errors || v_duplicates,
    completed_at = now()
  WHERE id = v_import_id;

  PERFORM public.write_audit_log(
    'STUDENT_IDS_IMPORTED', 'student_id_imports', v_import_id, NULL, NULL,
    NULL, jsonb_build_object('inserted', v_inserted, 'errors', jsonb_array_length(v_errors), 'duplicates', jsonb_array_length(v_duplicates))
  );

  RETURN jsonb_build_object(
    'success', true,
    'import_id', v_import_id,
    'inserted', v_inserted,
    'errors', v_errors,
    'duplicates', v_duplicates
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_student_id(
  p_student_id TEXT,
  p_email TEXT,
  p_display_name TEXT,
  p_phone TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
  v_phone TEXT;
  v_updated INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in before claiming a student ID';
  END IF;

  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = btrim(p_student_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_reg.claim_status = 'claimed' OR v_reg.claimed_auth_user_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_claimed');
  END IF;
  IF v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'disabled');
  END IF;
  IF v_reg.seed_email IS NOT NULL
     AND lower(v_reg.seed_email) <> lower(btrim(p_email))
     AND lower(coalesce(v_reg.secondary_email, '')) <> lower(btrim(p_email)) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found', 'message', 'Email does not match the institutional record');
  END IF;

  v_phone := public.normalize_phone_number(coalesce(p_phone, v_reg.seed_phone));
  v_slug := trim(both '-' FROM regexp_replace(lower(coalesce(nullif(btrim(p_display_name), ''), v_reg.official_name, 'alumnus')), '[^a-z0-9]+', '-', 'g'))
    || '-' || substr(v_reg.id::text, 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    contact_email, phone_local, profile_state, publication_status, verification_status,
    source_type, created_by, published_by, published_at
  ) VALUES (
    v_slug,
    coalesce(v_reg.official_name, p_display_name, 'Alumni'),
    coalesce(nullif(btrim(p_display_name), ''), v_reg.official_name),
    v_reg.program_id,
    v_reg.batch_id,
    v_reg.id,
    lower(btrim(p_email)),
    v_phone,
    'active',
    'published',
    'student_id_verified',
    'student_onboarding',
    auth.uid(),
    auth.uid(),
    now()
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET
    claim_status = 'claimed',
    claimed_profile_id = v_profile_id,
    claimed_auth_user_id = auth.uid(),
    claimed_at = now(),
    updated_by = auth.uid(),
    updated_at = now()
  WHERE id = v_reg.id
    AND claim_status = 'available'
    AND claimed_auth_user_id IS NULL;
  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated <> 1 THEN
    RAISE EXCEPTION 'This student ID was claimed by another request';
  END IF;

  INSERT INTO public.profile_accounts (profile_id, auth_user_id, status, linked_by)
  VALUES (v_profile_id, auth.uid(), 'active', auth.uid())
  ON CONFLICT (profile_id) DO NOTHING;

  INSERT INTO public.student_id_claim_events (
    student_id_registry_id, event_type, actor_user_id, related_profile_id, related_auth_user_id, metadata
  ) VALUES (
    v_reg.id, 'claim_completed', auth.uid(), v_profile_id, auth.uid(),
    jsonb_build_object('student_id', v_reg.student_id)
  );

  PERFORM public.write_audit_log(
    'STUDENT_ID_CLAIMED', 'student_id_registry', v_reg.id, v_profile_id, NULL,
    jsonb_build_object('claim_status', 'available'),
    jsonb_build_object('claim_status', 'claimed', 'profile_id', v_profile_id)
  );

  RETURN jsonb_build_object('success', true, 'status', 'claimed', 'profile_id', v_profile_id, 'slug', v_slug);
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_student_id_claim(p_student_id TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can reset a claim';
  END IF;

  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = btrim(p_student_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student ID not found';
  END IF;
  IF v_reg.claim_status <> 'claimed' THEN
    RAISE EXCEPTION 'Student ID is not currently claimed';
  END IF;

  UPDATE public.student_id_registry
  SET
    claim_status = 'available',
    claimed_profile_id = NULL,
    claimed_auth_user_id = NULL,
    claimed_at = NULL,
    updated_by = auth.uid(),
    updated_at = now()
  WHERE id = v_reg.id;

  UPDATE public.profile_accounts
  SET status = 'revoked', revoked_by = auth.uid(), revoked_at = now()
  WHERE profile_id = v_reg.claimed_profile_id
     OR auth_user_id = v_reg.claimed_auth_user_id;

  INSERT INTO public.student_id_claim_events (
    student_id_registry_id, event_type, actor_user_id, related_profile_id, related_auth_user_id, reason, metadata
  ) VALUES (
    v_reg.id, 'claim_reset', auth.uid(), v_reg.claimed_profile_id, v_reg.claimed_auth_user_id, p_reason,
    jsonb_build_object(
      'previous_claim', jsonb_build_object(
        'claimed_at', v_reg.claimed_at,
        'claimed_auth_user_id', v_reg.claimed_auth_user_id,
        'claimed_profile_id', v_reg.claimed_profile_id,
        'official_name', v_reg.official_name
      )
    )
  );

  PERFORM public.write_audit_log(
    'CLAIM_REVOKED_AND_RESET', 'student_id_registry', v_reg.id, v_reg.claimed_profile_id, NULL,
    jsonb_build_object('claimed_at', v_reg.claimed_at, 'claimed_auth_user_id', v_reg.claimed_auth_user_id),
    jsonb_build_object('claim_status', 'available', 'reason', p_reason)
  );

  RETURN jsonb_build_object('success', true, 'student_id', v_reg.student_id);
END;
$$;

REVOKE ALL ON FUNCTION public.normalize_phone_number(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.write_audit_log(TEXT, TEXT, UUID, UUID, UUID, JSONB, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.submit_alumni_data(JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_company_for_submission(UUID, TEXT, UUID, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_and_approve_submission(UUID, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_pending_submission(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.import_student_ids(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_student_id(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reset_student_id_claim(TEXT, TEXT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.normalize_phone_number(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_data(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_company_for_submission(UUID, TEXT, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_and_approve_submission(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_pending_submission(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_student_ids(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_student_id(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_student_id_claim(TEXT, TEXT) TO authenticated;

INSERT INTO public.site_settings (setting_key, setting_value, description)
VALUES ('schema_version', '"2026.10.10_002"'::jsonb, 'Applied governance migration')
ON CONFLICT (setting_key) DO UPDATE
SET setting_value = EXCLUDED.setting_value, description = EXCLUDED.description, updated_at = now();

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'alumni_profiles', 'companies', 'industries', 'batches', 'job_roles',
    'employment_records', 'education_history', 'profile_social_links', 'alumni_activities'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = t) THEN
      EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', t);
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
      END IF;
    END IF;
  END LOOP;
END $$;
