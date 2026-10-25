-- ==============================================================================
-- Monito Monita 2026 - Phase 16: Wishlist Images Storage Bucket & Permissions
-- Migration: 20261025000001_create_wishlist_images_bucket.sql
-- Description:
--   1. Registers dedicated public bucket 'wishlist-images' in Supabase Storage.
--   2. Enforces 5 MB file size limit and JPEG/PNG MIME type restrictions.
--   3. Configures public SELECT policy on storage.objects for 'wishlist-images'.
--   4. Strictly restricts INSERT, UPDATE, and DELETE to service_role (Server Actions).
-- ==============================================================================

-- 1. Create or update 'wishlist-images' public bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'wishlist-images',
    'wishlist-images',
    true,
    5242880, -- 5 MB in bytes
    ARRAY['image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png'];

-- 2. Configure Storage Row Level Security (RLS) on storage.objects
-- Allow public read access to wishlist images
DROP POLICY IF EXISTS "Public can view wishlist images" ON storage.objects;
CREATE POLICY "Public can view wishlist images"
    ON storage.objects FOR SELECT
    TO public, anon, authenticated
    USING (bucket_id = 'wishlist-images');

-- Deny direct public inserts, updates, and deletes (service_role bypasses RLS)
-- In Supabase Storage, omitting INSERT/UPDATE/DELETE policies for anon/authenticated
-- ensures all file writes must execute via authorized Next.js Server Actions.
