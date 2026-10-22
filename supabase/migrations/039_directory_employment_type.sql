-- ==============================================================================
-- Migration 039: Employment type on directory profiles
-- directory_profile_rows() now returns each role's employment type slug
-- ('full-time', 'part-time', 'contract', 'internship', 'founder') so the
-- profile page shows the type chosen in the form instead of a fixed
-- "Full-time". Same function as migration 035 plus that one field.
-- Safe to re-run.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.directory_profile_rows(p_include_contact BOOLEAN)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'public_slug', p.public_slug,
    'public_uid', p.public_uid,
    'contact_email', CASE WHEN p_include_contact THEN p.contact_email END,
    'phone_local', CASE WHEN p_include_contact THEN p.phone_local END,
    'full_name', p.full_name,
    'preferred_name', p.preferred_name,
    'program_id', p.program_id,
    'batch_id', p.batch_id,
    'profile_photo_path', p.profile_photo_path,
    'bio', p.bio,
    'headline', p.headline,
    'division', p.division,
    'district', p.district,
    'upazila', p.upazila,
    'union_name', p.union_name,
    'academic_status', p.academic_status,
    'career_status', p.career_status,
    'profile_state', p.profile_state,
    'publication_status', p.publication_status,
    'verification_status', p.verification_status,
    'source_type', p.source_type,
    'published_at', p.published_at,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'batch', (
      SELECT jsonb_build_object(
        'id', b.id, 'code', b.code, 'batch_number', b.batch_number,
        'display_name', b.display_name, 'admission_year', b.admission_year,
        'graduation_year', b.graduation_year, 'is_active', b.is_active,
        'program', (SELECT jsonb_build_object('name', ap.name, 'slug', ap.slug)
                    FROM public.academic_programs ap WHERE ap.id = b.program_id)
      )
      FROM public.batches b WHERE b.id = p.batch_id
    ),
    'employment', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'profile_id', r.profile_id, 'company_id', r.company_id, 'job_role_id', r.job_role_id,
        'custom_company_name', r.custom_company_name, 'custom_job_title', r.custom_job_title,
        'location_text', r.location_text, 'start_date', r.start_date, 'end_date', r.end_date,
        'is_current', r.is_current, 'description', r.description,
        'employment_type', (SELECT t.slug FROM public.employment_types t WHERE t.id = r.employment_type_id),
        'company', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug,
                                              'website_url', c.website_url, 'logo_path', c.logo_path)
                    FROM public.companies c WHERE c.id = r.company_id),
        'job_role', (SELECT jsonb_build_object('id', jr.id, 'name', jr.name, 'slug', jr.slug)
                     FROM public.job_roles jr WHERE jr.id = r.job_role_id AND jr.is_active)
      ) ORDER BY r.sort_order, r.created_at), '[]'::jsonb)
      FROM public.employment_records r WHERE r.profile_id = p.id
    ),
    'education', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'profile_id', e.profile_id, 'custom_institution_name', e.custom_institution_name,
        'degree', e.degree, 'field_of_study', e.field_of_study,
        'start_year', e.start_year, 'end_year', e.end_year, 'description', e.description
      ) ORDER BY e.sort_order, e.created_at), '[]'::jsonb)
      FROM public.education_history e WHERE e.profile_id = p.id
    ),
    'socials', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'profile_id', s.profile_id, 'platform', s.platform, 'url', s.url, 'label', s.label
      ) ORDER BY s.sort_order), '[]'::jsonb)
      FROM public.profile_social_links s WHERE s.profile_id = p.id
    ),
    'activities', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'profile_id', a.profile_id, 'custom_activity_name', a.custom_activity_name,
        'role_title', a.role_title, 'start_date', a.start_date, 'end_date', a.end_date,
        'is_current', a.is_current, 'description', a.description
      ) ORDER BY a.created_at), '[]'::jsonb)
      FROM public.alumni_activities a WHERE a.profile_id = p.id
    ),
    'achievements', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', ac.id, 'kind', ac.kind, 'title', ac.title, 'event_name', ac.event_name,
        'position', ac.position, 'organizer', ac.organizer, 'company_name', ac.company_name,
        'year', ac.year, 'description', ac.description
      ) ORDER BY ac.created_at), '[]'::jsonb)
      FROM public.achievements ac WHERE ac.profile_id = p.id
    )
  ) ORDER BY p.created_at DESC), '[]'::jsonb)
  FROM public.alumni_profiles p
  WHERE p.publication_status = 'published'
    AND p.profile_state = 'active';
$fn$;

REVOKE ALL ON FUNCTION public.directory_profile_rows(BOOLEAN) FROM PUBLIC, anon, authenticated;
