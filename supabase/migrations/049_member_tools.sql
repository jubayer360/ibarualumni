-- 049: Member tools (CGPA planner, trackers, Ask an alumnus, opportunities,
-- CV builder and cover page drafts).
--
-- Only adds new tables and functions; no existing table or row is changed.
--
-- Access model: the site signs members in with its own session token
-- (migration 046), not Supabase Auth, so every new table has RLS on with no
-- policies and no grants. The browser reaches them only through the
-- SECURITY DEFINER functions below, which resolve the token to a profile and
-- only read or write that profile's own rows. Ask an alumnus and the
-- opportunities board also need an admin-verified, published profile, the same
-- bar as the members-only directory.

-- --------------------------------------------------------------------- helpers

/** Profile behind a live session token whose profile is active, or NULL. */
CREATE OR REPLACE FUNCTION public.member_tools_profile(p_token TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT p.id
  FROM public.alumni_profiles p
  WHERE p.id = public.auth_session_profile(p_token)
    AND p.profile_state = 'active';
$fn$;

/** Same, but only for admin-verified, published members. */
CREATE OR REPLACE FUNCTION public.member_tools_verified(p_token TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT p.id
  FROM public.alumni_profiles p
  WHERE p.id = public.auth_session_profile(p_token)
    AND p.profile_state = 'active'
    AND p.publication_status = 'published'
    AND p.verification_status = 'admin_verified';
$fn$;

/**
 * Who counts as an alumnus for Ask an alumnus and posting opportunities.
 * Batches have no graduation year in the data yet, so: BBA 01 to 07, or anyone
 * with a current role that is not an internship. Change this one function to
 * change the rule everywhere.
 */
CREATE OR REPLACE FUNCTION public.member_is_alumnus(p_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.alumni_profiles p
    JOIN public.batches b ON b.id = p.batch_id
    WHERE p.id = p_profile_id
      AND (
        b.batch_number <= 7
        OR (b.graduation_year IS NOT NULL AND b.graduation_year <= extract(year FROM now()))
        OR EXISTS (
          SELECT 1
          FROM public.employment_records r
          LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
          WHERE r.profile_id = p.id
            AND r.is_current
            AND coalesce(t.slug, '') NOT ILIKE '%intern%'
        )
      )
  );
$fn$;

/** Short public card for a profile: name, batch, current role, photo path. */
CREATE OR REPLACE FUNCTION public.member_tools_card(p_profile_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'id', p.id,
    'public_uid', p.public_uid,
    'full_name', p.full_name,
    'batch_name', b.display_name,
    'photo_path', p.profile_photo_path,
    'current_role', (
      SELECT jsonb_build_object('title', r.custom_job_title, 'organization', r.custom_company_name)
      FROM public.employment_records r
      WHERE r.profile_id = p.id AND r.is_current
      ORDER BY r.sort_order
      LIMIT 1
    )
  )
  FROM public.alumni_profiles p
  LEFT JOIN public.batches b ON b.id = p.batch_id
  WHERE p.id = p_profile_id;
$fn$;

-- ------------------------------------------------------ saved tool drafts

CREATE TABLE IF NOT EXISTS public.member_tool_state (
  profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  tool TEXT NOT NULL CHECK (tool IN ('cgpa', 'cv', 'cover')),
  data JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (octet_length(data::text) <= 200000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, tool)
);

-- -------------------------------------------------------------- trackers

CREATE TABLE IF NOT EXISTS public.member_trackers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  template TEXT NOT NULL CHECK (template IN ('exam', 'internship', 'job', 'goal', 'custom')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS member_trackers_profile_idx ON public.member_trackers(profile_id);

CREATE TABLE IF NOT EXISTS public.member_tracker_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracker_id UUID NOT NULL REFERENCES public.member_trackers(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  organization TEXT CHECK (char_length(organization) <= 160),
  status TEXT NOT NULL DEFAULT 'todo' CHECK (char_length(status) BETWEEN 1 AND 40),
  due_date DATE,
  link TEXT CHECK (char_length(link) <= 500),
  notes TEXT CHECK (char_length(notes) <= 2000),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS member_tracker_items_tracker_idx ON public.member_tracker_items(tracker_id);

-- ------------------------------------------------------- Ask an alumnus

CREATE TABLE IF NOT EXISTS public.advice_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  to_profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('advice', 'cv_review')),
  subject TEXT NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 160),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 3000),
  cv_link TEXT CHECK (char_length(cv_link) <= 500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'answered')),
  reply TEXT CHECK (char_length(reply) <= 5000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (from_profile_id <> to_profile_id)
);
CREATE INDEX IF NOT EXISTS advice_requests_from_idx ON public.advice_requests(from_profile_id);
CREATE INDEX IF NOT EXISTS advice_requests_to_idx ON public.advice_requests(to_profile_id);

