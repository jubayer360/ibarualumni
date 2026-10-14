-- Super Admin can correct an unclaimed roster student ID or move it to another batch.

CREATE OR REPLACE FUNCTION public.update_registry_student(
  p_id UUID,
  p_student_id TEXT,
  p_batch_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.student_id_registry%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_student_id TEXT := btrim(coalesce(p_student_id, ''));
BEGIN
  IF NOT public.is_super_admin() THEN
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

  UPDATE public.student_id_registry
  SET student_id = v_student_id,
      batch_id = v_batch.id,
      program_id = v_batch.program_id,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = p_id;

  PERFORM public.write_audit_log(
    'STUDENT_EDITED', 'student_id_registry', p_id, NULL, NULL,
    jsonb_build_object('student_id', v_row.student_id, 'batch_id', v_row.batch_id),
    jsonb_build_object('student_id', v_student_id, 'batch_id', v_batch.id)
  );

  RETURN jsonb_build_object(
    'success', true,
    'id', p_id,
    'student_id', v_student_id,
    'batch_id', v_batch.id
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.update_registry_student(UUID, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_registry_student(UUID, TEXT, UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
