-- Migration 025: Prevent dummy/fake phone numbers and ensure sign-up deletions clean up seed_phone
-- 1. Tighten normalize_phone_number to reject repetitive/dummy numbers like 01700000000, 01711111111, sequential patterns, etc.
-- 2. Update admin_delete_profile_signup and reset_student_id_claim to reset seed_phone = NULL and normalized_phone = NULL.

CREATE OR REPLACE FUNCTION public.normalize_phone_number(raw_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
DECLARE
  compact TEXT;
  sub TEXT;
BEGIN
  IF raw_phone IS NULL OR btrim(raw_phone) = '' THEN
    RETURN NULL;
  END IF;

  compact := regexp_replace(btrim(raw_phone), '[[:space:]\-\(\)\.]', '', 'g');

  IF compact ~ '^\+8801[3-9][0-9]{8}$' THEN
    compact := '0' || substring(compact FROM 5);
  ELSIF compact ~ '^8801[3-9][0-9]{8}$' THEN
    compact := '0' || substring(compact FROM 4);
  ELSIF compact ~ '^01[3-9][0-9]{8}$' THEN
    -- already starts with 01
  ELSE
    RETURN NULL;
  END IF;

  sub := substring(compact FROM 4);

  -- Reject dummy, repetitive, or fake phone numbers:
  -- 1) 5 or more consecutive identical digits anywhere in the 11 digits (e.g. 00000, 11111, 01700000000)
  -- 2) Subscriber number starts with 00 (e.g. 01700...) - invalid in BD national numbering plan
  -- 3) Common sequential or repetitive dummy patterns
  -- 4) Repeated 2-digit patterns in the 8-digit subscriber part (e.g. 12121212, 01010101)
  IF compact ~ '([0-9])\1{4,}'
     OR sub ~ '^00'
     OR sub IN ('12345678', '87654321', '01234567', '76543210', '12121212', '01010101', '12312312')
     OR sub ~ '^([0-9]{2})\1{3}$'
  THEN
    RETURN NULL;
  END IF;

  RETURN compact;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_delete_profile_signup(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_reg_id UUID;
  v_student_id TEXT;
  v_official_name TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete sign-up status';
  END IF;

  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Profile not found');
  END IF;

  v_reg_id := v_profile.student_id_registry_id;
  IF v_reg_id IS NULL THEN
    SELECT id INTO v_reg_id FROM public.student_id_registry WHERE claimed_profile_id = p_profile_id LIMIT 1;
  END IF;

  -- Reset the student_id_registry entry (keeping student_id and official_name intact, clearing sign-up data including phone)
  IF v_reg_id IS NOT NULL THEN
    UPDATE public.student_id_registry
    SET claimed_profile_id = NULL,
        claimed_auth_user_id = NULL,
        claim_status = 'available',
        claimed_at = NULL,
        seed_phone = NULL,
        normalized_phone = NULL,
        updated_at = now()
    WHERE id = v_reg_id
    RETURNING student_id, official_name INTO v_student_id, v_official_name;
  END IF;

  -- Also reset any other registry entries pointing to this profile just in case
  UPDATE public.student_id_registry
  SET claimed_profile_id = NULL,
      claimed_auth_user_id = NULL,
      claim_status = 'available',
      claimed_at = NULL,
      seed_phone = NULL,
      normalized_phone = NULL,
      updated_at = now()
  WHERE claimed_profile_id = p_profile_id;

  -- Delete related tables
  DELETE FROM public.approval_events WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = p_profile_id);
  DELETE FROM public.submission_versions WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = p_profile_id);
  DELETE FROM public.submissions WHERE profile_id = p_profile_id;
  DELETE FROM public.profile_account_events WHERE profile_id = p_profile_id;
  DELETE FROM public.profile_accounts WHERE profile_id = p_profile_id;

  -- Delete the alumni profile (cascading into social_links, employment, achievements, etc.)
  DELETE FROM public.alumni_profiles WHERE id = p_profile_id;

  PERFORM public.write_audit_log(
    'PROFILE_SIGNUP_DELETED', 'alumni_profiles', p_profile_id, NULL, NULL,
    NULL, jsonb_build_object(
      'profile_id', p_profile_id,
      'student_id', v_student_id,
      'official_name', v_official_name,
      'full_name', v_profile.full_name
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', p_profile_id,
    'student_id', v_student_id,
    'official_name', v_official_name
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
  v_profile_id UUID;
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

  v_profile_id := v_reg.claimed_profile_id;

  -- Reset registry entry
  UPDATE public.student_id_registry
  SET claim_status = 'available',
      claimed_profile_id = NULL,
      claimed_auth_user_id = NULL,
      claimed_at = NULL,
      seed_phone = NULL,
      normalized_phone = NULL,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = v_reg.id;

  -- Clean up sign-up profile data
  IF v_profile_id IS NOT NULL THEN
    DELETE FROM public.approval_events WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = v_profile_id);
    DELETE FROM public.submission_versions WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = v_profile_id);
    DELETE FROM public.submissions WHERE profile_id = v_profile_id;
    DELETE FROM public.profile_account_events WHERE profile_id = v_profile_id;
    DELETE FROM public.profile_accounts WHERE profile_id = v_profile_id;
    DELETE FROM public.alumni_profiles WHERE id = v_profile_id;
  END IF;

  PERFORM public.write_audit_log(
    'CLAIM_RESET', 'student_id_registry', v_reg.id, v_profile_id, NULL,
    NULL, jsonb_build_object(
      'student_id', v_reg.student_id,
      'official_name', v_reg.official_name,
      'reason', v_reason
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'student_id', v_reg.student_id,
    'claim_status', 'available'
  );
END;
$fn$;