-- ---------------------------------------------------- opportunities board

CREATE TABLE IF NOT EXISTS public.member_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  posted_by UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('job', 'internship')),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  organization TEXT NOT NULL CHECK (char_length(organization) BETWEEN 1 AND 160),
  location TEXT CHECK (char_length(location) <= 120),
  apply_url TEXT CHECK (char_length(apply_url) <= 500),
  deadline DATE,
  description TEXT CHECK (char_length(description) <= 5000),
  is_open BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS member_opportunities_open_idx ON public.member_opportunities(is_open, created_at DESC);

-- RLS on, no policies, no grants: only the functions below can reach the rows.
ALTER TABLE public.member_tool_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_trackers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_tracker_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advice_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_opportunities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_tool_state, public.member_trackers, public.member_tracker_items,
  public.advice_requests, public.member_opportunities FROM PUBLIC, anon, authenticated;

-- ============================================================ tool drafts

CREATE OR REPLACE FUNCTION public.tool_state_get(p_token TEXT, p_tool TEXT)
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
  RETURN jsonb_build_object('success', true, 'data',
    (SELECT data FROM public.member_tool_state WHERE profile_id = v_me AND tool = p_tool));
END;
$fn$;

CREATE OR REPLACE FUNCTION public.tool_state_save(p_token TEXT, p_tool TEXT, p_data JSONB)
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
  IF p_tool NOT IN ('cgpa', 'cv', 'cover') OR p_data IS NULL OR octet_length(p_data::text) > 200000 THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_input');
  END IF;
  INSERT INTO public.member_tool_state (profile_id, tool, data, updated_at)
  VALUES (v_me, p_tool, p_data, now())
  ON CONFLICT (profile_id, tool) DO UPDATE SET data = excluded.data, updated_at = now();
  RETURN jsonb_build_object('success', true);
END;
$fn$;

-- =============================================================== trackers

CREATE OR REPLACE FUNCTION public.trackers_list(p_token TEXT)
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
  RETURN jsonb_build_object('success', true, 'trackers', coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', t.id,
      'title', t.title,
      'template', t.template,
      'created_at', t.created_at,
      'items', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', i.id,
          'title', i.title,
          'organization', i.organization,
          'status', i.status,
          'due_date', i.due_date,
          'link', i.link,
          'notes', i.notes,
          'sort_order', i.sort_order
        ) ORDER BY i.sort_order, i.created_at)
        FROM public.member_tracker_items i
        WHERE i.tracker_id = t.id
      ), '[]'::jsonb)
    ) ORDER BY t.created_at DESC)
    FROM public.member_trackers t
    WHERE t.profile_id = v_me
  ), '[]'::jsonb));
END;
$fn$;

