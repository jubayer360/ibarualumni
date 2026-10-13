-- A roll uploaded by a Super Admin stays unused until sign-up finishes.
-- Looking up a student ID does not create an account and does not count an attempt.
-- Achievements are campus-ambassador roles or competitions.

ALTER TABLE public.achievements
  ADD COLUMN IF NOT EXISTS kind TEXT,
  ADD COLUMN IF NOT EXISTS company_name TEXT,
  ADD COLUMN IF NOT EXISTS position TEXT,
  ADD COLUMN IF NOT EXISTS organizer TEXT,
  ADD COLUMN IF NOT EXISTS event_name TEXT,
  ADD COLUMN IF NOT EXISTS year INTEGER;

ALTER TABLE public.achievements
  DROP CONSTRAINT IF EXISTS achievements_kind_ok;
ALTER TABLE public.achievements
  ADD CONSTRAINT achievements_kind_ok CHECK (kind IS NULL OR kind IN ('campus_ambassador', 'competition'));

CREATE OR REPLACE FUNCTION public.campus_ambassador_title(p_company TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT CASE regexp_replace(
    replace(replace(lower(coalesce(p_company, '')), 'é', 'e'), 'è', 'e'),
    '[^a-z0-9]+', '', 'g'
  )
    WHEN 'grameenphone' THEN 'Campus Lead'
    WHEN 'unilever' THEN 'SPARKS'
    WHEN 'banglalink' THEN 'Aspire'
    WHEN 'robi' THEN 'CampGem'
    WHEN 'bat' THEN 'Xceed'
    WHEN 'bkash' THEN 'b-ACE'
    WHEN 'reckitt' THEN 'ASCEND'
    WHEN 'cocacola' THEN 'CCI CA'
    WHEN 'marico' THEN 'IGNITE'
    WHEN 'arlafoods' THEN 'Arla Stellar'
    WHEN 'dabur' THEN 'Campus Star'
    WHEN 'nestle' THEN 'YOUth Influencer'
    WHEN 'lotto' THEN 'Lotto Campus Icon'
    ELSE NULL
  END;
$fn$;

CREATE OR REPLACE FUNCTION public.replace_submitted_achievements(p_profile_id UUID, p_achievements JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_item JSONB;
  v_kind TEXT;
  v_company TEXT;
  v_fixed_title TEXT;
  v_title TEXT;
  v_year INTEGER;
  v_position TEXT;
BEGIN
  DELETE FROM public.achievements WHERE profile_id = p_profile_id;
  IF p_achievements IS NULL OR jsonb_typeof(p_achievements) <> 'array' THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_achievements)
  LOOP
    v_kind := v_item->>'kind';
    v_year := NULL;
    IF coalesce(v_item->>'year', '') ~ '^[0-9]{4}$' THEN
      v_year := (v_item->>'year')::integer;
    END IF;

    IF v_kind = 'campus_ambassador' THEN
      v_company := nullif(btrim(coalesce(v_item->>'company_name', '')), '');
      IF v_company IS NULL OR v_year IS NULL THEN
        CONTINUE;
      END IF;
      v_fixed_title := public.campus_ambassador_title(v_company);
      v_title := coalesce(v_fixed_title, nullif(btrim(coalesce(v_item->>'title', '')), ''));
      IF v_title IS NULL THEN
        CONTINUE;
      END IF;
      INSERT INTO public.achievements (
        profile_id, kind, title, company_name, issuer_or_organization, year, achievement_date, description
      ) VALUES (
        p_profile_id, 'campus_ambassador', v_title, v_company, v_company, v_year,
        make_date(v_year, 1, 1), nullif(btrim(coalesce(v_item->>'experience', '')), '')
      );
    ELSIF v_kind = 'competition' THEN
      v_title := nullif(btrim(coalesce(v_item->>'event_name', '')), '');
      v_position := btrim(coalesce(v_item->>'position', ''));
      IF v_title IS NULL OR v_year IS NULL OR nullif(btrim(coalesce(v_item->>'organizer', '')), '') IS NULL THEN
        CONTINUE;
      END IF;
      IF v_position NOT IN ('Champion', '1st Runner-up', '2nd Runner-up', 'Finalist', 'Semi-Finalist') THEN
        CONTINUE;
      END IF;
      INSERT INTO public.achievements (
        profile_id, kind, title, event_name, position, organizer, issuer_or_organization,
        year, achievement_date, description
      ) VALUES (
        p_profile_id, 'competition', v_title, v_title, v_position, btrim(v_item->>'organizer'), btrim(v_item->>'organizer'),
        v_year, make_date(v_year, 1, 1), nullif(btrim(coalesce(v_item->>'details', '')), '')
      );
    END IF;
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
  v_achievements JSONB;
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

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'kind', a.kind,
    'company_name', a.company_name,
    'title', a.title,
    'year', a.year,
    'experience', CASE WHEN a.kind = 'campus_ambassador' THEN a.description ELSE NULL END,
    'event_name', a.event_name,
    'position', a.position,
    'organizer', a.organizer,
    'details', CASE WHEN a.kind = 'competition' THEN a.description ELSE NULL END
  ) ORDER BY a.created_at), '[]'::jsonb)
  INTO v_achievements
  FROM public.achievements a
  WHERE a.profile_id = p_profile_id;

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
    'employment', v_roles,
    'achievements', v_achievements
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.lookup_student_roll(p_student_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_batch_name TEXT;
  v_year INTEGER;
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

  SELECT display_name, graduation_year INTO v_batch_name, v_year
  FROM public.batches WHERE id = v_reg.batch_id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'available',
    'student_id', v_reg.student_id,
    'official_name', v_reg.official_name,
    'batch_id', v_reg.batch_id,
    'batch_name', v_batch_name,
    'graduation_year', v_year
  );
