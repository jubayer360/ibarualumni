-- Directory projection and role grants. Drops only this app's known policies.

DROP VIEW IF EXISTS public.directory_shared_contacts;
DROP VIEW IF EXISTS public.directory_profiles;

CREATE VIEW public.directory_profiles
WITH (security_invoker = true) AS
SELECT
  id, public_slug, full_name, preferred_name, program_id, batch_id,
  profile_photo_path, bio, division, district, upazila, union_name,
  academic_status, career_status, profile_state, publication_status,
  verification_status, source_type, published_at, created_at, updated_at,
  share_contact_email, share_phone
FROM public.alumni_profiles
WHERE publication_status = 'published'
  AND profile_state = 'active';

CREATE VIEW public.directory_shared_contacts
WITH (security_invoker = false) AS
SELECT
  id,
  CASE WHEN share_contact_email THEN contact_email END AS contact_email,
  CASE WHEN share_phone THEN phone_local END AS phone_local
FROM public.alumni_profiles
WHERE publication_status = 'published'
  AND profile_state = 'active'
  AND (share_contact_email OR share_phone);

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT (
  id, public_slug, full_name, preferred_name, program_id, batch_id,
  profile_photo_path, bio, division, district, upazila, union_name,
  academic_status, career_status, profile_state, publication_status,
  verification_status, source_type, published_at, created_at, updated_at,
  share_contact_email, share_phone
) ON public.alumni_profiles TO authenticated;

GRANT SELECT ON
  public.employment_records,
  public.education_history,
  public.profile_social_links,
  public.alumni_activities,
  public.alumni_skills,
  public.alumni_certifications,
  public.achievements,
  public.custom_field_definitions,
  public.custom_field_options,
  public.profile_field_values,
  public.academic_programs,
  public.batches,
  public.industries,
  public.companies,
  public.job_roles,
  public.job_functions,
  public.employment_types,
  public.activity_types,
  public.organizations,
  public.activities,
  public.institutions,
  public.skills,
  public.certifications,
  public.user_roles,
  public.submissions,
  public.submission_versions,
  public.approval_events,
  public.student_id_registry,
  public.student_id_imports,
  public.student_id_claim_events,
  public.student_id_claim_attempts,
  public.audit_logs,
  public.reference_data_suggestions,
  public.profile_accounts,
  public.profile_account_events,
  public.role_change_logs,
  public.site_settings,
  public.directory_profiles,
  public.directory_shared_contacts
TO authenticated;

DO $policies$
DECLARE
  pol TEXT;
  catalog TEXT;
