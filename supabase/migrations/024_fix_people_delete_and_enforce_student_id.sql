-- Migration 024: Fix People tab delete, audit logs foreign key violations, remove batch codes, and enforce student ID requirement

-- 1. Drop foreign keys on audit_logs that break on entity deletion
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_submission_id_fkey;
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_profile_id_fkey;
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_actor_user_id_fkey;

-- 2. Update dependent tables to ON DELETE CASCADE
ALTER TABLE public.submission_versions DROP CONSTRAINT IF EXISTS submission_versions_submission_id_fkey;
ALTER TABLE public.submission_versions
  ADD CONSTRAINT submission_versions_submission_id_fkey
  FOREIGN KEY (submission_id) REFERENCES public.submissions(id) ON DELETE CASCADE;

ALTER TABLE public.approval_events DROP CONSTRAINT IF EXISTS approval_events_submission_id_fkey;
ALTER TABLE public.approval_events
  ADD CONSTRAINT approval_events_submission_id_fkey
  FOREIGN KEY (submission_id) REFERENCES public.submissions(id) ON DELETE CASCADE;

ALTER TABLE public.submissions DROP CONSTRAINT IF EXISTS submissions_profile_id_fkey;
ALTER TABLE public.submissions
  ADD CONSTRAINT submissions_profile_id_fkey
  FOREIGN KEY (profile_id) REFERENCES public.alumni_profiles(id) ON DELETE CASCADE;

ALTER TABLE public.profile_accounts DROP CONSTRAINT IF EXISTS profile_accounts_profile_id_fkey;
ALTER TABLE public.profile_accounts
  ADD CONSTRAINT profile_accounts_profile_id_fkey
  FOREIGN KEY (profile_id) REFERENCES public.alumni_profiles(id) ON DELETE CASCADE;

ALTER TABLE public.profile_account_events DROP CONSTRAINT IF EXISTS profile_account_events_profile_id_fkey;
ALTER TABLE public.profile_account_events
  ADD CONSTRAINT profile_account_events_profile_id_fkey
  FOREIGN KEY (profile_id) REFERENCES public.alumni_profiles(id) ON DELETE CASCADE;

-- 3. Delete existing data that has no student ID (and their child records)
DELETE FROM public.approval_events WHERE submission_id IN (
  SELECT id FROM public.submissions WHERE profile_id IN (
    SELECT id FROM public.alumni_profiles WHERE student_id_registry_id IS NULL
  )
);
DELETE FROM public.submission_versions WHERE submission_id IN (
  SELECT id FROM public.submissions WHERE profile_id IN (
    SELECT id FROM public.alumni_profiles WHERE student_id_registry_id IS NULL
  )
);
DELETE FROM public.submissions WHERE profile_id IN (
  SELECT id FROM public.alumni_profiles WHERE student_id_registry_id IS NULL
);
DELETE FROM public.profile_account_events WHERE profile_id IN (
  SELECT id FROM public.alumni_profiles WHERE student_id_registry_id IS NULL
);
DELETE FROM public.profile_accounts WHERE profile_id IN (
  SELECT id FROM public.alumni_profiles WHERE student_id_registry_id IS NULL
);
DELETE FROM public.alumni_profiles WHERE student_id_registry_id IS NULL;

-- Also delete any profiles whose student_id_registry_id does not point to a valid non-empty student_id
DELETE FROM public.alumni_profiles
WHERE student_id_registry_id NOT IN (
  SELECT id FROM public.student_id_registry WHERE student_id IS NOT NULL AND btrim(student_id) <> ''
);

-- 4. Enforce that student_id_registry_id is NOT NULL and cascades on deletion
ALTER TABLE public.alumni_profiles
  DROP CONSTRAINT IF EXISTS alumni_profiles_student_id_registry_id_fkey;
ALTER TABLE public.alumni_profiles
  ADD CONSTRAINT alumni_profiles_student_id_registry_id_fkey
  FOREIGN KEY (student_id_registry_id) REFERENCES public.student_id_registry(id) ON DELETE CASCADE;

ALTER TABLE public.alumni_profiles
  ALTER COLUMN student_id_registry_id SET NOT NULL;

-- 5. Strip batch codes like (BB1) from public.batches display_name
UPDATE public.batches
SET display_name = btrim(regexp_replace(display_name, '\s*\(\s*BB[0-9]+\s*\)\s*$', '', 'i')),
    updated_at = now()
WHERE display_name ~* '\(\s*BB[0-9]+\s*\)';

-- 6. Update admin_delete_profile_signup to safely delete sign-up data only and free the student ID on the roster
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

  -- Reset the student_id_registry entry so student ID remains on roster for future sign-up
  IF v_reg_id IS NOT NULL THEN
    UPDATE public.student_id_registry
    SET claimed_profile_id = NULL,
        claimed_auth_user_id = NULL,
        claim_status = 'available',
        claimed_at = NULL,
        normalized_phone = NULL,
        updated_at = now()
    WHERE id = v_reg_id
    RETURNING student_id, official_name INTO v_student_id, v_official_name;
  END IF;

  UPDATE public.student_id_registry
  SET claimed_profile_id = NULL,
      claimed_auth_user_id = NULL,
      claim_status = 'available',
      claimed_at = NULL,
      normalized_phone = NULL,
      updated_at = now()
  WHERE claimed_profile_id = p_profile_id;

  -- Delete all sign-up data collected for this profile
  DELETE FROM public.approval_events WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = p_profile_id);
  DELETE FROM public.submission_versions WHERE submission_id IN (SELECT id FROM public.submissions WHERE profile_id = p_profile_id);
  DELETE FROM public.submissions WHERE profile_id = p_profile_id;
  DELETE FROM public.profile_account_events WHERE profile_id = p_profile_id;
  DELETE FROM public.profile_accounts WHERE profile_id = p_profile_id;

  -- Delete the alumni profile (cascades into social_links, employment, achievements, etc.)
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

