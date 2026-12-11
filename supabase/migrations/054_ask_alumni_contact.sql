-- Ask Alumni: students now reach alumni directly (Facebook, email, WhatsApp)
-- instead of sending in-site requests. Add each alumnus's email, phone and
-- Facebook link to the list, which only verified members can call.
CREATE OR REPLACE FUNCTION public.advice_alumni_list(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_me UUID := public.member_tools_verified(p_token);
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status',
      CASE WHEN public.member_tools_profile(p_token) IS NULL THEN 'invalid_session' ELSE 'not_member' END);
  END IF;
  RETURN jsonb_build_object('success', true, 'alumni', coalesce((
    SELECT jsonb_agg(
      public.member_tools_card(p.id) || jsonb_build_object(
        'contact_email', nullif(trim(p.contact_email), ''),
        'phone', nullif(trim(p.phone_local), ''),
        'facebook_url', (
          SELECT nullif(trim(s.url), '')
          FROM public.profile_social_links s
          WHERE s.profile_id = p.id AND s.platform ILIKE '%facebook%' AND nullif(trim(s.url), '') IS NOT NULL
          ORDER BY s.sort_order
          LIMIT 1
        )
      ) ORDER BY p.full_name)
    FROM public.alumni_profiles p
    WHERE p.id <> v_me
      AND p.profile_state = 'active'
      AND p.publication_status = 'published'
      AND p.verification_status = 'admin_verified'
      AND public.member_is_alumnus(p.id)
  ), '[]'::jsonb));
END;
$fn$;