BEGIN
  FOREACH pol IN ARRAY ARRAY[
    'Published profiles are readable',
    'Published employment is readable',
    'Published education is readable',
    'Published social links are readable',
    'Published activities are readable',
    'Published skills are readable',
    'Published certifications are readable',
    'Published achievements are readable',
    'Public custom fields are readable',
    'Public custom field options are readable',
    'Public custom values are readable',
    'Active reference data is readable',
    'Active batches are readable',
    'Active programs are readable',
    'Active industries are readable',
    'Active job roles are readable',
    'Users read their own role',
    'Authors and admins read submissions',
    'Authors and admins read submission versions',
    'Admins read approval events',
    'Admins read the student registry',
    'Super admins read student imports',
    'Admins read claim history',
    'Super admins read claim attempts',
    'Super admins read audit logs',
    'Super admins read profile link history',
    'Super admins read role changes',
    'Super admins read settings',
    'Users read their profile link',
    'Authors and admins read suggestions'
  ]
  LOOP
    -- Policy names are dropped per table below. This list documents the set.
    NULL;
  END LOOP;

  FOREACH catalog IN ARRAY ARRAY[
    'job_functions', 'employment_types', 'activity_types', 'organizations',
    'activities', 'institutions', 'skills', 'certifications'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Catalog %1$s is readable" ON public.%1$I', catalog);
    EXECUTE format(
      'CREATE POLICY "Catalog %1$s is readable" ON public.%1$I FOR SELECT TO authenticated USING (true)',
      catalog
    );
  END LOOP;
END;
$policies$;

DROP POLICY IF EXISTS "Published profiles are readable" ON public.alumni_profiles;
DROP POLICY IF EXISTS "Published employment is readable" ON public.employment_records;
DROP POLICY IF EXISTS "Published education is readable" ON public.education_history;
DROP POLICY IF EXISTS "Published social links are readable" ON public.profile_social_links;
DROP POLICY IF EXISTS "Published activities are readable" ON public.alumni_activities;
DROP POLICY IF EXISTS "Published skills are readable" ON public.alumni_skills;
DROP POLICY IF EXISTS "Published certifications are readable" ON public.alumni_certifications;
DROP POLICY IF EXISTS "Published achievements are readable" ON public.achievements;
DROP POLICY IF EXISTS "Public custom fields are readable" ON public.custom_field_definitions;
DROP POLICY IF EXISTS "Public custom field options are readable" ON public.custom_field_options;
DROP POLICY IF EXISTS "Public custom values are readable" ON public.profile_field_values;
DROP POLICY IF EXISTS "Active reference data is readable" ON public.companies;
DROP POLICY IF EXISTS "Active batches are readable" ON public.batches;
DROP POLICY IF EXISTS "Active programs are readable" ON public.academic_programs;
DROP POLICY IF EXISTS "Active industries are readable" ON public.industries;
DROP POLICY IF EXISTS "Active job roles are readable" ON public.job_roles;
DROP POLICY IF EXISTS "Users read their own role" ON public.user_roles;
DROP POLICY IF EXISTS "Authors and admins read submissions" ON public.submissions;
DROP POLICY IF EXISTS "Authors and admins read submission versions" ON public.submission_versions;
DROP POLICY IF EXISTS "Admins read approval events" ON public.approval_events;
DROP POLICY IF EXISTS "Admins read the student registry" ON public.student_id_registry;
DROP POLICY IF EXISTS "Super admins read student imports" ON public.student_id_imports;
DROP POLICY IF EXISTS "Admins read claim history" ON public.student_id_claim_events;
DROP POLICY IF EXISTS "Super admins read claim attempts" ON public.student_id_claim_attempts;
DROP POLICY IF EXISTS "Super admins read audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Super admins read profile link history" ON public.profile_account_events;
DROP POLICY IF EXISTS "Super admins read role changes" ON public.role_change_logs;
DROP POLICY IF EXISTS "Super admins read settings" ON public.site_settings;
DROP POLICY IF EXISTS "Users read their profile link" ON public.profile_accounts;
DROP POLICY IF EXISTS "Authors and admins read suggestions" ON public.reference_data_suggestions;

CREATE POLICY "Published profiles are readable"
  ON public.alumni_profiles FOR SELECT TO authenticated
  USING (
    (publication_status = 'published' AND profile_state = 'active')
    OR public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.profile_accounts pa
      WHERE pa.profile_id = alumni_profiles.id
        AND pa.auth_user_id = auth.uid()
        AND pa.status = 'active'
    )
  );

CREATE POLICY "Published employment is readable"
  ON public.employment_records FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = employment_records.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
    OR EXISTS (
      SELECT 1 FROM public.profile_accounts pa
      WHERE pa.profile_id = employment_records.profile_id
        AND pa.auth_user_id = auth.uid() AND pa.status = 'active'
    )
  );

CREATE POLICY "Published education is readable"
  ON public.education_history FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = education_history.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published social links are readable"
  ON public.profile_social_links FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = profile_social_links.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published activities are readable"
  ON public.alumni_activities FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = alumni_activities.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published skills are readable"
  ON public.alumni_skills FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = alumni_skills.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published certifications are readable"
  ON public.alumni_certifications FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = alumni_certifications.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Published achievements are readable"
  ON public.achievements FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.alumni_profiles p
      WHERE p.id = achievements.profile_id
        AND p.publication_status = 'published' AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Public custom fields are readable"
  ON public.custom_field_definitions FOR SELECT TO authenticated
  USING (is_active AND (is_public OR public.is_admin_or_super()));

