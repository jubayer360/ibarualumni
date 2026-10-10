-- Remove an unclaimed student from a batch roster.
-- Claim history rows are removed with the registry row so the restrict
-- foreign key does not block the delete. A claimed student stays until
-- the claim is reset. Safe to re-run.

CREATE OR REPLACE FUNCTION public.delete_registry_student(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_row public.student_id_registry%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can delete a student';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Student was not found';
  END IF;

  SELECT * INTO v_row FROM public.student_id_registry WHERE id = p_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', true, 'deleted', false);
  END IF;
  IF v_row.claim_status = 'claimed' OR v_row.claimed_profile_id IS NOT NULL THEN
    RAISE EXCEPTION 'Reset this student claim before deleting the student';
  END IF;

  DELETE FROM public.student_id_claim_events WHERE student_id_registry_id = p_id;
  DELETE FROM public.student_id_registry WHERE id = p_id;

  PERFORM public.write_audit_log(
    'STUDENT_DELETED', 'student_id_registry', p_id, NULL, NULL,
    NULL, jsonb_build_object('student_id', v_row.student_id, 'batch_id', v_row.batch_id)
  );

  RETURN jsonb_build_object('success', true, 'deleted', true, 'id', p_id, 'student_id', v_row.student_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.delete_registry_student(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_registry_student(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
