-- Admins (Super Admin, or an admin with the batches or roster section) can add or
-- change a student ID's sign-up email (seed_email) in the same Edit form as the ID,
-- name and batch. This is how a frozen BBA 07+ ID is unlocked after the student
-- emails their documents. Rules: the email must be valid (normalize_email), it may
-- not already sit on another student ID, an empty box clears it, and a claimed ID
-- still has to be reset first. The change is written to the audit log.
DROP FUNCTION IF EXISTS public.update_registry_student(uuid, text, uuid, text);

CREATE OR REPLACE FUNCTION public.update_registry_student(
  p_id uuid,
  p_student_id text,
  p_batch_id uuid,
  p_official_name text DEFAULT NULL::text,
  p_seed_email text DEFAULT NULL::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_row public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student_id TEXT := btrim(coalesce(p_student_id, ''));
  v_email_raw TEXT := btrim(coalesce(p_seed_email, ''));
  v_email TEXT;
  v_other TEXT;
BEGIN
  IF NOT public.has_admin_access(ARRAY['batches','roster']::TEXT[]) THEN
    RAISE EXCEPTION 'Only a Super Admin can edit a student ID';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Student was not found';
  END IF;
  IF v_student_id !~ '^[0-9]{7,12}$' THEN
    RAISE EXCEPTION 'Student ID must be 7 to 12 digits';
  END IF;
  IF p_batch_id IS NULL THEN
    RAISE EXCEPTION 'Choose a batch';
  END IF;

  IF v_email_raw <> '' THEN
    v_email := public.normalize_email(v_email_raw);
    IF v_email IS NULL THEN
      RAISE EXCEPTION 'Enter a valid email address';
    END IF;
  END IF;

  SELECT * INTO v_row FROM public.student_id_registry WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student was not found';
  END IF;
  IF v_row.claim_status = 'claimed' OR v_row.claimed_profile_id IS NOT NULL THEN
    RAISE EXCEPTION 'Reset this student claim before editing the roster row';
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Batch was not found';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.student_id_registry
    WHERE student_id = v_student_id AND id <> p_id
  ) THEN
    RAISE EXCEPTION 'That student ID is already on the roster';
  END IF;

  IF v_email IS NOT NULL THEN
    SELECT student_id INTO v_other
    FROM public.student_id_registry
    WHERE id <> p_id AND lower(btrim(coalesce(seed_email, ''))) = v_email
    LIMIT 1;
    IF v_other IS NOT NULL THEN
      RAISE EXCEPTION 'That email is already on student ID %', v_other;
    END IF;
  END IF;

  UPDATE public.student_id_registry
  SET student_id = v_student_id,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      official_name = nullif(btrim(coalesce(p_official_name, '')), ''),
      seed_email = v_email,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_id;

  PERFORM public.write_audit_log(
    'STUDENT_EDITED', 'student_id_registry', p_id, NULL, NULL,
    jsonb_build_object('student_id', v_row.student_id, 'batch_id', v_row.batch_id,
                       'official_name', v_row.official_name, 'seed_email', v_row.seed_email),
    jsonb_build_object('student_id', v_student_id, 'batch_id', v_batch.id,
                       'official_name', p_official_name, 'seed_email', v_email)
  );

  RETURN jsonb_build_object(
    'success', true,
    'id', p_id,
    'student_id', v_student_id,
    'batch_id', v_batch.id,
    'official_name', p_official_name,
    'seed_email', v_email
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.update_registry_student(uuid, text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_registry_student(uuid, text, uuid, text, text) TO authenticated;
