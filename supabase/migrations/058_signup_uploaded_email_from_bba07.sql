-- 058: BBA 07 joins the uploaded-email sign-up (was BBA 08 onward). BBA 01 to 06 unchanged.
CREATE OR REPLACE FUNCTION public.auth_batch_uses_seed_email(p_batch_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT coalesce((SELECT batch_number >= 7 FROM public.batches WHERE id = p_batch_id), false);
$fn$;
REVOKE ALL ON FUNCTION public.auth_batch_uses_seed_email(UUID) FROM PUBLIC, anon, authenticated;
