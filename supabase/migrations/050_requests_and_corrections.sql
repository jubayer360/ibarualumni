-- 050: Reference requests, and suggestions & corrections on company pages and
-- alumni profiles.
--
-- 1. Ask an alumnus gains a third request type, "reference", next to career
--    advice and CV review. These requests also feed the header bell.
-- 2. Suggestions & corrections: any signed-in member can suggest a fix to a
--    company page or a profile. Only members linked to it can FLAG it as wrong:
--      company page: anyone who works or worked there;
--      profile: the person themself, or anyone who shares a company with them.
--    Linked members see new suggestions and flags in their bell.
--
-- Same access model as 049: RLS on, no policies or grants; the browser only
-- reaches the table through the SECURITY DEFINER functions below.

-- ------------------------------------------------------ 1. reference requests

ALTER TABLE public.advice_requests DROP CONSTRAINT IF EXISTS advice_requests_kind_check;
ALTER TABLE public.advice_requests ADD CONSTRAINT advice_requests_kind_check
  CHECK (kind IN ('advice', 'cv_review', 'reference'));

CREATE OR REPLACE FUNCTION public.advice_request_send(
  p_token TEXT, p_to UUID, p_kind TEXT, p_subject TEXT, p_message TEXT, p_cv_link TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_verified(p_token);
  v_id UUID;
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status',
      CASE WHEN public.member_tools_profile(p_token) IS NULL THEN 'invalid_session' ELSE 'not_member' END);
  END IF;
  IF p_to IS NULL OR p_to = v_me OR p_kind NOT IN ('advice', 'cv_review', 'reference')
     OR nullif(btrim(p_subject), '') IS NULL OR nullif(btrim(p_message), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_input');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.alumni_profiles p
    WHERE p.id = p_to AND p.profile_state = 'active' AND p.publication_status = 'published'
      AND p.verification_status = 'admin_verified' AND public.member_is_alumnus(p.id)
  ) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF (SELECT count(*) FROM public.advice_requests WHERE from_profile_id = v_me AND created_at > now() - interval '1 day') >= 5 THEN
    RETURN jsonb_build_object('success', false, 'status', 'too_many');
  END IF;
  IF EXISTS (SELECT 1 FROM public.advice_requests WHERE from_profile_id = v_me AND to_profile_id = p_to AND status IN ('pending', 'accepted')) THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_open');
  END IF;
  INSERT INTO public.advice_requests (from_profile_id, to_profile_id, kind, subject, message, cv_link)
  VALUES (v_me, p_to, p_kind, left(btrim(p_subject), 160), left(btrim(p_message), 3000), nullif(left(btrim(p_cv_link), 500), ''))
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('success', true, 'id', v_id);
END;
$fn$;

-- ------------------------------------------- 2. suggestions & corrections

CREATE TABLE IF NOT EXISTS public.content_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL CHECK (target_type IN ('company', 'profile')),
  target_key TEXT NOT NULL CHECK (char_length(target_key) BETWEEN 1 AND 200),   -- company slug or profile slug
  target_label TEXT NOT NULL CHECK (char_length(target_label) BETWEEN 1 AND 200), -- name shown in notifications
  kind TEXT NOT NULL CHECK (kind IN ('suggestion', 'flag')),
  field TEXT NOT NULL DEFAULT 'other' CHECK (field IN ('name', 'role', 'company', 'batch', 'logo', 'website', 'location', 'description', 'other')),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 3 AND 1000),
  from_profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS content_corrections_target_idx ON public.content_corrections(target_type, target_key);
CREATE INDEX IF NOT EXISTS content_corrections_from_idx ON public.content_corrections(from_profile_id);
ALTER TABLE public.content_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.content_corrections FROM anon, authenticated;