/** Creates a tracker with optional starter items [{title, status, due_date, ...}]. */
CREATE OR REPLACE FUNCTION public.tracker_create(p_token TEXT, p_title TEXT, p_template TEXT, p_items JSONB DEFAULT '[]'::jsonb)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_profile(p_token);
  v_id UUID;
  v_item JSONB;
  v_n INTEGER := 0;
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF (SELECT count(*) FROM public.member_trackers WHERE profile_id = v_me) >= 30 THEN
    RETURN jsonb_build_object('success', false, 'status', 'limit_reached');
  END IF;
  INSERT INTO public.member_trackers (profile_id, title, template)
  VALUES (v_me, left(btrim(p_title), 120), p_template)
  RETURNING id INTO v_id;
  FOR v_item IN SELECT * FROM jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) LIMIT 100 LOOP
    v_n := v_n + 1;
    INSERT INTO public.member_tracker_items (tracker_id, profile_id, title, organization, status, due_date, link, notes, sort_order)
    VALUES (
      v_id, v_me,
      left(coalesce(nullif(btrim(v_item->>'title'), ''), 'Item'), 200),
      nullif(left(btrim(v_item->>'organization'), 160), ''),
      left(coalesce(nullif(v_item->>'status', ''), 'todo'), 40),
      nullif(v_item->>'due_date', '')::date,
      nullif(left(btrim(v_item->>'link'), 500), ''),
      nullif(left(v_item->>'notes', 2000), ''),
      v_n
    );
  END LOOP;
  RETURN jsonb_build_object('success', true, 'id', v_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.tracker_rename(p_token TEXT, p_tracker_id UUID, p_title TEXT)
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
  IF nullif(btrim(p_title), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_input');
  END IF;
  UPDATE public.member_trackers SET title = left(btrim(p_title), 120), updated_at = now()
  WHERE id = p_tracker_id AND profile_id = v_me;
  RETURN jsonb_build_object('success', FOUND);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.tracker_delete(p_token TEXT, p_tracker_id UUID)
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
  DELETE FROM public.member_trackers WHERE id = p_tracker_id AND profile_id = v_me;
  RETURN jsonb_build_object('success', FOUND);
END;
$fn$;

/** Adds an item (p_item->>'id' empty) or updates one of the caller's items. */
CREATE OR REPLACE FUNCTION public.tracker_item_save(p_token TEXT, p_tracker_id UUID, p_item JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_profile(p_token);
  v_id UUID := nullif(p_item->>'id', '')::uuid;
  v_title TEXT := left(nullif(btrim(p_item->>'title'), ''), 200);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF v_title IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_input');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.member_trackers WHERE id = p_tracker_id AND profile_id = v_me) THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  IF v_id IS NULL THEN
    IF (SELECT count(*) FROM public.member_tracker_items WHERE tracker_id = p_tracker_id) >= 300 THEN
      RETURN jsonb_build_object('success', false, 'status', 'limit_reached');
    END IF;
    INSERT INTO public.member_tracker_items (tracker_id, profile_id, title, organization, status, due_date, link, notes, sort_order)
    VALUES (
      p_tracker_id, v_me, v_title,
      nullif(left(btrim(p_item->>'organization'), 160), ''),
      left(coalesce(nullif(p_item->>'status', ''), 'todo'), 40),
      nullif(p_item->>'due_date', '')::date,
      nullif(left(btrim(p_item->>'link'), 500), ''),
      nullif(left(p_item->>'notes', 2000), ''),
      coalesce((SELECT max(sort_order) + 1 FROM public.member_tracker_items WHERE tracker_id = p_tracker_id), 1)
    )
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.member_tracker_items SET
      title = v_title,
      organization = nullif(left(btrim(p_item->>'organization'), 160), ''),
      status = left(coalesce(nullif(p_item->>'status', ''), 'todo'), 40),
      due_date = nullif(p_item->>'due_date', '')::date,
      link = nullif(left(btrim(p_item->>'link'), 500), ''),
      notes = nullif(left(p_item->>'notes', 2000), ''),
      updated_at = now()
    WHERE id = v_id AND tracker_id = p_tracker_id AND profile_id = v_me;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'status', 'not_found');
    END IF;
  END IF;
  UPDATE public.member_trackers SET updated_at = now() WHERE id = p_tracker_id;
  RETURN jsonb_build_object('success', true, 'id', v_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.tracker_item_delete(p_token TEXT, p_item_id UUID)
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
  DELETE FROM public.member_tracker_items WHERE id = p_item_id AND profile_id = v_me;
  RETURN jsonb_build_object('success', FOUND);
END;
$fn$;

-- ======================================================== Ask an alumnus

/** Verified alumni a member can write to (not themselves). */
CREATE OR REPLACE FUNCTION public.advice_alumni_list(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_verified(p_token);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status',
      CASE WHEN public.member_tools_profile(p_token) IS NULL THEN 'invalid_session' ELSE 'not_member' END);
  END IF;
  RETURN jsonb_build_object('success', true, 'alumni', coalesce((
    SELECT jsonb_agg(public.member_tools_card(p.id) ORDER BY p.full_name)
    FROM public.alumni_profiles p
    WHERE p.id <> v_me
      AND p.profile_state = 'active'
      AND p.publication_status = 'published'
      AND p.verification_status = 'admin_verified'
      AND public.member_is_alumnus(p.id)
  ), '[]'::jsonb));
END;
$fn$;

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
  IF p_to IS NULL OR p_to = v_me OR p_kind NOT IN ('advice', 'cv_review')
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
  -- Keeps inboxes calm: 5 new requests a day, and one open request per alumnus.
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

/** The caller's sent and received requests, with the other person's card. */
CREATE OR REPLACE FUNCTION public.advice_requests_mine(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_verified(p_token);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status',
      CASE WHEN public.member_tools_profile(p_token) IS NULL THEN 'invalid_session' ELSE 'not_member' END);
  END IF;
  RETURN jsonb_build_object(
    'success', true,
    'is_alumnus', public.member_is_alumnus(v_me),
    'sent', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id, 'kind', r.kind, 'subject', r.subject, 'message', r.message, 'cv_link', r.cv_link,
        'status', r.status, 'reply', r.reply, 'created_at', r.created_at, 'updated_at', r.updated_at,
        'person', public.member_tools_card(r.to_profile_id)
      ) ORDER BY r.created_at DESC)
      FROM public.advice_requests r WHERE r.from_profile_id = v_me
    ), '[]'::jsonb),
    'received', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id, 'kind', r.kind, 'subject', r.subject, 'message', r.message, 'cv_link', r.cv_link,
        'status', r.status, 'reply', r.reply, 'created_at', r.created_at, 'updated_at', r.updated_at,
        'person', public.member_tools_card(r.from_profile_id)
      ) ORDER BY r.created_at DESC)
      FROM public.advice_requests r WHERE r.to_profile_id = v_me
    ), '[]'::jsonb)
  );
