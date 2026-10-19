-- ==============================================================================
-- Migration 036: Admins read profile contact details with the rest of the row
-- An admin signed in to the site loads profiles straight from alumni_profiles
-- (RLS: admins, or the authenticated owner of the row). The contact columns
-- were never granted, so profiles showed "No contact details listed" to admins.
-- Anon still has no SELECT on the table; visitors get no phone or email.
-- Safe to re-run.
-- ==============================================================================

GRANT SELECT (contact_email, phone_local) ON public.alumni_profiles TO authenticated;

NOTIFY pgrst, 'reload schema';
