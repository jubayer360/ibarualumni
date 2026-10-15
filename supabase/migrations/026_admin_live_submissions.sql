-- Migration 026: Admin Live Submissions & Realtime Publication
-- 1. admin_list_submissions RPC to fetch live submissions with full details for the admin review queue
-- 2. admin_delete_submission RPC to delete or withdraw submissions cleanly
-- 3. Add submissions table to supabase_realtime publication for instant live updates

CREATE OR REPLACE FUNCTION public.admin_list_submissions()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can read submissions';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id,
      'profile_id', s.profile_id,
      'submission_type', s.submission_type,
      'status', s.status,
      'source_type', s.source_type,
      'submitter_name', coalesce(p.full_name, s.summary, v.payload->>'submitter_name', 'Unnamed'),
      'submitter_email', coalesce(p.contact_email, v.payload->>'submitter_email', ''),
      'submitter_phone', coalesce(p.phone_local, s.normalized_phone, v.payload->>'submitter_phone', ''),
      'normalized_phone', coalesce(s.normalized_phone, p.phone_local, v.payload->>'normalized_phone', ''),
      'student_id', coalesce(reg.student_id, v.payload->>'student_id', ''),
      'batch_id', coalesce(p.batch_id, (v.payload->>'batch_id')::uuid, null),
      'batch_name', coalesce(b.display_name, v.payload->>'batch_name', ''),
      'batch_code', coalesce('BB' || lpad(b.batch_number::text, 2, '0'), v.payload->>'batch_code', b.display_name, ''),
      'reviewer_notes', s.review_note,
      'submitted_at', coalesce(s.submitted_at, s.created_at),
      'created_at', s.created_at,
      'current_version', s.current_version,
      'submission_data', jsonb_build_object(
        'headline', coalesce(p.headline, v.payload#>>'{submission_data,headline}'),
        'bio', coalesce(p.bio, v.payload#>>'{submission_data,bio}'),
        'current_company', coalesce(
          (SELECT r.custom_company_name FROM public.employment_records r WHERE r.profile_id = p.id AND r.is_current LIMIT 1),
          (SELECT r.custom_company_name FROM public.employment_records r WHERE r.profile_id = p.id ORDER BY r.sort_order LIMIT 1),
          v.payload#>>'{submission_data,current_company}',
          ''
        ),
        'current_company_id', coalesce(s.current_company_id, (v.payload#>>'{submission_data,current_company_id}')::uuid, null),
        'current_role', coalesce(
          (SELECT r.custom_job_title FROM public.employment_records r WHERE r.profile_id = p.id AND r.is_current LIMIT 1),
          (SELECT r.custom_job_title FROM public.employment_records r WHERE r.profile_id = p.id ORDER BY r.sort_order LIMIT 1),
          v.payload#>>'{submission_data,current_role}',
          ''
        ),
        'city', coalesce(p.district, v.payload#>>'{submission_data,city}', 'Dhaka'),
        'district', coalesce(p.district, v.payload#>>'{submission_data,district}'),
        'division', coalesce(p.division, v.payload#>>'{submission_data,division}'),
        'upazila', coalesce(p.upazila, v.payload#>>'{submission_data,upazila}'),
        'employment', coalesce(
          (
            SELECT jsonb_agg(jsonb_build_object(
              'organization_name', r.custom_company_name,
              'job_title', r.custom_job_title,
              'employment_type', replace(coalesce(t.slug, 'full-time'), '-', '_'),
              'start_year', to_char(r.start_date, 'YYYY'),
              'end_year', to_char(r.end_date, 'YYYY'),
              'is_current', r.is_current
            ) ORDER BY r.sort_order)
            FROM public.employment_records r
            LEFT JOIN public.employment_types t ON t.id = r.employment_type_id
            WHERE r.profile_id = p.id
          ),
          v.payload#>'{submission_data,employment}',
          '[]'::jsonb
        )
      )
    ) ORDER BY coalesce(s.submitted_at, s.created_at) DESC)
    FROM public.submissions s
    LEFT JOIN public.alumni_profiles p ON p.id = s.profile_id
    LEFT JOIN public.batches b ON b.id = p.batch_id
    LEFT JOIN public.student_id_registry reg ON reg.id = p.student_id_registry_id
    LEFT JOIN LATERAL (
      SELECT payload FROM public.submission_versions sv
      WHERE sv.submission_id = s.id
      ORDER BY sv.version_number DESC
      LIMIT 1
    ) v ON true
  ), '[]'::jsonb);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_delete_submission(
  p_submission_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub public.submissions%ROWTYPE;
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can delete a submission';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;

  -- Delete approval events and versions
  DELETE FROM public.approval_events WHERE submission_id = p_submission_id;
  DELETE FROM public.submission_versions WHERE submission_id = p_submission_id;
  DELETE FROM public.submissions WHERE id = p_submission_id;

  PERFORM public.write_audit_log(
    'SUBMISSION_DELETED', 'submissions', p_submission_id, v_sub.profile_id, p_submission_id,
    jsonb_build_object('status', v_sub.status),
    jsonb_build_object('status', 'deleted', 'reason', coalesce(p_reason, 'Deleted by admin'))
  );

  RETURN jsonb_build_object('success', true);
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_list_submissions() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_submission(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_submissions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_submission(UUID, TEXT) TO authenticated;

-- Add submissions table to Realtime publication
DO $rt$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'submissions'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.submissions;
    END IF;
  END IF;
EXCEPTION WHEN insufficient_privilege OR undefined_object OR undefined_table THEN
  NULL;
END;
$rt$;

ALTER TABLE public.submissions REPLICA IDENTITY FULL;

NOTIFY pgrst, 'reload schema';