END;
$fn$;

/** Recipient accepts, declines or answers (status 'answered' with a reply). */
CREATE OR REPLACE FUNCTION public.advice_request_respond(p_token TEXT, p_id UUID, p_status TEXT, p_reply TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_verified(p_token);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF p_status NOT IN ('accepted', 'declined', 'answered')
     OR (p_status = 'answered' AND nullif(btrim(p_reply), '') IS NULL) THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_input');
  END IF;
  UPDATE public.advice_requests SET
    status = p_status,
    reply = CASE WHEN nullif(btrim(p_reply), '') IS NULL THEN reply ELSE left(btrim(p_reply), 5000) END,
    updated_at = now()
  WHERE id = p_id AND to_profile_id = v_me;
  RETURN jsonb_build_object('success', FOUND);
END;
$fn$;

/** Sender withdraws a request the alumnus has not answered yet. */
CREATE OR REPLACE FUNCTION public.advice_request_withdraw(p_token TEXT, p_id UUID)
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
  DELETE FROM public.advice_requests WHERE id = p_id AND from_profile_id = v_me AND status IN ('pending', 'declined');
  RETURN jsonb_build_object('success', FOUND);
END;
$fn$;

-- ==================================================== opportunities board

CREATE OR REPLACE FUNCTION public.opportunities_list(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_verified(p_token);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status',
      CASE WHEN public.member_tools_profile(p_token) IS NULL THEN 'invalid_session' ELSE 'not_member' END);
  END IF;
  RETURN jsonb_build_object(
    'success', true,
    'can_post', public.member_is_alumnus(v_me),
    'opportunities', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', o.id, 'kind', o.kind, 'title', o.title, 'organization', o.organization,
        'location', o.location, 'apply_url', o.apply_url, 'deadline', o.deadline,
        'description', o.description, 'is_open', o.is_open, 'created_at', o.created_at,
        'is_mine', o.posted_by = v_me,
        'poster', public.member_tools_card(o.posted_by)
      ) ORDER BY o.created_at DESC)
      FROM public.member_opportunities o
      WHERE (o.is_open AND (o.deadline IS NULL OR o.deadline >= current_date - 7)) OR o.posted_by = v_me
    ), '[]'::jsonb)
  );
