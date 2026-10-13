-- Migration 016: Social links sync and security definer RPC for student/alumni onboarding
-- Enables LinkedIn and Facebook profile link persistence during onboarding and profile edit.

CREATE OR REPLACE FUNCTION public.replace_submitted_social_links(
  p_profile_id UUID,
  p_linkedin TEXT,
  p_facebook TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  DELETE FROM public.profile_social_links
  WHERE profile_id = p_profile_id AND platform IN ('linkedin', 'facebook');

  IF nullif(btrim(coalesce(p_linkedin, '')), '') IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'linkedin', btrim(p_linkedin), 'LinkedIn', 0);
  END IF;

  IF nullif(btrim(coalesce(p_facebook, '')), '') IS NOT NULL THEN
    INSERT INTO public.profile_social_links (profile_id, platform, url, label, sort_order)
    VALUES (p_profile_id, 'facebook', btrim(p_facebook), 'Facebook', 1);
  END IF;
END;
$fn$;

REVOKE ALL ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.replace_submitted_social_links(UUID, TEXT, TEXT) TO anon, authenticated;
