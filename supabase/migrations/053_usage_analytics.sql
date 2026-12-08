-- 053: Usage analytics for the admin panels (counts only).
--
-- - New admin section 'analytics'. Super Admins and full-access admins have it;
--   a limited admin has it only when it is ticked for them.
-- - public.usage_events keeps one small row per login, visit, page, tool open
--   or tool action: what happened, when, phone/tablet/desktop, installed app or
--   browser, and whose account (or a random browser id for logged-out visitors).
--   No names, CV text, job posts, messages or other content are ever stored.
-- - Admins never read the rows. admin_usage_analytics() returns totals only:
--   no list of who did what.
-- - Logins are recorded by the database itself (every new member session), so
--   they are counted even on old app versions. Earlier logins are copied in from
--   the sessions that still exist.
-- - Rows older than 13 months are removed automatically.

-- ---------------------------------------------------------------------------
-- 1. New section 'analytics'
-- ---------------------------------------------------------------------------

ALTER TABLE public.admin_access DROP CONSTRAINT IF EXISTS admin_access_known_sections;
ALTER TABLE public.admin_access ADD CONSTRAINT admin_access_known_sections CHECK (
  permissions <@ ARRAY['dashboard','analytics','people','companies','catalog','batches','submissions','roster','activities','database','ai']::TEXT[]
);

CREATE OR REPLACE FUNCTION public.admin_clean_permissions(p_permissions TEXT[])
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT coalesce(array_agg(DISTINCT s ORDER BY s), '{}')
  FROM unnest(coalesce(p_permissions, '{}')) s
  WHERE s = ANY (ARRAY['dashboard','analytics','people','companies','catalog','batches','submissions','roster','activities','database','ai']);
$fn$;

