-- Production hardening for Utopia: private media ownership, AI job metadata,
-- and payment session authorization.

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS original_key TEXT,
  ADD COLUMN IF NOT EXISTS restored_key TEXT,
  ADD COLUMN IF NOT EXISTS thumbnail_key TEXT,
  ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'fal',
  ADD COLUMN IF NOT EXISTS provider_request_id TEXT,
  ADD COLUMN IF NOT EXISTS error_message TEXT,
  ADD COLUMN IF NOT EXISTS mode TEXT DEFAULT 'restore' CHECK (mode IN ('restore', 'creative'));

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS source_image_key TEXT,
  ADD COLUMN IF NOT EXISTS video_key TEXT,
  ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'fal',
  ADD COLUMN IF NOT EXISTS provider_request_id TEXT,
  ADD COLUMN IF NOT EXISTS error_message TEXT,
  ADD COLUMN IF NOT EXISTS fps INTEGER DEFAULT 25,
  ADD COLUMN IF NOT EXISTS resolution TEXT DEFAULT '1080p';

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS environment TEXT DEFAULT 'test' CHECK (environment IN ('test', 'live')),
  ADD COLUMN IF NOT EXISTS stripe_checkout_session_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_price_id TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;

CREATE INDEX IF NOT EXISTS images_user_created_idx ON public.images (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS videos_user_created_idx ON public.videos (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS subscriptions_user_started_idx ON public.subscriptions (user_id, started_at DESC);

DROP POLICY IF EXISTS profiles_select ON public.profiles;
DROP POLICY IF EXISTS "Allow public read-only profiles" ON public.profiles;

CREATE POLICY profiles_select
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_insert ON public.profiles;
CREATE POLICY profiles_insert
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS profiles_update ON public.profiles;
DROP POLICY IF EXISTS "Allow users to update own profile" ON public.profiles;
CREATE POLICY profiles_update
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.images TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT ON public.subscriptions TO authenticated;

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
TO authenticated
USING (
  bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND (
    uploaded_by = (SELECT auth.jwt() ->> 'sub')
    OR key LIKE ('users/' || (SELECT auth.jwt() ->> 'sub') || '/%')
  )
);

CREATE POLICY utopia_storage_owner_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND (
    uploaded_by = (SELECT auth.jwt() ->> 'sub')
    OR key LIKE ('users/' || (SELECT auth.jwt() ->> 'sub') || '/%')
  )
);

CREATE POLICY utopia_storage_owner_update
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND (
    uploaded_by = (SELECT auth.jwt() ->> 'sub')
    OR key LIKE ('users/' || (SELECT auth.jwt() ->> 'sub') || '/%')
  )
)
WITH CHECK (
  bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND (
    uploaded_by = (SELECT auth.jwt() ->> 'sub')
    OR key LIKE ('users/' || (SELECT auth.jwt() ->> 'sub') || '/%')
  )
);

CREATE POLICY utopia_storage_owner_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket IN ('originals', 'restored', 'videos', 'avatars')
  AND (
    uploaded_by = (SELECT auth.jwt() ->> 'sub')
    OR key LIKE ('users/' || (SELECT auth.jwt() ->> 'sub') || '/%')
  )
);

GRANT USAGE ON SCHEMA storage TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;

ALTER TABLE payments.checkout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments.customer_portal_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS utopia_users_create_checkout_sessions ON payments.checkout_sessions;
DROP POLICY IF EXISTS utopia_users_read_checkout_sessions ON payments.checkout_sessions;
DROP POLICY IF EXISTS utopia_users_create_portal_sessions ON payments.customer_portal_sessions;
DROP POLICY IF EXISTS utopia_users_read_portal_sessions ON payments.customer_portal_sessions;

CREATE POLICY utopia_users_create_checkout_sessions
ON payments.checkout_sessions
FOR INSERT
TO authenticated
WITH CHECK (
  mode IN ('subscription', 'payment')
  AND subject_type = 'user'
  AND subject_id = auth.uid()::text
);

CREATE POLICY utopia_users_read_checkout_sessions
ON payments.checkout_sessions
FOR SELECT
TO authenticated
USING (
  mode IN ('subscription', 'payment')
  AND subject_type = 'user'
  AND subject_id = auth.uid()::text
);

CREATE POLICY utopia_users_create_portal_sessions
ON payments.customer_portal_sessions
FOR INSERT
TO authenticated
WITH CHECK (
  subject_type = 'user'
  AND subject_id = auth.uid()::text
);

CREATE POLICY utopia_users_read_portal_sessions
ON payments.customer_portal_sessions
FOR SELECT
TO authenticated
USING (
  subject_type = 'user'
  AND subject_id = auth.uid()::text
);
