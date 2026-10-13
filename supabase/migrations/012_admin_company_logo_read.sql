-- Storage upload inserts a row and returns it. Postgres raises
-- "new row violates row-level security policy" when that new row is
-- not visible through a SELECT policy.
-- Grant SELECT to Admin and Super Admin only. The bucket stays public,
-- so a known logo URL still loads. Anonymous clients cannot list files.
-- Safe to re-run.

DROP POLICY IF EXISTS "Admins read company logos" ON storage.objects;

CREATE POLICY "Admins read company logos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'company-logos' AND public.is_admin_or_super());
