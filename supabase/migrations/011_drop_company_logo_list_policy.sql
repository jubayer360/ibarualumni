-- company-logos is a public bucket. Known object URLs load without a
-- SELECT policy. The old SELECT policy let anon and authenticated
-- clients list every file. Drop it. Admin write policies stay.
-- Safe to re-run.

DROP POLICY IF EXISTS "Public read company logos" ON storage.objects;
