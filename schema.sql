-- Enable RLS and UUID generator extensions if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Profiles Table (Extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT,
    avatar_url TEXT,
    subscription_tier TEXT DEFAULT 'free' CHECK (subscription_tier IN ('free', 'basic', 'pro', 'premium')),
    subscription_expires_at TIMESTAMPTZ,
    daily_generations_used INTEGER DEFAULT 0,
    daily_downloads_used INTEGER DEFAULT 0,
    last_reset_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Allow public read-only profiles" 
ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Allow users to update own profile" 
ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Trigger to automatically create a profile for new users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, display_name, avatar_url)
    VALUES (
        new.id,
        COALESCE(new.profile->>'name', split_part(new.email, '@', 1)),
        COALESCE(new.profile->>'avatar_url', '')
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- 2. Generated/Restored Images Table
CREATE TABLE IF NOT EXISTS public.images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    original_url TEXT NOT NULL,
    restored_url TEXT,
    prompt TEXT,
    additional_prompt TEXT,
    model_used TEXT DEFAULT 'ltx-video-2.3',
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on Images
ALTER TABLE public.images ENABLE ROW LEVEL SECURITY;

-- Images Policies
CREATE POLICY "Allow users to read own images" 
ON public.images FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Allow users to insert own images" 
ON public.images FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to update own images" 
ON public.images FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Allow users to delete own images" 
ON public.images FOR DELETE USING (auth.uid() = user_id);


-- 3. Generated Videos Table
CREATE TABLE IF NOT EXISTS public.videos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    source_image_url TEXT NOT NULL,
    video_url TEXT,
    prompt TEXT,
    duration INTEGER DEFAULT 5,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    model_used TEXT DEFAULT 'ltx-2.3',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on Videos
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

-- Videos Policies
CREATE POLICY "Allow users to read own videos" 
ON public.videos FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Allow users to insert own videos" 
ON public.videos FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to update own videos" 
ON public.videos FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Allow users to delete own videos" 
ON public.videos FOR DELETE USING (auth.uid() = user_id);


-- 4. Subscriptions Table
CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    plan TEXT NOT NULL CHECK (plan IN ('free', 'basic', 'pro', 'premium')),
    amount_cop INTEGER NOT NULL,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'expired')),
    started_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

-- Enable RLS on Subscriptions
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- Subscriptions Policies
CREATE POLICY "Allow users to view own subscriptions" 
ON public.subscriptions FOR SELECT USING (auth.uid() = user_id);
