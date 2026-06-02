# Utopia – AI Image Restoration & Video Generation Platform

A premium web application where users can restore, enhance, and animate their old/damaged photos using cutting-edge AI models.

## Background

Users with old, blurry, or low-quality photos need a simple, beautiful way to restore them to high quality. Utopia provides AI-powered image restoration, enhancement, and video generation through an intuitive, visually stunning interface.

---

## User Review Required

> [!IMPORTANT]
> **Subscription Pricing in COP (Colombian Pesos)**
> - **Free tier**: 3 image generations/day, 1 download/day
> - **Basic Plan**: ~$29,900 COP/month — 30 generations/day, 10 downloads/day
> - **Pro Plan**: ~$59,900 COP/month — Unlimited generations, unlimited downloads
> - **Premium Plan**: ~$99,900 COP/month — Priority processing, unlimited everything, video generation included
>
> Please confirm these pricing tiers or suggest alternatives.

> [!IMPORTANT]
> **AI Model Integration**
> - **Default Model (LTX-2.3)**: Will be accessed via **fal.ai API** (REST endpoints at `fal-ai/ltx-2.3/image-to-video`). This requires a fal.ai API key. For image-to-image restoration, we'll use their image generation endpoints.
> - **InsForge AI Models**: Will use the InsForge-provisioned OpenRouter key to access models like `google/gemini-2.0-flash-exp:free`, `stabilityai/stable-diffusion-xl`, etc. via OpenAI-compatible API.
>
> Do you have a fal.ai API key, or should we route LTX through InsForge's OpenRouter integration?

> [!WARNING]
> **Video Generation**: LTX-2.3 supports image-to-video. This is a premium feature. Videos will be limited by subscription tier. Free users cannot generate videos.

## Open Questions

1. **Brand name**: Is "Utopia" the final name for the app, or do you prefer something else?
2. **fal.ai API key**: Do you have one? If not, we can use InsForge's OpenRouter AI integration for both image and video models.
3. **Custom domain**: Will you deploy this to a custom domain or use InsForge hosting?
4. **OAuth providers**: Should we include Google/GitHub OAuth login in addition to email/password?

---

## Proposed Changes

### Technology Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | React 18 + Vite |
| **Styling** | Tailwind CSS 3.4 (per InsForge AGENTS.md requirement) |
| **Routing** | React Router v7 |
| **Auth** | InsForge SDK (pre-built React Router auth components) |
| **Database** | InsForge PostgreSQL (via PostgREST) |
| **Storage** | InsForge Storage (image uploads/downloads) |
| **AI - Image** | InsForge OpenRouter (Stable Diffusion XL / vision models) |
| **AI - Video** | fal.ai API (LTX-2.3 image-to-video) |
| **Animations** | Framer Motion |
| **Icons** | Lucide React |
| **Fonts** | Google Fonts (Inter, Space Grotesk) |
| **State** | React Context + useReducer |

---

### Architecture Overview

```mermaid
graph TB
    subgraph Frontend ["React + Vite Frontend"]
        LP[Landing Page]
        AUTH[Auth Pages]
        DASH[Dashboard]
        EDITOR[Image Editor]
        GALLERY[My Gallery]
        VIDEO[Video Generator]
        PRICING[Pricing Page]
        PROFILE[Profile/Settings]
    end

    subgraph Backend ["InsForge Backend"]
        DB[(PostgreSQL)]
        STORE[Storage Buckets]
        AUTHSVC[Auth Service]
        FUNC[Serverless Functions]
    end

    subgraph AI ["AI Services"]
        OR[OpenRouter via InsForge]
        FAL[fal.ai LTX-2.3]
    end

    DASH --> EDITOR
    DASH --> GALLERY
    DASH --> VIDEO
    AUTH --> AUTHSVC
    EDITOR --> FUNC
    FUNC --> OR
    FUNC --> FAL
    EDITOR --> STORE
    GALLERY --> DB
    GALLERY --> STORE
```

---

### Database Schema

#### [NEW] SQL Migration — Tables

