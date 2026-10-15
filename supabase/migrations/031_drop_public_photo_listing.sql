-- ==============================================================================
-- Migration 031: Stop anon from listing the profile-photos bucket
-- The bucket is public, so photos load through /storage/v1/object/public/...
-- without any SELECT policy. The broad SELECT policy only let clients list
-- every object name, which exposes profile ids (including pending signups).
-- Uploads use upsert: false, which needs INSERT only.
-- ==============================================================================

DROP POLICY IF EXISTS "Public read profile photos" ON storage.objects;
