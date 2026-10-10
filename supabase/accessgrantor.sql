-- Retired.
-- This file previously granted anonymous read and write on directory tables.
-- Do not restore those policies.
--
-- The versioned replacement is supabase/migrations/003_sql_alignment.sql.
-- schema.sql is the clean-install snapshot of that migration.
-- governance.sql is retired and is not a second source of truth.
--
-- Running this file only removes the old open policies. It does not grant write access.

DROP POLICY IF EXISTS "Public read alumni_profiles" ON public.alumni_profiles;
DROP POLICY IF EXISTS "Public write alumni_profiles" ON public.alumni_profiles;
DROP POLICY IF EXISTS "Public read companies" ON public.companies;
DROP POLICY IF EXISTS "Public write companies" ON public.companies;
DROP POLICY IF EXISTS "Public read batches" ON public.batches;
DROP POLICY IF EXISTS "Public write batches" ON public.batches;
DROP POLICY IF EXISTS "Public read academic_programs" ON public.academic_programs;
DROP POLICY IF EXISTS "Public read industries" ON public.industries;
DROP POLICY IF EXISTS "Public write industries" ON public.industries;
DROP POLICY IF EXISTS "Public read employment_records" ON public.employment_records;
DROP POLICY IF EXISTS "Public read education_history" ON public.education_history;
DROP POLICY IF EXISTS "Public read profile_social_links" ON public.profile_social_links;
DROP POLICY IF EXISTS "Public read alumni_activities" ON public.alumni_activities;
DROP POLICY IF EXISTS "Approved profiles are viewable" ON public.alumni_profiles;
DROP POLICY IF EXISTS "Alumni profile updates" ON public.alumni_profiles;
DROP POLICY IF EXISTS "Active companies readable" ON public.companies;
DROP POLICY IF EXISTS "Active batches readable" ON public.batches;
DROP POLICY IF EXISTS "Active programs readable" ON public.academic_programs;
DROP POLICY IF EXISTS "Active industries readable" ON public.industries;
DROP POLICY IF EXISTS "Employment records viewable" ON public.employment_records;
DROP POLICY IF EXISTS "Education history viewable" ON public.education_history;
DROP POLICY IF EXISTS "Social links viewable" ON public.profile_social_links;
DROP POLICY IF EXISTS "Alumni activities viewable" ON public.alumni_activities;
DROP POLICY IF EXISTS "Submissions viewable and creatable" ON public.submissions;
