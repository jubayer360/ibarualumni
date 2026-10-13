-- Pending Updates on the admin dashboard reads live submissions.

CREATE OR REPLACE FUNCTION public.admin_pending_updates()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read pending updates';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id,
      'profile_id', s.profile_id,
      'person_name', coalesce(p.full_name, s.summary, 'Unnamed'),
      'batch_name', b.display_name,
      'source_type', s.source_type,
      'submission_type', s.submission_type,
      'headline', p.headline,
      'status', s.status,
      'current_version', s.current_version,
      'submitted_at', s.submitted_at
    ) ORDER BY s.submitted_at DESC NULLS LAST)
    FROM public.submissions s
    LEFT JOIN public.alumni_profiles p ON p.id = s.profile_id
    LEFT JOIN public.batches b ON b.id = p.batch_id
    WHERE s.status = 'pending'
  ), '[]'::jsonb);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_decide_submission(
  p_submission_id UUID,
  p_action TEXT,
  p_note TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
  v_note TEXT := nullif(btrim(coalesce(p_note, '')), '');
  v_status TEXT;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can review a submission';
  END IF;
  IF p_action NOT IN ('approved', 'rejected', 'returned_for_changes') THEN
    RAISE EXCEPTION 'Unsupported review action';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending submission can be reviewed';
  END IF;

  v_status := CASE p_action
    WHEN 'approved' THEN 'approved'
    WHEN 'rejected' THEN 'rejected'
    ELSE 'in_review'
  END;

  UPDATE public.submissions
  SET status = v_status,
      review_note = coalesce(v_note, 'Reviewed by admin'),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_submission_id;

  IF p_action = 'approved' AND v_sub.profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET publication_status = 'published',
        published_by = auth.uid(),
        published_at = now(),
        updated_at = now()
    WHERE id = v_sub.profile_id;
  ELSIF p_action = 'rejected' AND v_sub.profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET publication_status = 'rejected',
        updated_at = now()
    WHERE id = v_sub.profile_id;
  END IF;

  PERFORM public.write_audit_log(
    'SUBMISSION_REVIEWED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', v_status, 'note', coalesce(v_note, 'Reviewed by admin'))
  );

  RETURN jsonb_build_object('success', true, 'status', v_status);
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_pending_updates() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_decide_submission(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_pending_updates() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_decide_submission(UUID, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
