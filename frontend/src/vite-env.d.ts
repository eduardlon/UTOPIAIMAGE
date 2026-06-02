/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_INSFORGE_BASE_URL: string;
  readonly VITE_INSFORGE_ANON_KEY: string;
  readonly VITE_STRIPE_PRICE_BASIC?: string;
  readonly VITE_STRIPE_PRICE_PRO?: string;
  readonly VITE_STRIPE_PRICE_PREMIUM?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
