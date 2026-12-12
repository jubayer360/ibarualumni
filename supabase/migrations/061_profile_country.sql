-- Migration 061 (run after 060_public_directory_card_fields_only.sql; works in either order).
-- The country a member lives in, for the footprint world map. Everyone starts in Bangladesh.
ALTER TABLE public.alumni_profiles
  ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT 'Bangladesh';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'alumni_profiles_country_length'
  ) THEN
    ALTER TABLE public.alumni_profiles
      ADD CONSTRAINT alumni_profiles_country_length CHECK (char_length(btrim(country)) BETWEEN 2 AND 60);
  END IF;
END $$;

-- A signed-in member sets the country on their own profile. Empty means Bangladesh.
CREATE OR REPLACE FUNCTION public.set_profile_country(p_token TEXT, p_country TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_me UUID := public.member_tools_profile(p_token);
  v_country TEXT := coalesce(nullif(btrim(coalesce(p_country, '')), ''), 'Bangladesh');
BEGIN
  IF v_me IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'invalid_session');
  END IF;
  IF char_length(v_country) > 60 THEN
    RAISE EXCEPTION 'Country name is too long';
  END IF;
  UPDATE public.alumni_profiles
  SET country = v_country, updated_at = now()
  WHERE id = v_me;
  RETURN jsonb_build_object('success', true, 'country', v_country);
END;
$$;
REVOKE ALL ON FUNCTION public.set_profile_country(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_profile_country(TEXT, TEXT) TO anon, authenticated;

-- An admin with People access sets it from the admin profile editor.
CREATE OR REPLACE FUNCTION public.admin_set_profile_country(p_profile_id UUID, p_country TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_country TEXT := coalesce(nullif(btrim(coalesce(p_country, '')), ''), 'Bangladesh');
BEGIN
  IF NOT public.has_admin_access(ARRAY['people']::TEXT[]) THEN
    RAISE EXCEPTION 'Only an Admin can edit a profile';
  END IF;
  IF char_length(v_country) > 60 THEN
    RAISE EXCEPTION 'Country name is too long';
  END IF;
  UPDATE public.alumni_profiles
  SET country = v_country, updated_at = now()
  WHERE id = p_profile_id;
  RETURN jsonb_build_object('success', true, 'country', v_country);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_profile_country(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_profile_country(UUID, TEXT) TO authenticated;

-- Return the country wherever the home district is returned.
DO $$
DECLARE v_def TEXT;
BEGIN
  v_def := pg_get_functiondef('public.directory_profile_rows(boolean)'::regprocedure);
  IF position($r$'country', p.country$r$ IN v_def) = 0 THEN
    v_def := replace(v_def, $r$'district', p.district,$r$,
      $r$'district', p.district,
    'country', p.country,$r$);
    EXECUTE v_def;
  END IF;

  v_def := pg_get_functiondef('public.profile_payload(uuid)'::regprocedure);
  IF position($r$'country', v_profile.country$r$ IN v_def) = 0 THEN
    v_def := replace(v_def, $r$'district', v_profile.district,$r$,
      $r$'district', v_profile.district,
    'country', v_profile.country,$r$);
    EXECUTE v_def;
  END IF;
END $$;
