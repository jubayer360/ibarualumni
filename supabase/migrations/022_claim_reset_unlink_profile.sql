-- After a claim reset, unlink the roster row from the old profile so the
-- student ID can be reclaimed, edited, or deleted. The alumni profile itself is kept.

CREATE OR REPLACE FUNCTION public.reset_student_id_claim(p_student_id TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_reg public.student_id_registry%ROWTYPE;
  v_reason TEXT;
  v_link public.profile_accounts%ROWTYPE;
  v_profile_id UUID;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin can reset a claim';
  END IF;
  v_reason := public.require_reason(p_reason);

  SELECT * INTO v_reg FROM public.student_id_registry WHERE student_id = btrim(p_student_id) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student ID not found';
  END IF;
  IF v_reg.claim_status <> 'claimed' THEN
    RAISE EXCEPTION 'Student ID is not currently claimed';
  END IF;

  v_profile_id := v_reg.claimed_profile_id;

  FOR v_link IN
    SELECT * FROM public.profile_accounts
    WHERE status = 'active'
      AND (profile_id = v_reg.claimed_profile_id OR auth_user_id = v_reg.claimed_auth_user_id)
    FOR UPDATE
  LOOP
    UPDATE public.profile_accounts
    SET status = 'revoked', revoked_by = auth.uid(), revoked_at = now(), updated_at = now()
    WHERE id = v_link.id;
    INSERT INTO public.profile_account_events (profile_id, auth_user_id, event_type, actor_user_id, reason)
    VALUES (v_link.profile_id, v_link.auth_user_id, 'revoked', auth.uid(), v_reason);
  END LOOP;

  IF v_profile_id IS NOT NULL THEN
    UPDATE public.alumni_profiles
    SET student_id_registry_id = NULL,
        publication_status = 'pending_review',
        published_by = NULL,
        published_at = NULL,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = v_profile_id;
  END IF;

  UPDATE public.student_id_registry
  SET claim_status = 'available',
      claimed_profile_id = NULL,
      claimed_auth_user_id = NULL,
      claimed_at = NULL,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = v_reg.id;

  INSERT INTO public.student_id_claim_events (
    student_id_registry_id, event_type, actor_user_id, related_profile_id, related_auth_user_id, reason, metadata
  ) VALUES (
    v_reg.id, 'claim_reset', auth.uid(), v_profile_id, v_reg.claimed_auth_user_id, v_reason,
    jsonb_build_object('previous_claim', jsonb_build_object(
      'claimed_at', v_reg.claimed_at,
      'claimed_auth_user_id', v_reg.claimed_auth_user_id,
      'claimed_profile_id', v_profile_id,
      'official_name', v_reg.official_name,
      'seed_email', v_reg.seed_email
    ))
  );

  PERFORM public.write_audit_log(
    'CLAIM_REVOKED_AND_RESET', 'student_id_registry', v_reg.id, v_profile_id, NULL,
    jsonb_build_object('claim_status', 'claimed', 'claimed_auth_user_id', v_reg.claimed_auth_user_id, 'claimed_profile_id', v_profile_id),
    jsonb_build_object('claim_status', 'available', 'reason', v_reason, 'profile_retained', v_profile_id)
  );

  RETURN jsonb_build_object('success', true, 'student_id', v_reg.student_id, 'profile_id', v_profile_id);
END;
$fn$;

NOTIFY pgrst, 'reload schema';
