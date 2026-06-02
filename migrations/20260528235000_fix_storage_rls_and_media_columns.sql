-- Fix production drift: media columns used by the React app were not present
-- and private storage lacked user-facing RLS policies.

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS original_key TEXT,
  ADD COLUMN IF NOT EXISTS restored_key TEXT,
  ADD COLUMN IF NOT EXISTS thumbnail_key TEXT,
  ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'fal',
  ADD COLUMN IF NOT EXISTS provider_request_id TEXT,
  ADD COLUMN IF NOT EXISTS error_message TEXT,
  ADD COLUMN IF NOT EXISTS mode TEXT DEFAULT 'restore';

ALTER TABLE public.images
  DROP CONSTRAINT IF EXISTS images_mode_check;

ALTER TABLE public.images
  ADD CONSTRAINT images_mode_check CHECK (mode IN ('restore', 'creative'));

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS source_image_key TEXT,
  ADD COLUMN IF NOT EXISTS video_key TEXT,
  ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'fal',
  ADD COLUMN IF NOT EXISTS provider_request_id TEXT,
  ADD COLUMN IF NOT EXISTS error_message TEXT,
  ADD COLUMN IF NOT EXISTS fps INTEGER DEFAULT 25,
  ADD COLUMN IF NOT EXISTS resolution TEXT DEFAULT '1080p';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;

CREATE INDEX IF NOT EXISTS images_user_created_idx ON public.images (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS videos_user_created_idx ON public.videos (user_id, created_at DESC);

DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select
ON public.profiles
FOR SELECT
TO public
USING (auth.uid() = id);

ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS storage_objects_owner_select ON storage.objects;
DROP POLICY IF EXISTS storage_objects_owner_insert ON storage.objects;
DROP POLICY IF EXISTS storage_objects_owner_update ON storage.objects;
DROP POLICY IF EXISTS storage_objects_owner_delete ON storage.objects;
DROP POLICY IF EXISTS storage_objects_public_read ON storage.objects;
DROP POLICY IF EXISTS utopia_storage_owner_select ON storage.objects;
DROP POLICY IF EXISTS utopia_storage_owner_insert ON storage.objects;
DROP POLICY IF EXISTS utopia_storage_owner_update ON storage.objects;
DROP POLICY IF EXISTS utopia_storage_owner_delete ON storage.objects;

CREATE POLICY utopia_storage_owner_select
ON storage.objects
FOR SELECT
TO public
USING (
  auth.uid() IS NOT NULL
  AND bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND (
    uploaded_by = auth.uid()::text
    OR key LIKE ('users/' || auth.uid()::text || '/%')
  )
);

CREATE POLICY utopia_storage_owner_insert
ON storage.objects
FOR INSERT
TO public
WITH CHECK (
  auth.uid() IS NOT NULL
  AND bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND key LIKE ('users/' || auth.uid()::text || '/%')
);

CREATE POLICY utopia_storage_owner_update
ON storage.objects
FOR UPDATE
TO public
USING (
  auth.uid() IS NOT NULL
  AND bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND (
    uploaded_by = auth.uid()::text
    OR key LIKE ('users/' || auth.uid()::text || '/%')
  )
)
WITH CHECK (
  auth.uid() IS NOT NULL
  AND bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND key LIKE ('users/' || auth.uid()::text || '/%')
);

CREATE POLICY utopia_storage_owner_delete
ON storage.objects
FOR DELETE
TO public
USING (
  auth.uid() IS NOT NULL
  AND bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND (
    uploaded_by = auth.uid()::text
    OR key LIKE ('users/' || auth.uid()::text || '/%')
  )
);
