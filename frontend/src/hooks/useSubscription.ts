import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../lib/auth-context';
import { getInsforgeClient } from '../lib/insforge';
import { SUBSCRIPTION_PLANS } from '../lib/constants';

export type UserProfile = {
  id: string;
  display_name: string;
  avatar_url: string;
  subscription_tier: 'free' | 'basic' | 'pro' | 'premium';
  subscription_expires_at: string | null;
  daily_generations_used: number;
  daily_downloads_used: number;
  last_reset_date: string;
  created_at: string;
  updated_at: string;
};

type CheckoutResponse = {
  checkoutSession?: {
    url?: string;
  };
};

type CustomerPortalResponse = {
  customerPortalSession?: {
    url?: string;
  };
};

type PaymentsClient = {
  createCheckoutSession?: (
    environment: 'test' | 'live',
    payload: {
      mode: 'subscription';
      lineItems: Array<{ stripePriceId: string; quantity: number }>;
      successUrl: string;
      cancelUrl: string;
      subject: { type: 'user'; id: string };
      customerEmail?: string;
      metadata?: Record<string, string>;
      idempotencyKey?: string;
    },
  ) => Promise<{ data?: CheckoutResponse; error?: { message?: string } | null }>;
  createCustomerPortalSession?: (
    environment: 'test' | 'live',
    payload: {
      subject: { type: 'user'; id: string };
      returnUrl: string;
    },
  ) => Promise<{ data?: CustomerPortalResponse; error?: { message?: string } | null }>;
};

function getPaymentClient(): PaymentsClient | undefined {
  const insforge = getInsforgeClient() as ReturnType<typeof getInsforgeClient> & {
    payments?: PaymentsClient;
  };

  return insforge.payments;
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string') return message;
  }

  return fallback;
}

