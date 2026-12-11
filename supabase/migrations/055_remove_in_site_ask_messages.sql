-- Ask Alumni no longer sends messages inside the site: students reach alumni by
-- Facebook, email or WhatsApp. Remove the in-site request and reply feature and
-- every request and reply stored for it.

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

DROP FUNCTION IF EXISTS public.advice_request_send(TEXT, UUID, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.advice_requests_mine(TEXT);
DROP FUNCTION IF EXISTS public.advice_request_respond(TEXT, UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.advice_request_withdraw(TEXT, UUID);
DROP TABLE IF EXISTS public.advice_requests;