-- 7. Update reset_student_id_claim to remove old sign-up profile data rather than leaving orphaned profiles without student ID
CREATE OR REPLACE FUNCTION public.reset_student_id_claim(p_student_id TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_reason TEXT;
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

  INSERT INTO public.student_id_claim_events (
    student_id_registry_id, event_type, actor_user_id, related_profile_id, related_auth_user_id, reason, metadata
  ) VALUES (
    v_reg.id, 'claim_reset', auth.uid(), v_profile_id, v_reg.claimed_auth_user_id, v_reason,
    jsonb_build_object('previous_claim', jsonb_build_object(
      'claimed_at', v_reg.claimed_at,
      'claimed_auth_user_id', v_reg.claimed_auth_user_id,
      'claimed_profile_id', v_profile_id,
      'official_name', v_reg.official_name,
      'seed_email', v_reg.seed_email
    ))
  );

  PERFORM public.write_audit_log(
    'CLAIM_REVOKED_AND_RESET', 'student_id_registry', v_reg.id, v_profile_id, NULL,
    jsonb_build_object('claim_status', 'claimed', 'claimed_auth_user_id', v_reg.claimed_auth_user_id, 'claimed_profile_id', v_profile_id),
    jsonb_build_object('claim_status', 'available', 'reason', v_reason, 'profile_removed', v_profile_id)
  );

  RETURN jsonb_build_object('success', true, 'student_id', v_reg.student_id, 'profile_id', v_profile_id);
END;
$fn$;

-- 8. Update admin_list_profiles to ONLY show signed-up users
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
    SELECT jsonb_agg(row_data ORDER BY sort_at DESC)
    FROM (
      SELECT
        jsonb_build_object(
          'id', p.id,
          'full_name', p.full_name,
          'phone', p.phone_local,
          'batch_id', p.batch_id,
          'batch_name', b.display_name,
          'publication_status', p.publication_status,
          'student_id', r.student_id,
          'updated_at', p.updated_at,
          'signed_up', true
        ) AS row_data,
        p.updated_at AS sort_at
      FROM public.alumni_profiles p
      INNER JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
      LEFT JOIN public.batches b ON b.id = p.batch_id
      WHERE p.profile_state = 'active'
        AND r.student_id IS NOT NULL
        AND r.student_id <> ''
    ) listed
  ), '[]'::jsonb);
END;
$fn$;

-- 9. Update submit_alumni_profile to require a valid roster student ID
DROP FUNCTION IF EXISTS public.submit_alumni_profile(text, text, uuid, integer, text, text, text, jsonb, jsonb, text, text, text, text);
DROP FUNCTION IF EXISTS public.submit_alumni_profile(text, text, uuid, integer, text, text, text, jsonb, jsonb, text, text);
DROP FUNCTION IF EXISTS public.submit_alumni_profile(text, text, uuid, integer, text, text, text, jsonb, jsonb);
DROP FUNCTION IF EXISTS public.submit_alumni_profile(text, text, uuid, integer, text, text, text, jsonb);

CREATE OR REPLACE FUNCTION public.submit_alumni_profile(
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB,
  p_achievements JSONB,
  p_student_id TEXT DEFAULT NULL,
  p_district TEXT DEFAULT NULL,
  p_division TEXT DEFAULT NULL,
  p_upazila TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_year INTEGER := p_graduation_year;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
  v_student_id TEXT := nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '');
  v_reg public.student_id_registry%ROWTYPE;
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Student ID is required to sign up';
  END IF;

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RAISE EXCEPTION 'This student ID is not on the roster';
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  IF v_year IS NOT NULL AND (v_year < 1990 OR v_year > 2100) THEN
    RAISE EXCEPTION 'Graduation year is not valid';
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = coalesce(p_batch_id, v_reg.batch_id) AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN v_slug := 'alumnus'; END IF;
  v_slug := v_slug || '-' || substr(md5(v_phone || clock_timestamp()::text), 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year, division, district, upazila,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''),
    nullif(lower(btrim(coalesce(p_email, ''))), ''), v_phone, v_year,
    nullif(btrim(coalesce(p_division, '')), ''),
    nullif(btrim(coalesce(p_district, '')), ''),
    nullif(btrim(coalesce(p_upazila, '')), ''),
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'alumni_self_submission'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = coalesce(claimed_at, now()),
      normalized_phone = coalesce(normalized_phone, v_phone),
      seed_phone = coalesce(seed_phone, v_phone),
      batch_id = v_batch.id,
      updated_at = now()
  WHERE id = v_reg.id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'alumni_self_submission', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_list_profiles() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_profile_signup(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reset_student_id_claim(TEXT, TEXT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_list_profiles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_profile_signup(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_student_id_claim(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