-- ---------------------------------------------------------------------------
-- 2. Event table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.usage_events (
  id BIGSERIAL PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- login: a member logged in or signed up (written by the database)
  -- open: a visit (first page of a browser tab)
  -- page: a page was opened; tool: a member tool was opened
  -- action: something done in a tool (ats_check, ats_ai, cv_pdf, cover_print)
  -- install: the site was installed as a phone app
  event TEXT NOT NULL CHECK (event IN ('login', 'open', 'page', 'tool', 'action', 'install')),
  name TEXT NOT NULL DEFAULT '' CHECK (name ~ '^[a-z0-9_]{0,40}$'),
  profile_id UUID REFERENCES public.alumni_profiles(id) ON DELETE SET NULL,
  -- Random id the browser makes for itself, only for logged-out visits.
  visitor TEXT CHECK (visitor ~ '^[a-zA-Z0-9-]{8,40}$'),
  device TEXT CHECK (device IN ('phone', 'tablet', 'desktop')),
  is_app BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS usage_events_time_idx ON public.usage_events (occurred_at);
CREATE INDEX IF NOT EXISTS usage_events_profile_idx ON public.usage_events (profile_id, occurred_at);

ALTER TABLE public.usage_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.usage_events FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.usage_events_id_seq FROM PUBLIC, anon, authenticated;

-- Copy in earlier logins from the member sessions that still exist.
INSERT INTO public.usage_events (occurred_at, event, profile_id)
SELECT s.created_at, 'login', s.profile_id
FROM public.student_sessions s
WHERE NOT EXISTS (SELECT 1 FROM public.usage_events e WHERE e.event = 'login');

-- Every new member session is a login (password, mobile number, emailed code or sign-up).
CREATE OR REPLACE FUNCTION public.usage_log_login()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.usage_events (event, profile_id) VALUES ('login', NEW.profile_id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Analytics must never stop anyone logging in.
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.usage_log_login() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS usage_log_login ON public.student_sessions;
CREATE TRIGGER usage_log_login
  AFTER INSERT ON public.student_sessions
  FOR EACH ROW EXECUTE FUNCTION public.usage_log_login();

-- ---------------------------------------------------------------------------
-- 3. Recording from the site (anyone; counts only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.usage_track(
  p_token TEXT,
  p_visitor TEXT,
  p_event TEXT,
  p_name TEXT,
  p_device TEXT,
  p_app BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile UUID;
  v_visitor TEXT;
  v_name TEXT := lower(coalesce(p_name, ''));
BEGIN
  IF p_event IS NULL OR p_event NOT IN ('open', 'page', 'tool', 'action', 'install') THEN RETURN; END IF;
  IF v_name !~ '^[a-z0-9_]{0,40}$' THEN RETURN; END IF;
  IF p_device IS NOT NULL AND p_device NOT IN ('phone', 'tablet', 'desktop') THEN RETURN; END IF;

  IF coalesce(p_token, '') <> '' THEN
    v_profile := public.auth_session_profile(p_token);
  END IF;
  IF v_profile IS NULL THEN
    IF coalesce(p_visitor, '') !~ '^[a-zA-Z0-9-]{8,40}$' THEN RETURN; END IF;
    v_visitor := p_visitor;
  END IF;

  -- The same thing from the same person within 15 seconds counts once.
  IF EXISTS (
    SELECT 1 FROM public.usage_events e
    WHERE e.occurred_at > now() - interval '15 seconds'
      AND e.event = p_event AND e.name = v_name
      AND (e.profile_id = v_profile OR e.visitor = v_visitor)
  ) THEN
    RETURN;
  END IF;

  -- A hard daily ceiling, so a script cannot flood the table.
  IF (SELECT count(*) FROM public.usage_events WHERE occurred_at > now() - interval '1 day') > 50000 THEN
    RETURN;
  END IF;

  INSERT INTO public.usage_events (event, name, profile_id, visitor, device, is_app)
  VALUES (p_event, v_name, v_profile, v_visitor, p_device, coalesce(p_app, false));

  -- Now and then, drop rows older than 13 months.
  IF random() < 0.01 THEN
    DELETE FROM public.usage_events WHERE occurred_at < now() - interval '13 months';
  END IF;
END;
$fn$;

REVOKE ALL ON FUNCTION public.usage_track(TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.usage_track(TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Admin report (totals only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_usage_analytics(p_days INTEGER DEFAULT 30)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_days INTEGER := least(greatest(coalesce(p_days, 30), 1), 365);
  v_tz CONSTANT TEXT := 'Asia/Dhaka';
  v_today DATE := (now() AT TIME ZONE 'Asia/Dhaka')::date;
  v_from TIMESTAMPTZ;
  v_prev_from TIMESTAMPTZ;
  v_result JSONB;
BEGIN
  IF NOT public.has_admin_access(ARRAY['analytics']::TEXT[]) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  -- Whole days in Dhaka time: today plus the days before it.
  v_from := ((v_today - (v_days - 1))::timestamp AT TIME ZONE v_tz);
  v_prev_from := ((v_today - (2 * v_days - 1))::timestamp AT TIME ZONE v_tz);

  WITH ev AS (
    SELECT e.*, (e.occurred_at AT TIME ZONE v_tz) AS local_at
    FROM public.usage_events e
    WHERE e.occurred_at >= v_prev_from
  ),
  cur AS (SELECT * FROM ev WHERE occurred_at >= v_from),
  prev AS (SELECT * FROM ev WHERE occurred_at < v_from),
  members AS (
    SELECT p.id, p.batch_id, p.created_at
    FROM public.alumni_profiles p
    JOIN public.student_id_registry r ON r.claimed_profile_id = p.id AND r.claim_status = 'claimed'
  ),
  first_seen AS (
    SELECT profile_id, min(occurred_at) AS first_at
    FROM public.usage_events WHERE profile_id IS NOT NULL GROUP BY profile_id
  ),
  days AS (
    SELECT generate_series(v_today - (v_days - 1), v_today, interval '1 day')::date AS d
  ),
  daily AS (
    SELECT d.d,
      (SELECT count(*) FROM cur WHERE cur.event = 'login' AND cur.local_at::date = d.d) AS logins,
      (SELECT count(DISTINCT profile_id) FROM cur WHERE cur.event = 'login' AND cur.local_at::date = d.d) AS login_members,
      (SELECT count(DISTINCT profile_id) FROM cur WHERE cur.profile_id IS NOT NULL AND cur.local_at::date = d.d) AS active_members,
      (SELECT count(*) FROM cur WHERE cur.event = 'open' AND cur.local_at::date = d.d) AS visits,
      (SELECT count(*) FROM cur WHERE cur.event IN ('tool', 'action') AND cur.local_at::date = d.d) AS tool_uses
    FROM days d
  ),
  tool_names AS (
    SELECT unnest(ARRAY['ats','cv','cgpa','cover','trackers','ask','opportunities']) AS name
  ),
  tools AS (
    SELECT t.name,
      (SELECT count(*) FROM cur WHERE cur.event = 'tool' AND cur.name = t.name) AS opens,
      (SELECT count(DISTINCT profile_id) FROM cur WHERE cur.event = 'tool' AND cur.name = t.name) AS members,
      (SELECT count(*) FROM (
         SELECT profile_id FROM cur
         WHERE cur.event = 'tool' AND cur.name = t.name AND profile_id IS NOT NULL
         GROUP BY profile_id HAVING count(DISTINCT local_at::date) >= 2
       ) x) AS repeat_members,
      (SELECT count(*) FROM prev WHERE prev.event = 'tool' AND prev.name = t.name) AS prev_opens,
      (SELECT count(DISTINCT profile_id) FROM public.usage_events a WHERE a.event = 'tool' AND a.name = t.name) AS ever_members
    FROM tool_names t
  ),
  batch_rows AS (
    SELECT b.id, b.display_name, b.batch_number,
      (SELECT count(*) FROM members m WHERE m.batch_id = b.id) AS members,
      (SELECT count(*) FROM cur JOIN members m ON m.id = cur.profile_id WHERE m.batch_id = b.id AND cur.event = 'login') AS logins,
      (SELECT count(DISTINCT cur.profile_id) FROM cur JOIN members m ON m.id = cur.profile_id WHERE m.batch_id = b.id AND cur.event = 'login') AS login_members,
      (SELECT count(DISTINCT cur.profile_id) FROM cur JOIN members m ON m.id = cur.profile_id WHERE m.batch_id = b.id) AS active_members,
      (SELECT count(*) FROM cur JOIN members m ON m.id = cur.profile_id WHERE m.batch_id = b.id AND cur.event IN ('tool', 'action')) AS tool_uses
    FROM public.batches b
  )
  SELECT jsonb_build_object(
    'days', v_days,
    'today', v_today,
    'tracking_since', (SELECT min(occurred_at) FROM public.usage_events),
    'page_tracking_since', (SELECT min(occurred_at) FROM public.usage_events WHERE event <> 'login'),
    'kpis', jsonb_build_object(
      'logins', (SELECT count(*) FROM cur WHERE event = 'login'),
      'logins_prev', (SELECT count(*) FROM prev WHERE event = 'login'),
      'login_members', (SELECT count(DISTINCT profile_id) FROM cur WHERE event = 'login'),
      'active_members', (SELECT count(DISTINCT profile_id) FROM cur WHERE profile_id IS NOT NULL),
      'active_members_prev', (SELECT count(DISTINCT profile_id) FROM prev WHERE profile_id IS NOT NULL),
      'dau', (SELECT count(DISTINCT profile_id) FROM ev WHERE profile_id IS NOT NULL AND local_at::date = v_today),
      'wau', (SELECT count(DISTINCT profile_id) FROM public.usage_events WHERE profile_id IS NOT NULL AND occurred_at >= ((v_today - 6)::timestamp AT TIME ZONE v_tz)),
      'mau', (SELECT count(DISTINCT profile_id) FROM public.usage_events WHERE profile_id IS NOT NULL AND occurred_at >= ((v_today - 29)::timestamp AT TIME ZONE v_tz)),
      'new_members', (SELECT count(*) FROM first_seen f JOIN members m ON m.id = f.profile_id WHERE f.first_at >= v_from),
      'returning_members', (
        SELECT count(DISTINCT c.profile_id) FROM cur c JOIN first_seen f ON f.profile_id = c.profile_id
        WHERE f.first_at < v_from
      ),
      'visits', (SELECT count(*) FROM cur WHERE event = 'open'),
      'visits_prev', (SELECT count(*) FROM prev WHERE event = 'open'),
      'guest_visitors', (SELECT count(DISTINCT visitor) FROM cur WHERE visitor IS NOT NULL),
      'tool_uses', (SELECT count(*) FROM cur WHERE event IN ('tool', 'action')),
      'tool_uses_prev', (SELECT count(*) FROM prev WHERE event IN ('tool', 'action')),
      'signups', (SELECT count(*) FROM members WHERE created_at >= v_from),
      'installs', (SELECT count(*) FROM cur WHERE event = 'install')
    ),
    'members', jsonb_build_object(
      'total', (SELECT count(*) FROM members),
      'ever_logged_in', (SELECT count(DISTINCT e.profile_id) FROM public.usage_events e JOIN members m ON m.id = e.profile_id WHERE e.event = 'login'),
      'used_a_tool', (SELECT count(DISTINCT e.profile_id) FROM public.usage_events e JOIN members m ON m.id = e.profile_id WHERE e.event IN ('tool', 'action')),
      'used_two_tools', (
        SELECT count(*) FROM (
          SELECT e.profile_id FROM public.usage_events e JOIN members m ON m.id = e.profile_id
          WHERE e.event = 'tool' GROUP BY e.profile_id HAVING count(DISTINCT e.name) >= 2
        ) x
      ),
      'password_set', (
        SELECT count(*) FROM public.student_credentials c
        JOIN public.student_id_registry r ON r.id = c.registry_id AND r.claim_status = 'claimed'
      ),
      'app_users', (SELECT count(DISTINCT profile_id) FROM public.usage_events WHERE profile_id IS NOT NULL AND is_app)
    ),
    'daily', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'date', d, 'logins', logins, 'login_members', login_members,
        'active_members', active_members, 'visits', visits, 'tool_uses', tool_uses
      ) ORDER BY d), '[]'::jsonb) FROM daily),
    'tools', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'name', name, 'opens', opens, 'members', members, 'repeat_members', repeat_members,
        'prev_opens', prev_opens, 'ever_members', ever_members
      ) ORDER BY opens DESC, name), '[]'::jsonb) FROM tools),
    'actions', (SELECT coalesce(jsonb_object_agg(name, n), '{}'::jsonb) FROM (
        SELECT name, count(*) AS n FROM cur WHERE event = 'action' GROUP BY name
      ) a),
    'batches', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'name', display_name, 'members', members, 'logins', logins,
        'login_members', login_members, 'active_members', active_members, 'tool_uses', tool_uses
      ) ORDER BY logins DESC, active_members DESC, batch_number), '[]'::jsonb)
      FROM batch_rows WHERE members > 0),
    'hours', (SELECT jsonb_agg(coalesce(n, 0) ORDER BY h) FROM (
        SELECT h, (SELECT count(*) FROM cur WHERE extract(hour FROM local_at) = h AND event IN ('login', 'open', 'tool', 'action')) AS n
        FROM generate_series(0, 23) h
      ) x),
    'weekdays', (SELECT jsonb_agg(coalesce(n, 0) ORDER BY w) FROM (
        -- 0 = Saturday ... 6 = Friday (the week as it runs in Bangladesh)
        SELECT w, (SELECT count(*) FROM cur WHERE ((extract(dow FROM local_at)::int + 1) % 7) = w AND event IN ('login', 'open', 'tool', 'action')) AS n
        FROM generate_series(0, 6) w
      ) x),
    'devices', jsonb_build_object(
      'phone', (SELECT count(*) FROM cur WHERE event = 'open' AND device = 'phone'),
      'tablet', (SELECT count(*) FROM cur WHERE event = 'open' AND device = 'tablet'),
      'desktop', (SELECT count(*) FROM cur WHERE event = 'open' AND device = 'desktop'),
      'app', (SELECT count(*) FROM cur WHERE event = 'open' AND is_app),
      'browser', (SELECT count(*) FROM cur WHERE event = 'open' AND NOT is_app)
    ),
    'pages', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', name, 'views', n) ORDER BY n DESC), '[]'::jsonb) FROM (
        SELECT name, count(*) AS n FROM cur WHERE event = 'page' GROUP BY name ORDER BY n DESC LIMIT 12
      ) p),
    'community', jsonb_build_object(
      'asks_sent', (SELECT count(*) FROM public.advice_requests WHERE created_at >= v_from),
      'cv_reviews_sent', (SELECT count(*) FROM public.advice_requests WHERE created_at >= v_from AND kind = 'cv_review'),
      'asks_answered', (SELECT count(*) FROM public.advice_requests WHERE created_at >= v_from AND status IN ('answered', 'accepted')),
      'asks_pending', (SELECT count(*) FROM public.advice_requests WHERE status = 'pending'),
      'median_reply_hours', (
        SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (updated_at - created_at)) / 3600))::numeric, 1)
        FROM public.advice_requests WHERE created_at >= v_from AND status IN ('answered', 'accepted', 'declined')
      ),
      'opportunities_posted', (SELECT count(*) FROM public.member_opportunities WHERE created_at >= v_from),
      'opportunities_open', (SELECT count(*) FROM public.member_opportunities WHERE is_open),
      'trackers_created', (SELECT count(*) FROM public.member_trackers WHERE created_at >= v_from),
      'tracker_items_added', (SELECT count(*) FROM public.member_tracker_items WHERE created_at >= v_from),
      'corrections_sent', (SELECT count(*) FROM public.content_corrections WHERE created_at >= v_from)
    )
  ) INTO v_result;

  RETURN v_result;
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_usage_analytics(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_usage_analytics(INTEGER) TO authenticated;
