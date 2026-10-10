-- Approval, claim, import, administration, grants, and policies.

CREATE OR REPLACE FUNCTION public.save_and_approve_submission(
  p_submission_id UUID,
  p_edits JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_payload JSONB;
  v_original JSONB;
  v_phone TEXT;
  v_batch_id UUID;
  v_program_id UUID;
  v_profile_id UUID;
  v_slug TEXT;
  v_version_id UUID;
  v_version_number INTEGER;
  v_company_id UUID;
  v_role_id UUID;
  v_batch_number INTEGER;
  v_full_name TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can approve a submission';
  END IF;
  IF octet_length(coalesce(p_edits, '{}'::jsonb)::text) > 200000 THEN
    RAISE EXCEPTION 'Payload is too large';
  END IF;
  IF p_edits->>'expected_version' IS NULL OR p_edits->>'expected_version' !~ '^[0-9]+$' THEN
    RAISE EXCEPTION 'expected_version is required';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be approved';
  END IF;
  IF (p_edits->>'expected_version')::integer <> v_sub.current_version THEN
    RAISE EXCEPTION 'This submission changed. Review version % again.', v_sub.current_version;
  END IF;
  IF v_sub.source_type NOT IN (
    'student_onboarding', 'alumni_self_submission', 'viewer_submission',
    'admin_entry', 'super_admin_entry', 'import'
  ) THEN
    RAISE EXCEPTION 'Invalid submission source';
  END IF;

  SELECT id, payload, version_number INTO v_version_id, v_original, v_version_number
  FROM public.submission_versions
  WHERE submission_id = p_submission_id AND version_number = v_sub.current_version
  FOR UPDATE;
  IF v_version_id IS NULL THEN
    RAISE EXCEPTION 'Submission version % was not found', v_sub.current_version;
  END IF;

  v_payload := CASE WHEN p_edits ? 'snapshot' THEN p_edits->'snapshot' ELSE v_original END;
  v_phone := public.normalize_phone_number(coalesce(v_payload #>> '{profile,phone_local}', v_payload->>'submitter_phone'));
  IF coalesce(v_payload->>'submitter_phone', v_payload #>> '{profile,phone_local}', '') <> '' AND v_phone IS NULL THEN
    RAISE EXCEPTION 'Invalid phone number';
  END IF;

  IF NOT (v_payload ? 'profile') THEN
    v_payload := jsonb_set(
      v_payload,
      '{profile}',
      jsonb_strip_nulls(jsonb_build_object(
        'full_name', v_payload->>'submitter_name',
        'preferred_name', v_payload->>'submitter_name',
        'bio', v_payload #>> '{submission_data,bio}',
        'division', v_payload #>> '{submission_data,division}',
        'district', v_payload #>> '{submission_data,district}',
        'upazila', v_payload #>> '{submission_data,upazila}',
        'union_name', v_payload #>> '{submission_data,union_name}',
        'contact_email', v_payload->>'submitter_email',
        'phone_local', v_phone,
        'profile_photo_path', v_payload #>> '{submission_data,profile_photo_path}'
      )),
      true
    );
  END IF;

  IF NOT (v_payload ? 'employment') THEN
    v_company_id := public.safe_uuid(v_payload #>> '{submission_data,current_company_id}');
    v_role_id := public.safe_uuid(coalesce(
      v_payload #>> '{submission_data,job_role_id}',
      v_payload #>> '{submission_data,current_role_id}'
    ));
    IF nullif(btrim(coalesce(v_payload #>> '{submission_data,current_company}', '')), '') IS NOT NULL
       OR nullif(btrim(coalesce(v_payload #>> '{submission_data,current_role}', '')), '') IS NOT NULL
       OR v_company_id IS NOT NULL
       OR v_role_id IS NOT NULL THEN
      IF v_company_id IS NULL OR v_role_id IS NULL THEN
        RAISE EXCEPTION 'Unresolved company or job role';
      END IF;
      v_payload := jsonb_set(
        v_payload,
        '{employment}',
        jsonb_build_array(jsonb_build_object(
          'company_id', v_company_id,
          'job_role_id', v_role_id,
          'is_current', true,
          'location_text', v_payload #>> '{submission_data,city}'
        )),
        true
      );
    END IF;
  END IF;

  v_batch_id := public.resolve_batch_id(v_payload);
  IF v_batch_id IS NULL AND v_sub.profile_id IS NOT NULL THEN
    SELECT batch_id INTO v_batch_id FROM public.alumni_profiles WHERE id = v_sub.profile_id;
  END IF;
  IF v_batch_id IS NULL THEN
    RAISE EXCEPTION 'Batch must be a batch_id or batch_number';
  END IF;
  SELECT program_id, batch_number INTO v_program_id, v_batch_number
  FROM public.batches WHERE id = v_batch_id;
  IF v_program_id IS NULL THEN
    RAISE EXCEPTION 'Batch was not found';
  END IF;

  v_full_name := coalesce(v_payload #>> '{profile,full_name}', v_payload->>'submitter_name', 'Alumni');
  v_slug := trim(both '-' FROM regexp_replace(lower(v_full_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'alumnus';
  END IF;
  v_slug := v_slug || '-bb' || coalesce(v_batch_number::text, 'batch') || '-' || substr(p_submission_id::text, 1, 8);

  IF v_payload IS DISTINCT FROM v_original OR (p_edits ? 'snapshot') THEN
    INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
    VALUES (p_submission_id, v_version_number + 1, v_payload, auth.uid())
    RETURNING id, version_number INTO v_version_id, v_version_number;
    UPDATE public.submissions SET current_version = v_version_number, updated_at = now()
    WHERE id = p_submission_id;
  END IF;

  v_profile_id := v_sub.profile_id;
  IF v_profile_id IS NULL THEN
    INSERT INTO public.alumni_profiles (
      public_slug, full_name, program_id, batch_id, profile_state, publication_status,
      verification_status, source_type, created_by
    ) VALUES (
      v_slug, v_full_name, v_program_id, v_batch_id, 'active', 'pending_review',
      'unverified', v_sub.source_type, auth.uid()
    )
    RETURNING id INTO v_profile_id;
  END IF;

  PERFORM public.apply_submission_snapshot(v_profile_id, v_payload, v_batch_id, v_program_id);

  UPDATE public.alumni_profiles
  SET publication_status = 'published',
      profile_state = 'active',
      verification_status = 'admin_verified',
      source_type = v_sub.source_type,
      published_by = auth.uid(),
      published_at = now(),
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.submissions
  SET status = 'approved',
      profile_id = v_profile_id,
      current_company_id = coalesce(v_company_id, current_company_id),
      normalized_phone = v_phone,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = coalesce(p_edits->>'notes', review_note),
      current_version = v_version_number,
      updated_at = now()
  WHERE id = p_submission_id;

  INSERT INTO public.approval_events (submission_id, submission_version_id, action, actor_user_id, note)
  VALUES (p_submission_id, v_version_id, 'approved', auth.uid(), p_edits->>'notes');

  PERFORM public.write_audit_log(
    'SUBMISSION_APPROVED_AND_PUBLISHED', 'submissions', p_submission_id, v_profile_id, p_submission_id,
    NULL, jsonb_build_object('profile_id', v_profile_id, 'version_id', v_version_id, 'source_type', v_sub.source_type)
  );

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile_id,
    'slug', (SELECT public_slug FROM public.alumni_profiles WHERE id = v_profile_id),
    'submission_version_id', v_version_id
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.delete_pending_submission(
  p_submission_id UUID,
  p_reason TEXT,
  p_expected_version INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_reason TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a submission';
  END IF;
  v_reason := public.require_reason(p_reason);

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be deleted';
  END IF;
  IF p_expected_version IS NOT NULL AND p_expected_version <> v_sub.current_version THEN
    RAISE EXCEPTION 'This submission changed. Review version % again.', v_sub.current_version;
  END IF;

  UPDATE public.submissions
  SET status = 'deleted', review_note = v_reason, reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  WHERE id = p_submission_id;

  INSERT INTO public.approval_events (submission_id, action, actor_user_id, note)
  VALUES (p_submission_id, 'deleted', auth.uid(), v_reason);

  PERFORM public.write_audit_log(
    'SUBMISSION_DELETED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', 'pending', 'summary', v_sub.summary),
    jsonb_build_object('status', 'deleted', 'reason', v_reason)
  );
  RETURN jsonb_build_object('success', true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.review_submission_decision(
  p_submission_id UUID,
  p_action TEXT,
  p_note TEXT,
  p_expected_version INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_note TEXT;
  v_status TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can review a submission';
  END IF;
  IF p_action NOT IN ('rejected', 'returned_for_changes') THEN
    RAISE EXCEPTION 'Unsupported review action';
  END IF;
  v_note := public.require_reason(p_note);

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be reviewed';
  END IF;
  IF p_expected_version IS NULL OR p_expected_version <> v_sub.current_version THEN
    RAISE EXCEPTION 'This submission changed. Review version % again.', v_sub.current_version;
  END IF;

  v_status := CASE WHEN p_action = 'rejected' THEN 'rejected' ELSE 'draft' END;
  UPDATE public.submissions
  SET status = v_status, review_note = v_note, reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  WHERE id = p_submission_id;

  INSERT INTO public.approval_events (submission_id, action, actor_user_id, note)
  VALUES (p_submission_id, p_action, auth.uid(), v_note);

  PERFORM public.write_audit_log(
    'SUBMISSION_REVIEWED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', v_status, 'action', p_action, 'note', v_note)
  );
  RETURN jsonb_build_object('success', true, 'status', v_status);
END;
$fn$;

DROP FUNCTION IF EXISTS public.claim_student_id(TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.claim_student_id(
  p_student_id TEXT,
  p_full_name TEXT,
  p_phone TEXT,
  p_district TEXT,
  p_upazila TEXT,
  p_union_name TEXT,
  p_photo_path TEXT,
  p_division TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_email TEXT;
  v_confirmed TIMESTAMPTZ;
  v_phone TEXT;
  v_profile_id UUID;
  v_slug TEXT;
  v_submission_id UUID;
  v_version INTEGER;
  v_payload JSONB;
  v_photo TEXT;
  v_attempts INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in before claiming a student ID';
  END IF;

  SELECT count(*) INTO v_attempts
  FROM public.student_id_claim_attempts
  WHERE actor_user_id = auth.uid()
    AND created_at > now() - interval '15 minutes'
    AND outcome <> 'claimed';
  IF v_attempts >= 8 THEN
    RETURN jsonb_build_object('success', false, 'status', 'rate_limited');
  END IF;

  SELECT email, email_confirmed_at INTO v_email, v_confirmed
  FROM auth.users WHERE id = auth.uid();
  IF v_email IS NULL OR v_confirmed IS NULL THEN
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'email_unverified');
    RETURN jsonb_build_object('success', false, 'status', 'email_unverified');
  END IF;

  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = btrim(p_student_id)
  FOR UPDATE;

  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'unavailable');
    RETURN jsonb_build_object('success', false, 'status', 'unavailable');
  END IF;

  IF v_reg.claim_status = 'claimed' OR v_reg.claimed_auth_user_id IS NOT NULL THEN
    IF v_reg.claimed_auth_user_id = auth.uid() THEN
      RETURN jsonb_build_object('success', false, 'status', 'already_claimed', 'profile_id', v_reg.claimed_profile_id);
    END IF;
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'unavailable');
    RETURN jsonb_build_object('success', false, 'status', 'unavailable');
  END IF;

  IF v_reg.seed_email IS NULL AND v_reg.secondary_email IS NULL THEN
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'manual_verification_required');
    INSERT INTO public.student_id_claim_events (
      student_id_registry_id, event_type, actor_user_id, reason, metadata
    ) VALUES (
      v_reg.id, 'claim_failed', auth.uid(), 'manual_verification_required',
      jsonb_build_object('student_id', v_reg.student_id)
    );
    RETURN jsonb_build_object('success', false, 'status', 'manual_verification_required');
  END IF;

  IF lower(coalesce(v_reg.seed_email, '')) <> lower(v_email)
     AND lower(coalesce(v_reg.secondary_email, '')) <> lower(v_email) THEN
    INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'unavailable');
    RETURN jsonb_build_object('success', false, 'status', 'unavailable');
  END IF;

  IF nullif(btrim(coalesce(p_full_name, '')), '') IS NULL OR char_length(btrim(p_full_name)) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF nullif(btrim(coalesce(p_district, '')), '') IS NULL
     OR nullif(btrim(coalesce(p_upazila, '')), '') IS NULL
     OR nullif(btrim(coalesce(p_union_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'District, upazila, and union are required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'A Bangladesh local mobile number is required';
  END IF;

  v_photo := btrim(coalesce(p_photo_path, ''));
  IF v_photo = '' OR v_photo !~ '^[A-Za-z0-9][A-Za-z0-9/_.-]{0,240}$' OR v_photo ~ '\.\.|\\|://' THEN
    RAISE EXCEPTION 'Invalid photo path';
  END IF;
  IF v_photo NOT LIKE auth.uid()::text || '/%' THEN
    RAISE EXCEPTION 'Photo path must belong to the signed-in user';
  END IF;
  IF to_regclass('storage.objects') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM storage.objects
    WHERE bucket_id = 'profile-photos' AND name = v_photo
  ) THEN
    RAISE EXCEPTION 'Upload the profile photo before claiming the student ID';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profile_accounts pa
    WHERE pa.auth_user_id = auth.uid()
      AND pa.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM public.alumni_profiles p
        WHERE p.id = pa.profile_id AND p.student_id_registry_id = v_reg.id
      )
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'account_already_linked');
  END IF;

  SELECT id INTO v_profile_id FROM public.alumni_profiles WHERE student_id_registry_id = v_reg.id;
  v_slug := trim(both '-' FROM regexp_replace(lower(btrim(p_full_name)), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'alumnus';
  END IF;
  v_slug := v_slug || '-' || substr(v_reg.id::text, 1, 8);

  IF v_profile_id IS NULL THEN
    INSERT INTO public.alumni_profiles (
      public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
      profile_photo_path, division, district, upazila, union_name, contact_email, phone_local,
      profile_state, publication_status, verification_status, source_type, created_by
    ) VALUES (
      v_slug, btrim(p_full_name), btrim(p_full_name), v_reg.program_id, v_reg.batch_id, v_reg.id,
      v_photo, nullif(btrim(coalesce(p_division, '')), ''), btrim(p_district), btrim(p_upazila), btrim(p_union_name),
      lower(v_email), v_phone, 'active', 'pending_review', 'student_id_verified', 'student_onboarding', auth.uid()
    )
    RETURNING id INTO v_profile_id;
  ELSE
    UPDATE public.alumni_profiles
    SET full_name = btrim(p_full_name),
        preferred_name = btrim(p_full_name),
        profile_photo_path = v_photo,
        division = nullif(btrim(coalesce(p_division, '')), ''),
        district = btrim(p_district),
        upazila = btrim(p_upazila),
        union_name = btrim(p_union_name),
        contact_email = lower(v_email),
        phone_local = v_phone,
        publication_status = 'pending_review',
        published_by = NULL,
        published_at = NULL,
        verification_status = 'student_id_verified',
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = v_profile_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profile_accounts
    WHERE profile_id = v_profile_id AND auth_user_id = auth.uid() AND status = 'active'
  ) THEN
    INSERT INTO public.profile_accounts (profile_id, auth_user_id, status, linked_by)
    VALUES (v_profile_id, auth.uid(), 'active', auth.uid());
    INSERT INTO public.profile_account_events (profile_id, auth_user_id, event_type, actor_user_id, reason)
    VALUES (v_profile_id, auth.uid(), 'linked', auth.uid(), 'Student ID claim');
  END IF;

  v_payload := jsonb_build_object(
    'contract_version', 1,
    'submitter_name', btrim(p_full_name),
    'submitter_email', lower(v_email),
    'submitter_phone', v_phone,
    'normalized_phone', v_phone,
    'batch_id', v_reg.batch_id,
    'source_type', 'student_onboarding',
    'profile', jsonb_build_object(
      'full_name', btrim(p_full_name),
      'preferred_name', btrim(p_full_name),
      'division', nullif(btrim(coalesce(p_division, '')), ''),
      'district', btrim(p_district),
      'upazila', btrim(p_upazila),
      'union_name', btrim(p_union_name),
      'contact_email', lower(v_email),
      'phone_local', v_phone,
      'profile_photo_path', v_photo,
      'share_contact_email', false,
      'share_phone', false
    ),
    'employment', '[]'::jsonb,
    'education', '[]'::jsonb,
    'activities', '[]'::jsonb,
    'social_links', '[]'::jsonb,
    'skills', '[]'::jsonb,
    'certifications', '[]'::jsonb,
    'achievements', '[]'::jsonb,
    'custom_fields', '[]'::jsonb
  );

  SELECT id, current_version INTO v_submission_id, v_version
  FROM public.submissions
  WHERE profile_id = v_profile_id AND status = 'pending' AND submission_type = 'new_profile'
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_submission_id IS NULL THEN
    INSERT INTO public.submissions (
      profile_id, submission_type, status, submitted_by, submitted_as_role, source_type,
      summary, normalized_phone, current_version, submitted_at
    ) VALUES (
      v_profile_id, 'new_profile', 'pending', auth.uid(), public.current_user_role(), 'student_onboarding',
      btrim(p_full_name), v_phone, 1, now()
    )
    RETURNING id INTO v_submission_id;
    v_version := 0;
  END IF;

  INSERT INTO public.submission_versions (submission_id, version_number, payload, created_by)
  VALUES (v_submission_id, coalesce(v_version, 0) + 1, v_payload, auth.uid());
  UPDATE public.submissions
  SET current_version = coalesce(v_version, 0) + 1, normalized_phone = v_phone, updated_at = now()
  WHERE id = v_submission_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_auth_user_id = auth.uid(),
      claimed_at = now(),
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = v_reg.id AND claim_status = 'available' AND claimed_auth_user_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This student ID was claimed by another request';
  END IF;

  INSERT INTO public.student_id_claim_events (
    student_id_registry_id, event_type, actor_user_id, related_profile_id, related_auth_user_id, metadata
  ) VALUES (
    v_reg.id, 'claim_completed', auth.uid(), v_profile_id, auth.uid(),
    jsonb_build_object('student_id', v_reg.student_id, 'publication_status', 'pending_review')
  );
  INSERT INTO public.student_id_claim_attempts (actor_user_id, outcome) VALUES (auth.uid(), 'claimed');

  PERFORM public.write_audit_log(
    'STUDENT_ID_CLAIMED', 'student_id_registry', v_reg.id, v_profile_id, v_submission_id,
    jsonb_build_object('claim_status', 'available'),
    jsonb_build_object('claim_status', 'claimed', 'profile_id', v_profile_id, 'publication_status', 'pending_review')
  );

  RETURN jsonb_build_object(
    'success', true,
    'status', 'pending_review',
    'profile_id', v_profile_id,
    'submission_id', v_submission_id,
    'slug', v_slug
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.reset_student_id_claim(p_student_id TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_reason TEXT;
  v_link public.profile_accounts%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can reset a claim';
  END IF;
  v_reason := public.require_reason(p_reason);

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = btrim(p_student_id) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student ID not found';
  END IF;
  IF v_reg.claim_status <> 'claimed' THEN
    RAISE EXCEPTION 'Student ID is not currently claimed';
  END IF;

  FOR v_link IN
    SELECT * FROM public.profile_accounts
    WHERE status = 'active'
      AND (profile_id = v_reg.claimed_profile_id OR auth_user_id = v_reg.claimed_auth_user_id)
    FOR UPDATE
  LOOP
    UPDATE public.profile_accounts
    SET status = 'revoked', revoked_by = auth.uid(), revoked_at = now(), updated_at = now()
    WHERE id = v_link.id;
    INSERT INTO public.profile_account_events (profile_id, auth_user_id, event_type, actor_user_id, reason)
    VALUES (v_link.profile_id, v_link.auth_user_id, 'revoked', auth.uid(), v_reason);
  END LOOP;

  IF v_reg.claimed_profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET publication_status = 'pending_review', published_by = NULL, published_at = NULL, updated_by = auth.uid(), updated_at = now()
    WHERE id = v_reg.claimed_profile_id;
  END IF;

  UPDATE public.student_id_registry
  SET claim_status = 'available',
      claimed_auth_user_id = NULL,
      claimed_at = NULL,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = v_reg.id;

  INSERT INTO public.student_id_claim_events (
    student_id_registry_id, event_type, actor_user_id, related_profile_id, related_auth_user_id, reason, metadata
  ) VALUES (
    v_reg.id, 'claim_reset', auth.uid(), v_reg.claimed_profile_id, v_reg.claimed_auth_user_id, v_reason,
    jsonb_build_object('previous_claim', jsonb_build_object(
      'claimed_at', v_reg.claimed_at,
      'claimed_auth_user_id', v_reg.claimed_auth_user_id,
      'claimed_profile_id', v_reg.claimed_profile_id,
      'official_name', v_reg.official_name,
      'seed_email', v_reg.seed_email
    ))
  );

  PERFORM public.write_audit_log(
    'CLAIM_REVOKED_AND_RESET', 'student_id_registry', v_reg.id, v_reg.claimed_profile_id, NULL,
    jsonb_build_object('claim_status', 'claimed', 'claimed_auth_user_id', v_reg.claimed_auth_user_id, 'claimed_profile_id', v_reg.claimed_profile_id),
    jsonb_build_object('claim_status', 'available', 'reason', v_reason, 'profile_retained', v_reg.claimed_profile_id)
  );

  RETURN jsonb_build_object('success', true, 'student_id', v_reg.student_id, 'profile_id', v_reg.claimed_profile_id);
END;
$fn$;