END;
$fn$;

/** Alumni post (p_post->>'id' empty) or edit their own post. */
CREATE OR REPLACE FUNCTION public.opportunity_save(p_token TEXT, p_post JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_verified(p_token);
  v_id UUID := nullif(p_post->>'id', '')::uuid;
  v_title TEXT := left(nullif(btrim(p_post->>'title'), ''), 160);
  v_org TEXT := left(nullif(btrim(p_post->>'organization'), ''), 160);
  v_kind TEXT := p_post->>'kind';
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF NOT public.member_is_alumnus(v_me) THEN
    RETURN jsonb_build_object('success', false, 'status', 'alumni_only');
  END IF;
  IF v_title IS NULL OR v_org IS NULL OR v_kind NOT IN ('job', 'internship') THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_input');
  END IF;
  IF v_id IS NULL THEN
    IF (SELECT count(*) FROM public.member_opportunities WHERE posted_by = v_me AND created_at > now() - interval '1 day') >= 10 THEN
      RETURN jsonb_build_object('success', false, 'status', 'too_many');
    END IF;
    INSERT INTO public.member_opportunities (posted_by, kind, title, organization, location, apply_url, deadline, description)
    VALUES (
      v_me, v_kind, v_title, v_org,
      nullif(left(btrim(p_post->>'location'), 120), ''),
      nullif(left(btrim(p_post->>'apply_url'), 500), ''),
      nullif(p_post->>'deadline', '')::date,
      nullif(left(btrim(p_post->>'description'), 5000), '')
    )
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.member_opportunities SET
      kind = v_kind, title = v_title, organization = v_org,
      location = nullif(left(btrim(p_post->>'location'), 120), ''),
      apply_url = nullif(left(btrim(p_post->>'apply_url'), 500), ''),
      deadline = nullif(p_post->>'deadline', '')::date,
      description = nullif(left(btrim(p_post->>'description'), 5000), ''),
      is_open = coalesce((p_post->>'is_open')::boolean, is_open),
      updated_at = now()
    WHERE id = v_id AND posted_by = v_me;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'status', 'not_found');
    END IF;
  END IF;
  RETURN jsonb_build_object('success', true, 'id', v_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.opportunity_delete(p_token TEXT, p_id UUID)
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
  DELETE FROM public.member_opportunities WHERE id = p_id AND posted_by = v_me;
  RETURN jsonb_build_object('success', FOUND);
END;
$fn$;

-- ================================================================ grants

REVOKE ALL ON FUNCTION public.member_tools_profile(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.member_tools_verified(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.member_is_alumnus(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.member_tools_card(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_tools_profile(TEXT) TO service_role;

DO $grants$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'tool_state_get(TEXT, TEXT)',
    'tool_state_save(TEXT, TEXT, JSONB)',
    'trackers_list(TEXT)',
    'tracker_create(TEXT, TEXT, TEXT, JSONB)',
    'tracker_rename(TEXT, UUID, TEXT)',
    'tracker_delete(TEXT, UUID)',
    'tracker_item_save(TEXT, UUID, JSONB)',
    'tracker_item_delete(TEXT, UUID)',
    'advice_alumni_list(TEXT)',
    'advice_request_send(TEXT, UUID, TEXT, TEXT, TEXT, TEXT)',
    'advice_requests_mine(TEXT)',
    'advice_request_respond(TEXT, UUID, TEXT, TEXT)',
    'advice_request_withdraw(TEXT, UUID)',
    'opportunities_list(TEXT)',
    'opportunity_save(TEXT, JSONB)',
    'opportunity_delete(TEXT, UUID)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO anon, authenticated', f);
  END LOOP;
END;
$grants$;