export function useSubscription() {
  const { viewer } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    if (!viewer.isAuthenticated || !viewer.id) {
      setProfile(null);
      setLoading(false);
      return;
    }

    try {
      const insforge = getInsforgeClient();
      const loadProfile = async () => insforge
        .database
        .from('profiles')
        .select('*')
        .eq('id', viewer.id)
        .single();

      const { data, error } = await loadProfile();

      if (error) {
        // Profile may not exist yet — create it on first login
        if (error.code === 'PGRST116' || error.message?.includes('0 rows')) {
          const todayStr = new Date().toISOString().split('T')[0];
          const { data: newProfile, error: insertErr } = await insforge
            .database
            .from('profiles')
            .insert([
              {
                id: viewer.id,
                display_name: viewer.name || viewer.email?.split('@')[0] || 'Usuario',
                avatar_url: viewer.avatarUrl || '',
                subscription_tier: 'free',
                daily_generations_used: 0,
                daily_downloads_used: 0,
                last_reset_date: todayStr,
              },
            ])
            .select()
            .single();

          if (!insertErr && newProfile) {
            setProfile(newProfile as UserProfile);
            return;
          }

          if (insertErr) {
            const { data: existingProfile, error: reloadErr } = await loadProfile();
            if (!reloadErr && existingProfile) {
              setProfile(existingProfile as UserProfile);
              return;
            }
          }
        }
        console.error('Error fetching profile:', error);
        return;
      }

      if (data) {
        // Check if reset is needed (if new day)
        const todayStr = new Date().toISOString().split('T')[0];
        const lastReset = data.last_reset_date;

        if (lastReset !== todayStr) {
          // Reset daily counters
          const { data: updatedProfile, error: resetErr } = await insforge
            .database
            .from('profiles')
            .update({
              daily_generations_used: 0,
              daily_downloads_used: 0,
              last_reset_date: todayStr,
            })
            .eq('id', viewer.id)
            .select()
            .single();

          if (!resetErr && updatedProfile) {
            setProfile(updatedProfile as UserProfile);
          } else {
            setProfile(data as UserProfile);
          }
        } else {
          setProfile(data as UserProfile);
        }
      }
    } catch (err) {
      console.error('Subscription load failed:', err);
    } finally {
      setLoading(false);
    }
  }, [viewer.avatarUrl, viewer.email, viewer.id, viewer.isAuthenticated, viewer.name]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const activePlan = SUBSCRIPTION_PLANS.find(
    (p) => p.id === (profile?.subscription_tier ?? 'free')
  ) || SUBSCRIPTION_PLANS[0];

  const canGenerate = useCallback(() => {
    if (!profile) return true; // allow free limit evaluation locally
    const tierLimit = activePlan.limits.generations;
    return profile.daily_generations_used < tierLimit;
  }, [profile, activePlan]);

  const canDownload = useCallback(() => {
    if (!profile) return true;
    const tierLimit = activePlan.limits.downloads;
    return profile.daily_downloads_used < tierLimit;
  }, [profile, activePlan]);

  const recordGeneration = async () => {
    if (!viewer.isAuthenticated || !profile) return;
    try {
      const insforge = getInsforgeClient();
      const nextUsed = profile.daily_generations_used + 1;
      const { error } = await insforge
        .database
        .from('profiles')
        .update({ daily_generations_used: nextUsed })
        .eq('id', viewer.id);

      if (!error) {
        setProfile((prev) => prev ? { ...prev, daily_generations_used: nextUsed } : null);
      }
    } catch (err) {
      console.error('Error recording generation:', err);
    }
  };

  const recordDownload = async () => {
    if (!viewer.isAuthenticated || !profile) return;
    try {
      const insforge = getInsforgeClient();
      const nextUsed = profile.daily_downloads_used + 1;
      const { error } = await insforge
        .database
        .from('profiles')
        .update({ daily_downloads_used: nextUsed })
        .eq('id', viewer.id);

      if (!error) {
        setProfile((prev) => prev ? { ...prev, daily_downloads_used: nextUsed } : null);
      }
    } catch (err) {
      console.error('Error recording download:', err);
    }
  };

  const getStripePriceId = (tier: 'basic' | 'pro' | 'premium') => {
    const plan = SUBSCRIPTION_PLANS.find((item) => item.id === tier);
    if (!plan?.stripePriceEnv) return '';
    return import.meta.env[plan.stripePriceEnv as keyof ImportMetaEnv] as string | undefined ?? '';
  };

  const upgradeSubscription = async (tier: 'basic' | 'pro' | 'premium') => {
    if (!viewer.isAuthenticated || !viewer.id) {
      return { success: false, error: 'Inicia sesión para suscribirte.' };
    }

    try {
      const stripePriceId = getStripePriceId(tier);

      if (!stripePriceId) {
        return {
          success: false,
          error: 'Falta configurar el Stripe Price ID de este plan.',
        };
      }

      const payments = getPaymentClient();
      if (!payments?.createCheckoutSession) {
        return {
          success: false,
          error: 'El SDK de InsForge no expone Payments en esta instalación.',
        };
      }

      const { data, error } = await payments.createCheckoutSession('test', {
        mode: 'subscription',
        lineItems: [{ stripePriceId, quantity: 1 }],
        successUrl: `${window.location.origin}/pricing?checkout=success`,
        cancelUrl: `${window.location.origin}/pricing?checkout=cancelled`,
        subject: { type: 'user', id: viewer.id },
        customerEmail: viewer.email ?? undefined,
        metadata: { plan: tier },
        idempotencyKey: `utopia:${viewer.id}:${tier}`,
      });

      if (error) throw error;
      const url = data?.checkoutSession?.url;
      if (!url) throw new Error('Stripe no devolvió una URL de checkout.');
      window.location.assign(url);
      return { success: true };
    } catch (err: unknown) {
      console.error('Upgrade subscription failed:', err);
      return { success: false, error: getErrorMessage(err, 'No se pudo iniciar el checkout.') };
    }
  };

  const cancelSubscription = async () => {
    if (!viewer.isAuthenticated || !viewer.id) {
      return { success: false, error: 'Inicia sesión para gestionar tu suscripción.' };
    }

    try {
      const payments = getPaymentClient();
      if (!payments?.createCustomerPortalSession) {
        return {
          success: false,
          error: 'El portal de pagos no está disponible en este SDK.',
        };
      }

      const { data, error } = await payments.createCustomerPortalSession('test', {
        subject: { type: 'user', id: viewer.id },
        returnUrl: `${window.location.origin}/pricing`,
      });
      if (error) throw error;
      if (data?.customerPortalSession?.url) {
        window.location.assign(data.customerPortalSession.url);
      }
      return { success: true };
    } catch (err: unknown) {
      console.error('Customer portal failed:', err);
      return { success: false, error: getErrorMessage(err, 'No se pudo abrir el portal de pagos.') };
    }
  };

  return {
    profile,
    loading,
    activePlan,
    canGenerate,
    canDownload,
    recordGeneration,
    recordDownload,
    upgradeSubscription,
    cancelSubscription,
    refreshProfile: fetchProfile,
  };
}
