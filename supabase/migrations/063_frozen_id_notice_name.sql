-- The frozen-ID notice greets the student by name ("Dear <name>,"), so the
-- no_email_on_file answer now carries the roster name. A successful lookup
-- already returns the same name, so nothing new is exposed.
CREATE OR REPLACE FUNCTION public.lookup_student_roll(p_student_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_batch_name TEXT;
  v_year INTEGER;
  v_email_otp BOOLEAN;
BEGIN
  IF btrim(coalesce(p_student_id, '')) !~ '^[0-9]+$' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  SELECT * INTO v_reg
  FROM public.student_id_registry
  WHERE student_id = btrim(p_student_id);

  IF NOT FOUND OR v_reg.enabled IS NOT TRUE OR v_reg.claim_status = 'disabled' THEN
    RETURN jsonb_build_object('success', false, 'status', 'not_found');
  END IF;

  IF v_reg.claimed_profile_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'already_used');
  END IF;

  v_email_otp := public.auth_batch_uses_seed_email(v_reg.batch_id);
  IF v_email_otp AND public.normalize_email(v_reg.seed_email) IS NULL THEN
    RETURN jsonb_build_object('success', false, 'status', 'no_email_on_file',
                              'official_name', v_reg.official_name);
  END IF;

  SELECT display_name, graduation_year INTO v_batch_name, v_year
  FROM public.batches WHERE id = v_reg.batch_id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'available',
    'student_id', v_reg.student_id,
    'official_name', v_reg.official_name,
    'batch_id', v_reg.batch_id,
    'batch_name', v_batch_name,
    'graduation_year', v_year,
    'email_otp', v_email_otp
  );
END;
$function$;