```sql
-- Users profile extension
CREATE TABLE public.profiles (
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

-- Generated/restored images
CREATE TABLE public.images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    original_url TEXT NOT NULL,
    restored_url TEXT,
    thumbnail_url TEXT,
    prompt TEXT,
    additional_prompt TEXT,
    model_used TEXT DEFAULT 'ltx',
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Generated videos
CREATE TABLE public.videos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    source_image_url TEXT NOT NULL,
    video_url TEXT,
    prompt TEXT,
    duration INTEGER DEFAULT 5,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    model_used TEXT DEFAULT 'ltx-2.3',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Subscription history
CREATE TABLE public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    plan TEXT NOT NULL,
    amount_cop INTEGER NOT NULL,
    status TEXT DEFAULT 'active',
    started_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ
);
```

---

### Component Structure

#### Project Scaffolding

```
Utopia/
├── public/
│   └── favicon.svg
├── src/
│   ├── assets/
│   │   └── images/
│   ├── components/
│   │   ├── ui/
│   │   │   ├── Button.jsx
│   │   │   ├── Card.jsx
│   │   │   ├── Modal.jsx
│   │   │   ├── Badge.jsx
│   │   │   ├── Spinner.jsx
│   │   │   ├── Toast.jsx
│   │   │   └── DropZone.jsx
│   │   ├── layout/
│   │   │   ├── Navbar.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── Footer.jsx
│   │   │   └── DashboardLayout.jsx
│   │   ├── auth/
│   │   │   ├── LoginForm.jsx
│   │   │   ├── RegisterForm.jsx
│   │   │   └── AuthGuard.jsx
│   │   ├── image/
│   │   │   ├── ImageUploader.jsx
│   │   │   ├── ImageComparison.jsx
│   │   │   ├── ImageCard.jsx
│   │   │   ├── ModelSelector.jsx
│   │   │   └── PromptEditor.jsx
│   │   ├── video/
│   │   │   ├── VideoGenerator.jsx
│   │   │   └── VideoCard.jsx
│   │   ├── subscription/
│   │   │   ├── PricingCard.jsx
│   │   │   └── UsageTracker.jsx
│   │   └── landing/
│   │       ├── Hero.jsx
│   │       ├── Features.jsx
│   │       ├── Testimonials.jsx
│   │       ├── BeforeAfter.jsx
│   │       └── CTASection.jsx
│   ├── pages/
│   │   ├── LandingPage.jsx
│   │   ├── LoginPage.jsx
│   │   ├── RegisterPage.jsx
│   │   ├── DashboardPage.jsx
│   │   ├── RestorePage.jsx
│   │   ├── GalleryPage.jsx
│   │   ├── VideoPage.jsx
│   │   ├── PricingPage.jsx
│   │   └── ProfilePage.jsx
│   ├── hooks/
│   │   ├── useAuth.js
│   │   ├── useSubscription.js
│   │   ├── useImageGeneration.js
│   │   └── useVideoGeneration.js
│   ├── lib/
│   │   ├── insforge.js
│   │   ├── ai.js
│   │   ├── fal.js
│   │   └── constants.js
│   ├── context/
│   │   ├── AuthContext.jsx
│   │   └── ThemeContext.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
└── .env
```

---

### Page Designs & Features

#### 1. Landing Page
- **Hero Section**: Dramatic split-screen before/after image restoration demo with parallax effect
- **Features Grid**: 4 key features with animated icons (Restore, Enhance, Animate, Protect)
- **Before/After Slider**: Interactive comparison slider showing restoration quality
- **Testimonials**: Carousel with user reviews
- **Pricing Section**: 3-tier pricing cards with glow effects
- **CTA**: Animated call-to-action with gradient background

#### 2. Authentication (InsForge)
- **Login**: Email/password with InsForge pre-built React Router components
- **Register**: With email verification
- **OAuth**: Google & GitHub (if available)
- Glassmorphism card design, animated background particles

#### 3. Dashboard
- **Quick Stats**: Generations used today, downloads remaining, subscription status
- **Quick Actions**: Restore Image, Create Video, Browse Gallery
- **Recent Activity**: Last 5 restored/generated items
- **Usage Meter**: Visual progress bars for daily limits

#### 4. Image Restoration/Enhancement (Core Feature)
- **Upload Zone**: Drag & drop with preview
- **Model Selector**: Toggle between LTX (default) and InsForge models
- **System Prompt** (pre-filled, editable):
  > "Transforma esta imagen borrosa, de baja calidad y con mucho ruido visual en una imagen cinematográfica con detalles extremos. Conserva el 100% de la identidad original..."
- **Additional Prompt**: User can add custom instructions (e.g., "change background to beach", "add sunset lighting")
- **Before/After Comparison**: Side-by-side slider to compare original vs restored
- **Download**: With subscription check (free = 1/day)

