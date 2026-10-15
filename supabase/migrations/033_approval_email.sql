-- ==============================================================================
-- Migration 033: Approval email support
-- 1. alumni_profiles.approval_email_sent_at: set by the send-approval-email
--    Edge Function after Gmail accepts the message, so a profile is welcomed
--    once even if an admin retries.
-- 2. get_gmail_credentials(): reads the Gmail OAuth client and refresh token
--    from Supabase Vault. Only the service role (used inside the Edge
--    Function) may call it; the browser keys cannot.
-- The secrets themselves are written to Vault separately and never committed.
-- ==============================================================================

ALTER TABLE public.alumni_profiles
  ADD COLUMN IF NOT EXISTS approval_email_sent_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.get_gmail_credentials()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb)
  FROM vault.decrypted_secrets
  WHERE name IN ('gmail_client_id', 'gmail_client_secret', 'gmail_refresh_token', 'gmail_sender');
$function$;

REVOKE ALL ON FUNCTION public.get_gmail_credentials() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_gmail_credentials() TO service_role;
