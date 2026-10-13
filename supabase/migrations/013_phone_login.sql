-- Student accounts log in with student ID and phone. No email code.
-- Alumni use the hosted form and submit their own profile.
-- A person is described by batch name and graduation year.

ALTER TABLE public.alumni_profiles
  ADD COLUMN IF NOT EXISTS graduation_year INTEGER,
  ADD COLUMN IF NOT EXISTS headline TEXT;

CREATE OR REPLACE FUNCTION public.replace_submitted_roles(p_profile_id UUID, p_employment JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_item JSONB;
  v_index INTEGER := 0;
  v_type TEXT;
  v_type_id UUID;
  v_start DATE;
  v_end DATE;
  v_current BOOLEAN;
BEGIN
  DELETE FROM public.employment_records WHERE profile_id = p_profile_id;
  IF p_employment IS NULL OR jsonb_typeof(p_employment) <> 'array' THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_employment)
  LOOP
    IF nullif(btrim(coalesce(v_item->>'organization_name', '')), '') IS NULL
       OR nullif(btrim(coalesce(v_item->>'job_title', '')), '') IS NULL THEN
      CONTINUE;
    END IF;

    v_type := replace(lower(btrim(coalesce(v_item->>'employment_type', ''))), '_', '-');
    IF v_type IN ('self-employed', 'freelance') THEN
      v_type := 'founder';
    END IF;
    SELECT id INTO v_type_id FROM public.employment_types WHERE slug = v_type AND is_active;

    v_current := coalesce((v_item->>'is_current')::boolean, false);
    v_start := NULL;
    v_end := NULL;
    IF coalesce(v_item->>'start_year', '') ~ '^[0-9]{4}$' THEN
      v_start := (v_item->>'start_year' || '-01-01')::date;
    END IF;
    IF NOT v_current AND coalesce(v_item->>'end_year', '') ~ '^[0-9]{4}$' THEN
      v_end := (v_item->>'end_year' || '-01-01')::date;
    END IF;

    INSERT INTO public.employment_records (
      profile_id, employment_type_id, custom_company_name, custom_job_title,
      start_date, end_date, is_current, canonical_exception, exception_reason, sort_order
    ) VALUES (
      p_profile_id, v_type_id, btrim(v_item->>'organization_name'), btrim(v_item->>'job_title'),
      v_start, CASE WHEN v_current THEN NULL ELSE v_end END, v_current,
      true, 'Submitted by the person. Company and title are not catalogued yet.', v_index
    );
    v_index := v_index + 1;
  END LOOP;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.profile_payload(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile public.alumni_profiles%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student TEXT;
  v_roles JSONB;
BEGIN
  SELECT * INTO v_profile FROM public.alumni_profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_profile.batch_id;
  SELECT student_id INTO v_student
  FROM public.student_id_registry
  WHERE id = v_profile.student_id_registry_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization_name', r.custom_company_name,
    'job_title', r.custom_job_title,
    'employment_type', replace(coalesce(t.slug, 'part-time'), '-', '_'),
    'start_year', to_char(r.start_date, 'YYYY'),
    'end_year', to_char(r.end_date, 'YYYY'),
    'is_current', r.is_current
  ) ORDER BY r.sort_order), '[]'::jsonb)
  INTO v_roles
  FROM public.employment_records r
  LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
  WHERE r.profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', v_profile.id,
    'slug', v_profile.public_slug,
    'student_id', v_student,
    'full_name', v_profile.full_name,
    'phone', v_profile.phone_local,
    'email', v_profile.contact_email,
    'headline', v_profile.headline,
    'bio', v_profile.bio,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'employment', v_roles
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.register_student_account(
  p_student_id TEXT,
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_student_id TEXT := btrim(coalesce(p_student_id, ''));
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_year INTEGER := p_graduation_year;
  v_batch public.batches%ROWTYPE;
  v_reg public.student_id_registry%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
BEGIN
  IF v_student_id = '' OR char_length(v_student_id) < 4 THEN
    RAISE EXCEPTION 'Student ID is required';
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

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF FOUND AND v_reg.normalized_phone IS NOT NULL AND v_reg.normalized_phone <> v_phone THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_registered');
  END IF;
  IF FOUND AND v_reg.claimed_profile_id IS NOT NULL AND v_reg.normalized_phone = v_phone THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_registered', 'profile_id', v_reg.claimed_profile_id);
  END IF;

  IF NOT FOUND THEN
    INSERT INTO public.student_id_registry (
      student_id, program_id, batch_id, claim_status, official_name, seed_phone, normalized_phone, enabled
    ) VALUES (
      v_student_id, v_batch.program_id, v_batch.id, 'available', v_name, v_phone, v_phone, true
    )
    RETURNING * INTO v_reg;
  ELSE
    UPDATE public.student_id_registry
    SET official_name = coalesce(official_name, v_name),
        seed_phone = v_phone,
        normalized_phone = v_phone,
        batch_id = v_batch.id,
        updated_at = now()
    WHERE id = v_reg.id
    RETURNING * INTO v_reg;
  END IF;

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'student';
  END IF;
  v_slug := v_slug || '-' || substr(v_reg.id::text, 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id, student_id_registry_id,
    headline, bio, contact_email, phone_local, graduation_year,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id, v_reg.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''), v_email, v_phone, v_year,
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'student_onboarding'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_reg.id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'student_onboarding', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.login_student_account(p_student_id TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL OR btrim(coalesce(p_student_id, '')) !~ '^[0-9]+$' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = btrim(p_student_id)
    AND normalized_phone = v_phone
    AND claim_status = 'claimed'
    AND claimed_profile_id IS NOT NULL;

  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_student_id TEXT,
  p_phone TEXT,
  p_full_name TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = btrim(coalesce(p_student_id, ''))
    AND normalized_phone = v_phone
    AND claim_status = 'claimed';
  IF v_profile_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name is required';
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
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  UPDATE public.student_id_registry
  SET official_name = v_name, batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.submit_alumni_profile(
  p_full_name TEXT,
  p_phone TEXT,
  p_batch_id UUID,
  p_graduation_year INTEGER,
  p_email TEXT,
  p_headline TEXT,
  p_bio TEXT,
  p_employment JSONB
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
BEGIN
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

  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN
    v_slug := 'alumnus';
  END IF;
  v_slug := v_slug || '-' || substr(md5(v_phone || clock_timestamp()::text), 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id,
    headline, bio, contact_email, phone_local, graduation_year,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''),
    nullif(lower(btrim(coalesce(p_email, ''))), ''), v_phone, v_year,
    NULL, NULL, 'active', 'pending_review', 'unverified', 'alumni_self_submission'
  )
  RETURNING id INTO v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'alumni_self_submission', v_name, v_phone, 1, now()
  );

  RETURN jsonb_build_object('success', true, 'profile_id', v_profile_id, 'slug', v_slug);
END;
$fn$;

REVOKE ALL ON FUNCTION public.replace_submitted_roles(UUID, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.profile_payload(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.login_student_account(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.login_student_account(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