#### 5. Video Generation (Premium)
- **Source Image**: Select from gallery or upload new
- **Prompt**: Describe desired animation/motion
- **Duration**: 3-20 seconds slider
- **Model**: LTX-2.3 via fal.ai
- **Preview & Download**

#### 6. Gallery
- **Masonry Grid**: Beautiful image gallery with lazy loading
- **Filters**: By date, model used, status
- **Actions**: Download, delete, share, animate (send to video)
- **Lightbox**: Full-screen preview with metadata

#### 7. Pricing Page
- Interactive pricing cards with COP currency
- Feature comparison table
- Animated highlights on hover
- Subscription management

---

### Design System

#### Color Palette (Premium Dark Theme)
```css
--bg-primary: #0a0a0f;          /* Deep space black */
--bg-secondary: #12121a;        /* Dark navy */
--bg-card: #1a1a2e;             /* Card background */
--bg-elevated: #16213e;         /* Elevated surfaces */
--accent-primary: #7c3aed;      /* Violet */
--accent-secondary: #a855f7;    /* Purple */
--accent-gradient: linear-gradient(135deg, #7c3aed, #ec4899); /* Violet to Pink */
--text-primary: #f1f5f9;        /* Near white */
--text-secondary: #94a3b8;      /* Muted gray */
--text-muted: #64748b;          /* Very muted */
--border: rgba(255,255,255,0.06);
--glow: 0 0 40px rgba(124,58,237,0.15);
```

#### Typography
- **Headings**: Space Grotesk (bold, modern)
- **Body**: Inter (clean, readable)
- **Monospace**: JetBrains Mono (code/technical)

#### Key Animations
- Page transitions with Framer Motion
- Card hover lift + glow effects
- Image comparison slider with smooth drag
- Loading skeleton animations
- Toast notifications with slide + fade
- Particle background on landing page
- Gradient mesh animated background

---

### InsForge Integration Details

#### Authentication Flow
1. Use `fetch-docs` with `"auth-components-react-router"` for pre-built auth UI
2. Create InsForge client with SDK
3. Wrap app in auth provider
4. Protected routes with AuthGuard component

#### Storage Setup
- Bucket: `originals` — User-uploaded original images
- Bucket: `restored` — AI-restored images
- Bucket: `videos` — Generated videos
- Bucket: `avatars` — User profile pictures

#### AI Integration
- Use InsForge serverless function as proxy for AI calls
- Function handles: rate limiting, subscription checks, API key security
- Routes requests to either OpenRouter (InsForge) or fal.ai (LTX-2.3)

---

### Serverless Functions

#### [NEW] `process-image` Function
```
POST /process-image
Body: { imageUrl, prompt, additionalPrompt, model: 'ltx' | 'insforge' }
Returns: { restoredUrl, status }
```
- Checks user subscription & daily limits
- Routes to appropriate AI provider
- Uploads result to storage
- Saves record to database

#### [NEW] `generate-video` Function
```
POST /generate-video
Body: { imageUrl, prompt, duration, fps }
Returns: { videoUrl, status }
```
- Premium tier only
- Uses fal.ai LTX-2.3 image-to-video endpoint
- Async with webhook callback

---

## Verification Plan

### Automated Tests
- `npm run build` — Verify production build succeeds
- `npm run dev` — Verify dev server starts correctly
- Test authentication flow (register, login, logout)
- Test image upload and restoration pipeline
- Test subscription tier enforcement

### Manual Verification
- Visual inspection of all pages
- Test responsive design (mobile, tablet, desktop)
- Test dark theme consistency
- Verify InsForge database operations
- Test AI model switching (LTX vs InsForge)
- Test download limits per tier

---

## Execution Order

1. **Phase 1**: Scaffold React + Vite project with InsForge template
2. **Phase 2**: Set up InsForge backend (DB schema, storage buckets, auth)
3. **Phase 3**: Build design system & UI components
4. **Phase 4**: Implement landing page
5. **Phase 5**: Build authentication flow
6. **Phase 6**: Create dashboard & navigation
7. **Phase 7**: Build image restoration editor (core feature)
8. **Phase 8**: Implement gallery
9. **Phase 9**: Add video generation
10. **Phase 10**: Build pricing & subscription system
11. **Phase 11**: Polish, animations, and optimization