/** "Acme Bank Ltd." -> "acme-bank-ltd", the same shape as company slugs. */
CREATE OR REPLACE FUNCTION public.corrections_norm(p_text TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT btrim(regexp_replace(lower(coalesce(p_text, '')), '[^a-z0-9]+', '-', 'g'), '-');
$fn$;

/** Does this member work, or have they worked, at the company with this slug? */
CREATE OR REPLACE FUNCTION public.corrections_linked_company(p_profile_id UUID, p_slug TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.employment_records r
    LEFT JOIN public.companies c ON c.id = r.company_id
    WHERE r.profile_id = p_profile_id
      AND (
        c.slug = p_slug
        OR public.corrections_norm(c.name) = public.corrections_norm(p_slug)
        OR public.corrections_norm(r.custom_company_name) = public.corrections_norm(p_slug)
      )
  );
$fn$;

/** Is this member linked to the profile: it is theirs, or they share a company? */
CREATE OR REPLACE FUNCTION public.corrections_linked_profile(p_profile_id UUID, p_slug TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH t AS (SELECT id FROM public.alumni_profiles WHERE public_slug = p_slug LIMIT 1),
  org AS (
    SELECT r.profile_id, nullif(public.corrections_norm(coalesce(c.name, r.custom_company_name)), '') AS k
    FROM public.employment_records r
    LEFT JOIN public.companies c ON c.id = r.company_id
  )
  SELECT EXISTS (SELECT 1 FROM t WHERE t.id = p_profile_id)
      OR EXISTS (
        SELECT 1 FROM org a JOIN org b ON a.k = b.k JOIN t ON b.profile_id = t.id
        WHERE a.profile_id = p_profile_id AND a.k IS NOT NULL
      );
$fn$;

CREATE OR REPLACE FUNCTION public.corrections_can_flag(p_profile_id UUID, p_type TEXT, p_key TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT CASE p_type
    WHEN 'company' THEN public.corrections_linked_company(p_profile_id, p_key)
    WHEN 'profile' THEN public.corrections_linked_profile(p_profile_id, p_key)
    ELSE false
  END;
$fn$;

/** Open suggestions and flags on one page, and whether the caller may flag it. */
CREATE OR REPLACE FUNCTION public.corrections_list(p_token TEXT, p_target_type TEXT, p_target_key TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_profile(p_token);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  RETURN jsonb_build_object(
    'success', true,
    'can_flag', public.corrections_can_flag(v_me, p_target_type, p_target_key),
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', c.id, 'kind', c.kind, 'field', c.field, 'message', c.message, 'status', c.status,
        'created_at', c.created_at, 'mine', c.from_profile_id = v_me,
        'author', public.member_tools_card(c.from_profile_id),
        'author_linked', public.corrections_can_flag(c.from_profile_id, c.target_type, c.target_key)
      ) ORDER BY (c.kind = 'flag') DESC, c.created_at DESC)
      FROM public.content_corrections c
      WHERE c.target_type = p_target_type AND c.target_key = p_target_key AND c.status = 'open'
    ), '[]'::jsonb)
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.correction_submit(
  p_token TEXT, p_target_type TEXT, p_target_key TEXT, p_target_label TEXT, p_kind TEXT, p_field TEXT, p_message TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_profile(p_token);
  v_id UUID;
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF p_target_type NOT IN ('company', 'profile') OR p_kind NOT IN ('suggestion', 'flag')
     OR nullif(btrim(p_target_key), '') IS NULL OR char_length(btrim(coalesce(p_message, ''))) < 3 THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_input');
  END IF;
  IF p_kind = 'flag' AND NOT public.corrections_can_flag(v_me, p_target_type, p_target_key) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_linked');
  END IF;
  IF (SELECT count(*) FROM public.content_corrections WHERE from_profile_id = v_me AND created_at > now() - interval '1 day') >= 10 THEN
    RETURN jsonb_build_object('success', false, 'status', 'too_many');
  END IF;
  INSERT INTO public.content_corrections (target_type, target_key, target_label, kind, field, message, from_profile_id)
  VALUES (
    p_target_type, left(btrim(p_target_key), 200), left(coalesce(nullif(btrim(p_target_label), ''), p_target_key), 200), p_kind,
    CASE WHEN p_field IN ('name', 'role', 'company', 'batch', 'logo', 'website', 'location', 'description') THEN p_field ELSE 'other' END,
    left(btrim(p_message), 1000), v_me
  )
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('success', true, 'id', v_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.correction_withdraw(p_token TEXT, p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_profile(p_token);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  DELETE FROM public.content_corrections WHERE id = p_id AND from_profile_id = v_me;
  RETURN jsonb_build_object('success', true);
END;
$fn$;

/** For the bell: recent open suggestions and flags on pages the caller is linked to. */
CREATE OR REPLACE FUNCTION public.corrections_notices(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_profile(p_token);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  RETURN jsonb_build_object('success', true, 'notices', coalesce((
    SELECT jsonb_agg(x ORDER BY x->>'created_at' DESC) FROM (
      SELECT jsonb_build_object(
        'id', c.id, 'kind', c.kind, 'message', c.message, 'created_at', c.created_at,
        'target_type', c.target_type, 'target_slug', c.target_key, 'target_label', c.target_label
      ) AS x
      FROM public.content_corrections c
      WHERE c.status = 'open'
        AND c.from_profile_id <> v_me
        AND c.created_at > now() - interval '60 days'
        AND (
          (c.target_type = 'company' AND public.corrections_linked_company(v_me, c.target_key))
          OR (c.target_type = 'profile' AND EXISTS (
            SELECT 1 FROM public.alumni_profiles p WHERE p.id = v_me AND p.public_slug = c.target_key
          ))
        )
      ORDER BY c.created_at DESC
      LIMIT 20
    ) s
  ), '[]'::jsonb));
END;
$fn$;

-- ================================================================ grants

REVOKE ALL ON FUNCTION public.corrections_linked_company(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.corrections_linked_profile(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.corrections_can_flag(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

DO $grants$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'advice_request_send(TEXT, UUID, TEXT, TEXT, TEXT, TEXT)',
    'corrections_list(TEXT, TEXT, TEXT)',
    'correction_submit(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT)',
    'correction_withdraw(TEXT, UUID)',
    'corrections_notices(TEXT)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO anon, authenticated', f);
  END LOOP;
END;
$grants$;
