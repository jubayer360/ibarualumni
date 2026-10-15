-- Migration 027: Keep the student ID roster consistent with alumni profiles,
-- and remove database objects the app no longer uses.
--
-- Background
-- * Approving a submission used to run twice: once in the database and once in
--   an in-browser copy that invented a second profile (id "prof-sub-...") and
--   cached it in localStorage. That produced duplicate names in the directory.
--   The browser copy is removed in the app. The database itself only ever had one
--   profile per student ID (alumni_profiles_student_id_registry_id_key).
-- * The roster row and the profile point at each other. If a profile was ever
--   removed outside admin_delete_profile_signup / reset_student_id_claim, the
--   fk_claimed_profile ON DELETE SET NULL action left the roster row "claimed"
--   with no profile. This migration resets the roster row whenever a profile is
--   deleted, and adds a constraint so the two states cannot drift again.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Roster <-> profile consistency
-- ---------------------------------------------------------------------------

-- Repair any drift before adding the constraint.
UPDATE public.student_id_registry r
SET claim_status = 'available',
    claimed_profile_id = NULL,
    claimed_auth_user_id = NULL,
    claimed_at = NULL,
    updated_at = now()
WHERE r.claim_status = 'claimed'
  AND (
    r.claimed_profile_id IS NULL
    OR NOT EXISTS (SELECT 1 FROM public.alumni_profiles p WHERE p.id = r.claimed_profile_id)
  );

UPDATE public.student_id_registry r
SET claim_status = 'claimed',
    updated_at = now()
WHERE r.claimed_profile_id IS NOT NULL
  AND r.claim_status = 'available';

CREATE OR REPLACE FUNCTION public.release_roster_claim_on_profile_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  UPDATE public.student_id_registry
  SET claim_status = 'available',
      claimed_profile_id = NULL,
      claimed_auth_user_id = NULL,
      claimed_at = NULL,
      normalized_phone = NULL,
      updated_at = now()
  WHERE claimed_profile_id = OLD.id;
  RETURN OLD;
END;
$fn$;

REVOKE ALL ON FUNCTION public.release_roster_claim_on_profile_delete() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS release_roster_claim_on_profile_delete ON public.alumni_profiles;
CREATE TRIGGER release_roster_claim_on_profile_delete
  BEFORE DELETE ON public.alumni_profiles
  FOR EACH ROW EXECUTE FUNCTION public.release_roster_claim_on_profile_delete();

ALTER TABLE public.student_id_registry
  DROP CONSTRAINT IF EXISTS student_id_registry_claim_matches_profile;
ALTER TABLE public.student_id_registry
  ADD CONSTRAINT student_id_registry_claim_matches_profile
  CHECK ((claim_status = 'claimed') = (claimed_profile_id IS NOT NULL));

-- ---------------------------------------------------------------------------
-- 2. Functions the app no longer calls
--    (legacy approval path, retired import path, and unused admin tools).
--    RESTRICT is the default, so this aborts if anything still depends on them.
-- ---------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.save_and_approve_submission(uuid, jsonb);
DROP FUNCTION IF EXISTS public.delete_pending_submission(uuid, text, integer);
DROP FUNCTION IF EXISTS public.review_submission_decision(uuid, text, text, integer);
DROP FUNCTION IF EXISTS public.apply_submission_snapshot(uuid, jsonb, uuid, uuid);
DROP FUNCTION IF EXISTS public.safe_date(text);
DROP FUNCTION IF EXISTS public.safe_int(text);
DROP FUNCTION IF EXISTS public.manage_canonical_catalog(text, text, jsonb);
DROP FUNCTION IF EXISTS public.cancel_student_id_import(uuid);
DROP FUNCTION IF EXISTS public.import_student_ids(text, jsonb);
DROP FUNCTION IF EXISTS public.assign_user_role(uuid, text, text);
DROP FUNCTION IF EXISTS public.upsert_job_role(text, text, uuid, boolean);
DROP FUNCTION IF EXISTS public.resolve_reference_suggestion(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.relink_profile_account(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.upsert_custom_field(jsonb);
DROP FUNCTION IF EXISTS public.admin_read_profile(uuid);
DROP FUNCTION IF EXISTS public.read_own_profile();

-- The 3-argument overload shadows the 4-argument version (p_official_name has a
-- default), which makes 3-argument calls ambiguous.
DROP FUNCTION IF EXISTS public.update_registry_student(uuid, text, uuid);

-- ---------------------------------------------------------------------------
-- 3. Views the app never reads
-- ---------------------------------------------------------------------------

DROP VIEW IF EXISTS public.directory_shared_contacts;
DROP VIEW IF EXISTS public.directory_profiles;

-- ---------------------------------------------------------------------------
-- 4. Empty tables for features that were never built
--    (skills, certifications, custom fields, institution catalog, job functions,
--    role change log, site settings). Abort if any of them holds data.
-- ---------------------------------------------------------------------------

DO $guard$
DECLARE
  v_table TEXT;
  v_rows BIGINT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'alumni_skills', 'skills', 'alumni_certifications', 'certifications',
    'profile_field_values', 'custom_field_options', 'custom_field_definitions',
    'institutions', 'job_functions', 'role_change_logs'
  ] LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_table) INTO v_rows;
      IF v_rows > 0 THEN
        RAISE EXCEPTION 'Refusing to drop public.% because it has % rows', v_table, v_rows;
      END IF;
    END IF;
  END LOOP;
END;
$guard$;

ALTER TABLE IF EXISTS public.reference_data_suggestions
  DROP CONSTRAINT IF EXISTS reference_data_suggestions_resolved_skill_id_fkey,
  DROP CONSTRAINT IF EXISTS reference_data_suggestions_resolved_certification_id_fkey,
  DROP CONSTRAINT IF EXISTS reference_data_suggestions_resolved_institution_id_fkey;
ALTER TABLE IF EXISTS public.education_history
  DROP CONSTRAINT IF EXISTS education_history_institution_id_fkey;
ALTER TABLE IF EXISTS public.employment_records
  DROP CONSTRAINT IF EXISTS employment_records_job_function_id_fkey;

DROP TABLE IF EXISTS public.alumni_skills;
DROP TABLE IF EXISTS public.skills;
DROP TABLE IF EXISTS public.alumni_certifications;
DROP TABLE IF EXISTS public.certifications;
DROP TABLE IF EXISTS public.profile_field_values;
DROP TABLE IF EXISTS public.custom_field_options;
DROP TABLE IF EXISTS public.custom_field_definitions;
DROP TABLE IF EXISTS public.institutions;
DROP TABLE IF EXISTS public.job_functions;
DROP TABLE IF EXISTS public.role_change_logs;
DROP TABLE IF EXISTS public.site_settings;

-- ---------------------------------------------------------------------------
-- 5. Abandoned student ID import previews
-- ---------------------------------------------------------------------------

DELETE FROM public.student_id_imports i
WHERE i.status = 'preview'
  AND coalesce(i.expires_at, i.created_at + interval '1 day') < now()
  AND NOT EXISTS (SELECT 1 FROM public.student_id_registry r WHERE r.import_id = i.id);

COMMIT;

NOTIFY pgrst, 'reload schema';
