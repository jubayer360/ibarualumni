-- Company logos belong in the public company-logos bucket.
-- The original seed companies were sample rows, not alumni employers.
-- Safe to re-run.

DROP POLICY IF EXISTS "Public read company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins insert company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins update company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins delete company logos" ON storage.objects;

CREATE POLICY "Public read company logos"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'company-logos');

CREATE POLICY "Admins insert company logos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'company-logos' AND public.is_admin_or_super());

CREATE POLICY "Admins update company logos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'company-logos' AND public.is_admin_or_super())
  WITH CHECK (bucket_id = 'company-logos' AND public.is_admin_or_super());

CREATE POLICY "Admins delete company logos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'company-logos' AND public.is_admin_or_super());

DELETE FROM public.companies
WHERE id IN (
  '44444444-4444-4444-4444-000000000001',
  '44444444-4444-4444-4444-000000000002',
  '44444444-4444-4444-4444-000000000003',
  '44444444-4444-4444-4444-000000000004',
  '44444444-4444-4444-4444-000000000005',
  '44444444-4444-4444-4444-000000000006',
  '44444444-4444-4444-4444-000000000007',
  '44444444-4444-4444-4444-000000000008',
  '44444444-4444-4444-4444-000000000009',
  '44444444-4444-4444-4444-000000000010'
)
AND NOT EXISTS (
  SELECT 1 FROM public.employment_records e WHERE e.company_id = companies.id
);
