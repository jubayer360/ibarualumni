-- 062: Member notifications with email opt-out.
--
-- Rule: the bell in the header shows everything. Email goes out only for things
-- the member has to act on, and every member can turn email off.
--
--   What happens                                   Bell   Email (if on)
--   ---------------------------------------------  -----  -------------
--   Someone flags or suggests a fix on MY profile   yes    yes  (only I can fix it)
--   A new job or internship matches me              yes    yes  (apply before the deadline)
--   A suggestion or flag on a company I worked at   yes    no   (admins fix company pages)
--
-- Matching openings:
--   internship -> current students (not alumni)
--   job        -> final-year students, alumni with no current job, and anyone
--                 who ticked "I'm open to new jobs" in notification settings.
--
-- Emails are sent by the edge function send-notification-emails, which claims
-- queued rows with notification_email_claim() (service role only). The site
-- asks it to run right after a correction or an opening is posted. Each email
-- carries a one-click unsubscribe link (www.helloiba.com/?unsubscribe=<token>).
--
-- Run in the Supabase SQL Editor. Safe to run twice.

-- ============================================================ tables

CREATE TABLE IF NOT EXISTS public.member_notification_prefs (
  profile_id UUID PRIMARY KEY REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  email_enabled BOOLEAN NOT NULL DEFAULT true,   -- master switch
  email_profile BOOLEAN NOT NULL DEFAULT true,   -- flags and suggestions on my profile
  email_openings BOOLEAN NOT NULL DEFAULT true,  -- jobs and internships matched to me
  open_to_jobs BOOLEAN NOT NULL DEFAULT false,   -- match me with jobs even if I have one
  unsubscribe_token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.member_notification_prefs ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.member_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.alumni_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('profile_flag', 'profile_suggestion', 'company_flag', 'company_suggestion', 'opening')),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  body TEXT CHECK (char_length(body) <= 600),
  link_tab TEXT,
  link_param TEXT,
  source_id UUID NOT NULL,             -- content_corrections.id or member_opportunities.id
  email_status TEXT NOT NULL DEFAULT 'none'
    CHECK (email_status IN ('none', 'pending', 'sending', 'sent', 'skipped', 'failed')),
  email_attempts INTEGER NOT NULL DEFAULT 0,
  email_claimed_at TIMESTAMPTZ,
  emailed_at TIMESTAMPTZ,
  email_error TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (profile_id, kind, source_id)
);
ALTER TABLE public.member_notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS member_notifications_profile_idx ON public.member_notifications (profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS member_notifications_email_idx ON public.member_notifications (created_at)
  WHERE email_status IN ('pending', 'sending');
CREATE INDEX IF NOT EXISTS member_notifications_source_idx ON public.member_notifications (source_id);

-- No policies: the browser never reads these tables directly, only through the
-- SECURITY DEFINER functions below with the member's session token.
REVOKE ALL ON public.member_notification_prefs FROM anon, authenticated;
REVOKE ALL ON public.member_notifications FROM anon, authenticated;

-- ============================================================ helpers

/** Does this member want email for this kind of notification right now? */
CREATE OR REPLACE FUNCTION public.notification_email_allowed(p_profile_id UUID, p_kind TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT
    p_kind IN ('profile_flag', 'profile_suggestion', 'opening')
    AND EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = p_profile_id
        AND p.profile_state = 'active'
        AND nullif(btrim(p.contact_email), '') IS NOT NULL
    )
    AND coalesce((
      SELECT s.email_enabled AND CASE WHEN p_kind = 'opening' THEN s.email_openings ELSE s.email_profile END
      FROM public.member_notification_prefs s WHERE s.profile_id = p_profile_id
    ), true);
$fn$;

/** Add one notification (once per member, kind and source). */
CREATE OR REPLACE FUNCTION public.notify_member(
  p_profile_id UUID, p_kind TEXT, p_title TEXT, p_body TEXT,
  p_link_tab TEXT, p_link_param TEXT, p_source_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.member_notifications (profile_id, kind, title, body, link_tab, link_param, source_id, email_status)
  VALUES (
    p_profile_id, p_kind, left(p_title, 300), left(p_body, 600), p_link_tab, p_link_param, p_source_id,
    CASE WHEN public.notification_email_allowed(p_profile_id, p_kind) THEN 'pending' ELSE 'none' END
  )
  ON CONFLICT (profile_id, kind, source_id) DO NOTHING;
END;
$fn$;

/** A verified member who is still a student and finishes this year or next. */
CREATE OR REPLACE FUNCTION public.member_is_final_year(p_profile_id UUID)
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
      AND coalesce(p.graduation_year, b.graduation_year) IS NOT NULL
      AND coalesce(p.graduation_year, b.graduation_year) <= extract(year FROM now())::int + 1
  );
$fn$;

/** Alumni with a current job (not an internship). */
CREATE OR REPLACE FUNCTION public.member_has_current_job(p_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.employment_records r
    LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
    WHERE r.profile_id = p_profile_id
      AND r.is_current
      AND coalesce(t.slug, '') NOT ILIKE '%intern%'
  );
$fn$;

/** Is this opening a match for this member? */
CREATE OR REPLACE FUNCTION public.opening_matches_member(p_kind TEXT, p_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT CASE
    WHEN p_kind = 'internship' THEN NOT public.member_is_alumnus(p_profile_id)
    WHEN p_kind = 'job' THEN
      coalesce((SELECT s.open_to_jobs FROM public.member_notification_prefs s WHERE s.profile_id = p_profile_id), false)
      OR (public.member_is_alumnus(p_profile_id) AND NOT public.member_has_current_job(p_profile_id))
      OR (NOT public.member_is_alumnus(p_profile_id) AND public.member_is_final_year(p_profile_id))
    ELSE false
  END;
$fn$;

-- ============================================================ triggers

/** New suggestion or flag -> the profile owner (email) or alumni linked to the company (bell only). */
CREATE OR REPLACE FUNCTION public.notifications_on_correction()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_flag BOOLEAN := NEW.kind = 'flag';
  r RECORD;
BEGIN
  IF NEW.target_type = 'profile' THEN
    FOR r IN
      SELECT p.id, coalesce(p.public_uid, p.public_slug) AS link FROM public.alumni_profiles p
      WHERE (lower(p.public_uid) = lower(NEW.target_key) OR p.public_slug = NEW.target_key)
        AND p.id <> NEW.from_profile_id
    LOOP
      PERFORM public.notify_member(
        r.id,
        CASE WHEN v_flag THEN 'profile_flag' ELSE 'profile_suggestion' END,
        CASE WHEN v_flag THEN 'A linked alumnus flagged a detail on your profile'
             ELSE 'New suggestion for your profile' END,
        NEW.message, 'alumni', r.link, NEW.id
      );
    END LOOP;
  ELSIF NEW.target_type = 'company' THEN
    FOR r IN
      SELECT p.id FROM public.alumni_profiles p
      WHERE p.id <> NEW.from_profile_id
        AND p.profile_state = 'active'
        AND p.publication_status = 'published'
        AND public.corrections_linked_company(p.id, NEW.target_key)
    LOOP
      PERFORM public.notify_member(
        r.id,
        CASE WHEN v_flag THEN 'company_flag' ELSE 'company_suggestion' END,
        CASE WHEN v_flag THEN 'A linked alumnus flagged ' || NEW.target_label
             ELSE 'New suggestion for ' || NEW.target_label END,
        NEW.message, 'companies', NEW.target_key, NEW.id
      );
    END LOOP;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS notifications_on_correction ON public.content_corrections;
CREATE TRIGGER notifications_on_correction
  AFTER INSERT ON public.content_corrections
  FOR EACH ROW EXECUTE FUNCTION public.notifications_on_correction();

/** New open job or internship -> every verified member it matches. */
CREATE OR REPLACE FUNCTION public.notifications_on_opening()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  r RECORD;
  v_title TEXT;
  v_body TEXT;
BEGIN
  IF NOT NEW.is_open OR (NEW.deadline IS NOT NULL AND NEW.deadline < current_date) THEN
    RETURN NEW;
  END IF;
  v_title := CASE WHEN NEW.kind = 'internship' THEN 'Internship for you: ' ELSE 'Job for you: ' END
    || NEW.title || ' at ' || NEW.organization;
  v_body := concat_ws(' · ',
    nullif(NEW.location, ''),
    CASE WHEN NEW.deadline IS NOT NULL THEN 'Apply by ' || to_char(NEW.deadline, 'FMDD Mon YYYY') END,
    'Shared by ' || (SELECT coalesce(nullif(btrim(p.preferred_name), ''), p.full_name) FROM public.alumni_profiles p WHERE p.id = NEW.posted_by)
  );
  FOR r IN
    SELECT p.id FROM public.alumni_profiles p
    WHERE p.id <> NEW.posted_by
      AND p.profile_state = 'active'
      AND p.publication_status = 'published'
      AND p.verification_status = 'admin_verified'
      AND public.opening_matches_member(NEW.kind, p.id)
  LOOP
    PERFORM public.notify_member(r.id, 'opening', v_title, v_body, 'tools', 'opportunities', NEW.id);
  END LOOP;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS notifications_on_opening ON public.member_opportunities;
CREATE TRIGGER notifications_on_opening
  AFTER INSERT ON public.member_opportunities
  FOR EACH ROW EXECUTE FUNCTION public.notifications_on_opening();

/** A withdrawn suggestion or deleted opening takes its notifications with it; a closed opening stops unsent emails. */
CREATE OR REPLACE FUNCTION public.notifications_on_source_gone()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.member_notifications WHERE source_id = OLD.id;
    RETURN OLD;
  END IF;
  IF TG_TABLE_NAME = 'member_opportunities' AND OLD.is_open AND NOT NEW.is_open THEN
    UPDATE public.member_notifications SET email_status = 'skipped'
    WHERE source_id = NEW.id AND email_status = 'pending';
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS notifications_source_gone ON public.content_corrections;
CREATE TRIGGER notifications_source_gone
  AFTER DELETE ON public.content_corrections
  FOR EACH ROW EXECUTE FUNCTION public.notifications_on_source_gone();
DROP TRIGGER IF EXISTS notifications_source_gone ON public.member_opportunities;
CREATE TRIGGER notifications_source_gone
  AFTER DELETE OR UPDATE OF is_open ON public.member_opportunities
  FOR EACH ROW EXECUTE FUNCTION public.notifications_on_source_gone();

-- ============================================================ member RPCs

CREATE OR REPLACE FUNCTION public.notification_prefs_json(p_profile_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'email_enabled', coalesce(s.email_enabled, true),
    'email_profile', coalesce(s.email_profile, true),
    'email_openings', coalesce(s.email_openings, true),
    'open_to_jobs', coalesce(s.open_to_jobs, false),
    'email', (SELECT nullif(btrim(p.contact_email), '') FROM public.alumni_profiles p WHERE p.id = p_profile_id)
  )
  FROM (SELECT 1) one
  LEFT JOIN public.member_notification_prefs s ON s.profile_id = p_profile_id;
$fn$;

/** The bell: latest 30 notifications, unread count and email settings. */
CREATE OR REPLACE FUNCTION public.notifications_mine(p_token TEXT)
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
    'unread', (SELECT count(*) FROM public.member_notifications n WHERE n.profile_id = v_me AND n.read_at IS NULL),
    'prefs', public.notification_prefs_json(v_me),
    'items', coalesce((
      SELECT jsonb_agg(x ORDER BY x->>'created_at' DESC) FROM (
        SELECT jsonb_build_object(
          'id', n.id, 'kind', n.kind, 'title', n.title, 'body', n.body,
          'link_tab', n.link_tab, 'link_param', n.link_param,
          'created_at', n.created_at, 'read', n.read_at IS NOT NULL,
          'emailed', n.email_status = 'sent'
        ) AS x
        FROM public.member_notifications n
        WHERE n.profile_id = v_me
        ORDER BY n.created_at DESC
        LIMIT 30
      ) s
    ), '[]'::jsonb)
  );
END;
$fn$;

/** Opening the bell marks everything read, on every device. */
CREATE OR REPLACE FUNCTION public.notifications_mark_read(p_token TEXT)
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
  UPDATE public.member_notifications SET read_at = now() WHERE profile_id = v_me AND read_at IS NULL;
  RETURN jsonb_build_object('success', true);
END;
$fn$;

/** Save email settings. Keys left out keep their value. Turning email off drops unsent emails. */
CREATE OR REPLACE FUNCTION public.notification_prefs_save(p_token TEXT, p_prefs JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_profile(p_token);
  v_cur JSONB;
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  v_cur := public.notification_prefs_json(v_me);
  INSERT INTO public.member_notification_prefs AS s (profile_id, email_enabled, email_profile, email_openings, open_to_jobs, updated_at)
  VALUES (
    v_me,
    coalesce((p_prefs->>'email_enabled')::boolean, (v_cur->>'email_enabled')::boolean),
    coalesce((p_prefs->>'email_profile')::boolean, (v_cur->>'email_profile')::boolean),
    coalesce((p_prefs->>'email_openings')::boolean, (v_cur->>'email_openings')::boolean),
    coalesce((p_prefs->>'open_to_jobs')::boolean, (v_cur->>'open_to_jobs')::boolean),
    now()
  )
  ON CONFLICT (profile_id) DO UPDATE SET
    email_enabled = EXCLUDED.email_enabled,
    email_profile = EXCLUDED.email_profile,
    email_openings = EXCLUDED.email_openings,
    open_to_jobs = EXCLUDED.open_to_jobs,
    updated_at = now();
  UPDATE public.member_notifications n SET email_status = 'skipped'
  WHERE n.profile_id = v_me AND n.email_status = 'pending'
    AND NOT public.notification_email_allowed(v_me, n.kind);
  RETURN jsonb_build_object('success', true, 'prefs', public.notification_prefs_json(v_me));
END;
$fn$;

/** One-click unsubscribe from an email link: no login needed, the token is the key. */
CREATE OR REPLACE FUNCTION public.notification_unsubscribe(p_unsubscribe TEXT, p_what TEXT DEFAULT 'all')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_token UUID;
  v_me UUID;
BEGIN
  BEGIN
    v_token := p_unsubscribe::uuid;
  EXCEPTION WHEN others THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END;
  SELECT s.profile_id INTO v_me FROM public.member_notification_prefs s WHERE s.unsubscribe_token = v_token;
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;
  UPDATE public.member_notification_prefs SET
    email_enabled = CASE WHEN p_what = 'all' THEN false ELSE email_enabled END,
    email_openings = CASE WHEN p_what = 'openings' THEN false ELSE email_openings END,
    email_profile = CASE WHEN p_what = 'profile' THEN false ELSE email_profile END,
    updated_at = now()
  WHERE profile_id = v_me;
  UPDATE public.member_notifications n SET email_status = 'skipped'
  WHERE n.profile_id = v_me AND n.email_status = 'pending'
    AND NOT public.notification_email_allowed(v_me, n.kind);
  RETURN jsonb_build_object('success', true, 'what', CASE WHEN p_what IN ('openings', 'profile') THEN p_what ELSE 'all' END);
END;
$fn$;

-- ============================================================ email queue (service role only)

/**
 * Claim up to p_limit queued emails. Rows stuck in 'sending' for 15 minutes are
 * retried, up to 3 attempts. Emails older than 3 days are dropped. Settings are
 * checked again here, so an opt-out after queueing still wins.
 */
CREATE OR REPLACE FUNCTION public.notification_email_claim(p_limit INTEGER DEFAULT 20)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_rows JSONB;
BEGIN
  UPDATE public.member_notifications SET email_status = 'skipped', email_error = 'expired'
  WHERE email_status IN ('pending', 'sending') AND created_at < now() - interval '3 days';

  UPDATE public.member_notifications n SET email_status = 'skipped'
  WHERE n.email_status = 'pending' AND NOT public.notification_email_allowed(n.profile_id, n.kind);

  -- Every member who gets an email needs an unsubscribe token.
  INSERT INTO public.member_notification_prefs (profile_id)
  SELECT DISTINCT n.profile_id FROM public.member_notifications n WHERE n.email_status = 'pending'
  ON CONFLICT (profile_id) DO NOTHING;

  WITH picked AS (
    SELECT n.id
    FROM public.member_notifications n
    WHERE (n.email_status = 'pending'
           OR (n.email_status = 'sending' AND n.email_claimed_at < now() - interval '15 minutes'))
      AND n.email_attempts < 3
    ORDER BY n.created_at
    LIMIT least(greatest(coalesce(p_limit, 20), 1), 50)
    FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE public.member_notifications n
    SET email_status = 'sending', email_claimed_at = now(), email_attempts = n.email_attempts + 1
    FROM picked WHERE n.id = picked.id
    RETURNING n.*
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'title', c.title, 'body', c.body,
    'link_tab', c.link_tab, 'link_param', c.link_param,
    'to', btrim(p.contact_email),
    'name', coalesce(nullif(btrim(p.preferred_name), ''), p.full_name),
    'unsubscribe', s.unsubscribe_token
  )), '[]'::jsonb) INTO v_rows
  FROM claimed c
  JOIN public.alumni_profiles p ON p.id = c.profile_id
  JOIN public.member_notification_prefs s ON s.profile_id = c.profile_id;
  RETURN v_rows;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.notification_email_done(p_id UUID, p_ok BOOLEAN, p_error TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  UPDATE public.member_notifications SET
    email_status = CASE WHEN p_ok THEN 'sent' WHEN email_attempts >= 3 THEN 'failed' ELSE 'pending' END,
    emailed_at = CASE WHEN p_ok THEN now() ELSE emailed_at END,
    email_error = CASE WHEN p_ok THEN NULL ELSE left(p_error, 500) END
  WHERE id = p_id;
$fn$;

-- ============================================================ fix: profile links use public_uid
-- Profile pages are /profile/<public_uid>, so suggestions and flags on a profile
-- are stored with the public_uid. corrections_linked_profile() only compared
-- public_slug, so nobody counted as linked to a profile and flags were refused.

CREATE OR REPLACE FUNCTION public.corrections_linked_profile(p_profile_id UUID, p_slug TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH t AS (
    SELECT id FROM public.alumni_profiles
    WHERE lower(public_uid) = lower(p_slug) OR public_slug = p_slug
    LIMIT 1
  ),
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
REVOKE ALL ON FUNCTION public.corrections_linked_profile(UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- ============================================================ grants

DO $grants$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'notification_email_allowed(UUID, TEXT)',
    'notify_member(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, UUID)',
    'member_is_final_year(UUID)',
    'member_has_current_job(UUID)',
    'opening_matches_member(TEXT, UUID)',
    'notifications_on_correction()',
    'notifications_on_opening()',
    'notifications_on_source_gone()',
    'notification_prefs_json(UUID)',
    'notification_email_claim(INTEGER)',
    'notification_email_done(UUID, BOOLEAN, TEXT)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY[
    'notifications_mine(TEXT)',
    'notifications_mark_read(TEXT)',
    'notification_prefs_save(TEXT, JSONB)',
    'notification_unsubscribe(TEXT, TEXT)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO anon, authenticated', f);
  END LOOP;
  GRANT EXECUTE ON FUNCTION public.notification_email_claim(INTEGER) TO service_role;
  GRANT EXECUTE ON FUNCTION public.notification_email_done(UUID, BOOLEAN, TEXT) TO service_role;
END;
$grants$;

-- Recent open suggestions and flags (last 60 days) go into the new bell, without email.
INSERT INTO public.member_notifications (profile_id, kind, title, body, link_tab, link_param, source_id, created_at)
SELECT p.id,
  CASE WHEN c.kind = 'flag' THEN 'profile_flag' ELSE 'profile_suggestion' END,
  CASE WHEN c.kind = 'flag' THEN 'A linked alumnus flagged a detail on your profile' ELSE 'New suggestion for your profile' END,
  left(c.message, 600), 'alumni', coalesce(p.public_uid, p.public_slug), c.id, c.created_at
FROM public.content_corrections c
JOIN public.alumni_profiles p
  ON (lower(p.public_uid) = lower(c.target_key) OR p.public_slug = c.target_key) AND p.id <> c.from_profile_id
WHERE c.target_type = 'profile' AND c.status = 'open' AND c.created_at > now() - interval '60 days'
ON CONFLICT (profile_id, kind, source_id) DO NOTHING;