END;
$fn$;

DROP FUNCTION IF EXISTS public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.register_student_account(
  p_student_id TEXT,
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
  v_student_id TEXT := btrim(coalesce(p_student_id, ''));
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_phone TEXT;
  v_email TEXT := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_year INTEGER := p_graduation_year;
  v_reg public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_profile_id UUID;
  v_slug TEXT;
BEGIN
  IF v_student_id !~ '^[0-9]+$' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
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

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = v_student_id FOR UPDATE;
  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = v_reg.batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This roll is not attached to an active batch';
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
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''), v_email, v_phone,
    coalesce(v_year, v_batch.graduation_year),
    NULL, NULL, 'active', 'pending_review', 'student_id_verified', 'student_onboarding'
  )
  RETURNING id INTO v_profile_id;

  UPDATE public.student_id_registry
  SET official_name = coalesce(official_name, v_name),
      seed_phone = coalesce(seed_phone, v_phone),
      normalized_phone = v_phone,
      claim_status = 'claimed',
      claimed_profile_id = v_profile_id,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_reg.id AND claimed_profile_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This student ID already has an account';
  END IF;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'student_onboarding', v_name, v_phone, 1, now()
  );

  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

DROP FUNCTION IF EXISTS public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.save_student_profile(
  p_student_id TEXT,
  p_phone TEXT,
  p_full_name TEXT,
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
    AND claimed_profile_id IS NOT NULL;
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
  SET batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

DROP FUNCTION IF EXISTS public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.submit_alumni_profile(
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
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);

  INSERT INTO public.submissions (
    profile_id, submission_type, status, source_type, summary, normalized_phone, current_version, submitted_at
  ) VALUES (
    v_profile_id, 'new_profile', 'pending', 'alumni_self_submission', v_name, v_phone, 1, now()
  );

  RETURN jsonb_build_object('success', true, 'profile_id', v_profile_id, 'slug', v_slug);
END;
$fn$;

REVOKE ALL ON FUNCTION public.campus_ambassador_title(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.replace_submitted_achievements(UUID, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.profile_payload(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lookup_student_roll(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.lookup_student_roll(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_student_account(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
