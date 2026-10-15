-- ==============================================================================
-- Migration 029: Batch codes and public student IDs for profile URLs
-- 1. batches.code: the URL code for a batch (/batches/<code>). Filled in
--    automatically from the program and batch number (BBA 6 -> BB6,
--    MBA 1 -> MBA1) when left empty, so new programs need no code change.
--    An admin can set a different code; it must stay unique.
-- 2. alumni_profiles.student_id: copy of the linked roster student ID, kept in
--    sync by triggers. Published profiles are shown at /directories/<student_id>.
--    RLS on alumni_profiles already limits anon to published, active profiles,
--    so the roster table itself stays admin-only.
-- ==============================================================================

-- 1. Batch codes ---------------------------------------------------------------

ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS code TEXT;

CREATE OR REPLACE FUNCTION public.default_batch_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_label TEXT;
BEGIN
  NEW.code := upper(regexp_replace(coalesce(NEW.code, ''), '\s+', '', 'g'));
  IF NEW.code <> '' THEN
    RETURN NEW;
  END IF;

  SELECT upper(coalesce(
           nullif(btrim(substring(p.name FROM '\(([^)]+)\)\s*$')), ''),
           p.slug
         ))
    INTO v_label
    FROM public.academic_programs p
   WHERE p.id = NEW.program_id;

  v_label := regexp_replace(coalesce(v_label, ''), '[^A-Z0-9]', '', 'g');
  -- BBA keeps the original BB<n> form used by existing links.
  IF v_label = '' OR v_label = 'BBA' THEN
    v_label := 'BB';
  END IF;

  NEW.code := v_label || NEW.batch_number::TEXT;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_default_batch_code ON public.batches;
CREATE TRIGGER trg_default_batch_code
  BEFORE INSERT OR UPDATE OF code, program_id, batch_number ON public.batches
  FOR EACH ROW EXECUTE FUNCTION public.default_batch_code();

-- Backfill existing batches (the trigger fills the code).
UPDATE public.batches SET code = NULL WHERE code IS NULL OR btrim(code) = '';

ALTER TABLE public.batches ALTER COLUMN code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS batches_code_key ON public.batches (upper(code));

GRANT SELECT (code) ON public.batches TO anon, authenticated;

-- 2. Public student ID on profiles ----------------------------------------------

ALTER TABLE public.alumni_profiles ADD COLUMN IF NOT EXISTS student_id TEXT;

CREATE OR REPLACE FUNCTION public.sync_profile_student_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.student_id_registry_id IS NULL THEN
    NEW.student_id := NULL;
  ELSE
    SELECT r.student_id INTO NEW.student_id
      FROM public.student_id_registry r
     WHERE r.id = NEW.student_id_registry_id;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_sync_profile_student_id ON public.alumni_profiles;
CREATE TRIGGER trg_sync_profile_student_id
  BEFORE INSERT OR UPDATE OF student_id_registry_id, student_id ON public.alumni_profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_student_id();

-- Keep the copy current when an admin edits a roster student ID.
CREATE OR REPLACE FUNCTION public.propagate_registry_student_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  UPDATE public.alumni_profiles
     SET student_id = NEW.student_id
   WHERE student_id_registry_id = NEW.id
     AND student_id IS DISTINCT FROM NEW.student_id;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_propagate_registry_student_id ON public.student_id_registry;
CREATE TRIGGER trg_propagate_registry_student_id
  AFTER UPDATE OF student_id ON public.student_id_registry
  FOR EACH ROW EXECUTE FUNCTION public.propagate_registry_student_id();

-- Backfill existing profiles.
UPDATE public.alumni_profiles p
   SET student_id = r.student_id
  FROM public.student_id_registry r
 WHERE r.id = p.student_id_registry_id
   AND p.student_id IS DISTINCT FROM r.student_id;

CREATE UNIQUE INDEX IF NOT EXISTS alumni_profiles_student_id_key
  ON public.alumni_profiles (student_id) WHERE student_id IS NOT NULL;

GRANT SELECT (student_id) ON public.alumni_profiles TO anon, authenticated;

-- Trigger functions are not API endpoints.
REVOKE EXECUTE ON FUNCTION public.default_batch_code() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_profile_student_id() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.propagate_registry_student_id() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
