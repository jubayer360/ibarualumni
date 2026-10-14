-- People admin list includes roster student IDs that are not signed up yet.
-- Those rows show the student ID (and batch); name and other profile fields stay blank until sign-in.

CREATE OR REPLACE FUNCTION public.admin_list_profiles()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_admin_or_super() THEN
    RAISE EXCEPTION 'Only an Admin can list profiles';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(row_data ORDER BY sort_at DESC)
    FROM (
      SELECT
        jsonb_build_object(
          'id', p.id,
          'full_name', p.full_name,
          'phone', p.phone_local,
          'batch_id', p.batch_id,
          'batch_name', b.display_name,
          'publication_status', p.publication_status,
          'student_id', r.student_id,
          'updated_at', p.updated_at,
          'signed_up', true
        ) AS row_data,
        p.updated_at AS sort_at
      FROM public.alumni_profiles p
      LEFT JOIN public.batches b ON b.id = p.batch_id
      LEFT JOIN public.student_id_registry r ON r.id = p.student_id_registry_id
      WHERE p.profile_state = 'active'

      UNION ALL

      SELECT
        jsonb_build_object(
          'id', r.id,
          'full_name', coalesce(r.official_name, ''),
          'phone', NULL,
          'batch_id', r.batch_id,
          'batch_name', b.display_name,
          'publication_status', 'not_signed_up',
          'student_id', r.student_id,
          'updated_at', r.updated_at,
          'signed_up', false
        ) AS row_data,
        r.updated_at AS sort_at
      FROM public.student_id_registry r
      LEFT JOIN public.batches b ON b.id = r.batch_id
      WHERE r.enabled
        AND r.claim_status = 'available'
        AND r.claimed_profile_id IS NULL
    ) listed
  ), '[]'::jsonb);
END;
$fn$;

NOTIFY pgrst, 'reload schema';