CREATE POLICY "Public custom field options are readable"
  ON public.custom_field_options FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.custom_field_definitions d
      WHERE d.id = custom_field_options.field_definition_id
        AND d.is_active AND (d.is_public OR public.is_admin_or_super())
    )
  );

CREATE POLICY "Public custom values are readable"
  ON public.profile_field_values FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1
      FROM public.custom_field_definitions d
      JOIN public.alumni_profiles p ON p.id = profile_field_values.profile_id
      WHERE d.id = profile_field_values.field_definition_id
        AND d.is_public AND d.is_active
        AND p.publication_status = 'published'
        AND p.profile_state = 'active'
    )
  );

CREATE POLICY "Active reference data is readable"
  ON public.companies FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active batches are readable"
  ON public.batches FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active programs are readable"
  ON public.academic_programs FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active industries are readable"
  ON public.industries FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Active job roles are readable"
  ON public.job_roles FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin_or_super());

CREATE POLICY "Users read their own role"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "Authors and admins read submissions"
  ON public.submissions FOR SELECT TO authenticated
  USING (submitted_by = auth.uid() OR public.is_admin_or_super());

CREATE POLICY "Authors and admins read submission versions"
  ON public.submission_versions FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1 FROM public.submissions s
      WHERE s.id = submission_versions.submission_id AND s.submitted_by = auth.uid()
    )
  );

CREATE POLICY "Admins read approval events"
  ON public.approval_events FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Admins read the student registry"
  ON public.student_id_registry FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Super admins read student imports"
  ON public.student_id_imports FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Admins read claim history"
  ON public.student_id_claim_events FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

CREATE POLICY "Super admins read claim attempts"
  ON public.student_id_claim_attempts FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Super admins read audit logs"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Super admins read profile link history"
  ON public.profile_account_events FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Super admins read role changes"
  ON public.role_change_logs FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Super admins read settings"
  ON public.site_settings FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Users read their profile link"
  ON public.profile_accounts FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "Authors and admins read suggestions"
  ON public.reference_data_suggestions FOR SELECT TO authenticated
  USING (submitted_by = auth.uid() OR public.is_admin_or_super());

DROP FUNCTION IF EXISTS public.delete_pending_submission(UUID, TEXT);

DO $revoke$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC, anon', fn.proname, fn.args);
  END LOOP;
END;
$revoke$;

GRANT EXECUTE ON FUNCTION public.normalize_phone_number(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.normalize_entity_name(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_or_super() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_alumni_data(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_company_for_submission(UUID, TEXT, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_and_approve_submission(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_pending_submission(UUID, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_submission_decision(UUID, TEXT, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.preview_student_id_import(TEXT, JSONB, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.commit_student_id_import(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_student_id_import(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_student_ids(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_student_id(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_student_id_claim(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_user_role(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_batch(UUID, INTEGER, TEXT, BOOLEAN, TEXT, UUID, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_job_role(TEXT, TEXT, UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.manage_canonical_catalog(TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_reference_suggestion(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.relink_profile_account(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_custom_field(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_read_profile(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.read_own_profile() TO authenticated;

INSERT INTO public.site_settings (setting_key, setting_value, description)
VALUES ('schema_version', '"2026.10.10_003"'::jsonb, 'SQL alignment migration')
ON CONFLICT (setting_key) DO UPDATE
SET setting_value = EXCLUDED.setting_value, description = EXCLUDED.description, updated_at = now();

DO $rt$
DECLARE
  sensitive TEXT;
  catalog TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RETURN;
  END IF;
  FOREACH sensitive IN ARRAY ARRAY[
    'alumni_profiles', 'employment_records', 'education_history',
    'profile_social_links', 'alumni_activities'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = sensitive
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', sensitive);
    END IF;
  END LOOP;
  FOREACH catalog IN ARRAY ARRAY['companies', 'industries', 'batches', 'job_roles']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = catalog
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', catalog);
    END IF;
  END LOOP;
EXCEPTION WHEN insufficient_privilege OR undefined_object OR undefined_table THEN
  NULL;
END;
$rt$;

NOTIFY pgrst, 'reload schema';
