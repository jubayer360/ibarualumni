-- Profile photos: one compressed JPEG per profile, readable on the public directory.

UPDATE storage.buckets
SET public = true,
    file_size_limit = 1048576,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'profile-photos';

DROP POLICY IF EXISTS "Public read profile photos" ON storage.objects;
CREATE POLICY "Public read profile photos"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'profile-photos');

DROP POLICY IF EXISTS "Directory members upload profile photos" ON storage.objects;
CREATE POLICY "Directory members upload profile photos"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'profile-photos'
    AND name ~ '^[0-9a-fA-F-]{36}\.jpg$'
  );

DROP POLICY IF EXISTS "Directory members replace profile photos" ON storage.objects;
CREATE POLICY "Directory members replace profile photos"
  ON storage.objects FOR UPDATE
  TO anon, authenticated
  USING (
    bucket_id = 'profile-photos'
    AND name ~ '^[0-9a-fA-F-]{36}\.jpg$'
  )
  WITH CHECK (
    bucket_id = 'profile-photos'
    AND name ~ '^[0-9a-fA-F-]{36}\.jpg$'
  );

CREATE OR REPLACE FUNCTION public.set_profile_photo(
  p_profile_id UUID,
  p_phone TEXT,
  p_path TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_phone TEXT;
  v_path TEXT := btrim(coalesce(p_path, ''));
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_path IS DISTINCT FROM p_profile_id::text || '.jpg' THEN
    RAISE EXCEPTION 'Photo path is not valid';
  END IF;
  UPDATE public.alumni_profiles
  SET profile_photo_path = v_path,
      updated_at = now()
  WHERE id = p_profile_id
    AND phone_local = v_phone;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  RETURN public.profile_payload(p_profile_id);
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
    'district', v_profile.district,
    'division', v_profile.division,
    'upazila', v_profile.upazila,
    'profile_photo_path', v_profile.profile_photo_path,
    'batch_id', v_profile.batch_id,
    'batch_name', v_batch.display_name,
    'graduation_year', v_profile.graduation_year,
    'employment', v_roles,
    'achievements', v_achievements
  );
END;
$fn$;

DROP FUNCTION IF EXISTS public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT);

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
  IF v_slug = '' THEN v_slug := 'alumnus'; END IF;
  v_slug := v_slug || '-' || substr(md5(v_phone || clock_timestamp()::text), 1, 8);

  INSERT INTO public.alumni_profiles (
    public_slug, full_name, preferred_name, program_id, batch_id,
    headline, bio, contact_email, phone_local, graduation_year, division, district, upazila,
    academic_status, career_status, profile_state, publication_status, verification_status, source_type
  ) VALUES (
    v_slug, v_name, v_name, v_batch.program_id, v_batch.id,
    nullif(btrim(coalesce(p_headline, '')), ''), nullif(btrim(coalesce(p_bio, '')), ''),
    nullif(lower(btrim(coalesce(p_email, ''))), ''), v_phone, v_year,
    nullif(btrim(coalesce(p_division, '')), ''),
    nullif(btrim(coalesce(p_district, '')), ''),
    nullif(btrim(coalesce(p_upazila, '')), ''),
    NULL, NULL, 'active', 'pending_review', 'unverified', 'alumni_self_submission'
  )
  RETURNING id INTO v_profile_id;

  PERFORM public.attach_optional_student_id(v_profile_id, p_student_id, v_phone);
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

DROP FUNCTION IF EXISTS public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT);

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
  p_achievements JSONB,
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
  v_phone TEXT;
  v_profile_id UUID;
  v_name TEXT := btrim(coalesce(p_full_name, ''));
  v_batch public.batches%ROWTYPE;
  v_year INTEGER := p_graduation_year;
BEGIN
  v_phone := public.normalize_phone_number(p_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a Bangladesh mobile number as 01XXXXXXXXX';
  END IF;

  SELECT claimed_profile_id INTO v_profile_id
  FROM public.student_id_registry
  WHERE student_id = nullif(regexp_replace(coalesce(p_student_id, ''), '\D', '', 'g'), '')
    AND normalized_phone = v_phone
    AND claimed_profile_id IS NOT NULL;

  IF v_profile_id IS NULL THEN
    SELECT id INTO v_profile_id
    FROM public.alumni_profiles
    WHERE phone_local = v_phone
    ORDER BY (student_id_registry_id IS NULL), updated_at DESC
    LIMIT 1;
  END IF;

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
      division = coalesce(nullif(btrim(coalesce(p_division, '')), ''), division),
      district = coalesce(nullif(btrim(coalesce(p_district, '')), ''), district),
      upazila = coalesce(nullif(btrim(coalesce(p_upazila, '')), ''), upazila),
      academic_status = NULL,
      career_status = NULL,
      updated_at = now()
  WHERE id = v_profile_id;

  PERFORM public.attach_optional_student_id(v_profile_id, p_student_id, v_phone);

  UPDATE public.student_id_registry
  SET batch_id = v_batch.id, updated_at = now()
  WHERE claimed_profile_id = v_profile_id;

  PERFORM public.replace_submitted_roles(v_profile_id, p_employment);
  PERFORM public.replace_submitted_achievements(v_profile_id, p_achievements);
  RETURN public.profile_payload(v_profile_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.set_profile_photo(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_profile_photo(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_profile(TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_student_profile(TEXT, TEXT, TEXT, UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
