import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, Crown, Settings, Zap } from 'lucide-react';
import { useAuthModal } from '../components/auth/AuthModal';
import { useAuth } from '../lib/auth-context';
import { SUBSCRIPTION_PLANS } from '../lib/constants';
import { useSubscription } from '../hooks/useSubscription';

type PageMessage = { type: 'success' | 'error' | 'info'; text: string };

function getCheckoutMessage(searchParams: URLSearchParams): PageMessage | null {
  const checkout = searchParams.get('checkout');

  if (checkout === 'success') {
    return {
      type: 'success',
      text: 'Pago recibido. La suscripción se activará cuando Stripe confirme el evento.',
    };
  }

  if (checkout === 'cancelled') {
    return { type: 'info', text: 'Checkout cancelado. No se realizó ningún cambio.' };
  }

  return null;
}

export function PricingPage() {
  const { viewer } = useAuth();
  const { openSignUp } = useAuthModal();
  const { profile, activePlan, upgradeSubscription, cancelSubscription, loading } = useSubscription();
  const [searchParams] = useSearchParams();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<PageMessage | null>(null);
  const message = actionMessage ?? getCheckoutMessage(searchParams);

  const handleSubscribe = async (tier: 'basic' | 'pro' | 'premium') => {
    if (!viewer.isAuthenticated) return;
    setBusy(tier);
    setActionMessage(null);
    const result = await upgradeSubscription(tier);
    setBusy(null);
    if (!result.success) {
      setActionMessage({ type: 'error', text: result.error ?? 'No se pudo iniciar el checkout.' });
    }
  };

  const handlePortal = async () => {
    setBusy('portal');
    const result = await cancelSubscription();
    setBusy(null);
    if (!result.success) {
      setActionMessage({ type: 'error', text: result.error ?? 'No se pudo abrir el portal.' });
    }
  };

  return (
    <div className="min-h-screen bg-bg-primary">
      <div className="max-w-6xl mx-auto px-6 py-16 flex flex-col gap-10">
        <div className="flex flex-col gap-4">
          <h1 className="text-4xl md:text-5xl font-bold text-white">
            Planes en <span className="text-gradient">pesos colombianos</span>
          </h1>
          <p className="text-slate-400 text-lg max-w-2xl">
            Empieza gratis. Actualiza cuando necesites más generaciones, descargas o video LTX.
          </p>
          {viewer.isAuthenticated && profile && (
            <div className="flex flex-wrap gap-3 items-center text-sm text-slate-300">
              <span>
                Plan actual: <strong className="text-white">{activePlan.name}</strong>
              </span>
              {profile.subscription_expires_at && (
                <span>Expira {new Date(profile.subscription_expires_at).toLocaleDateString('es-CO')}</span>
              )}
              {activePlan.id !== 'free' && (
                <button
                  type="button"
                  disabled={busy === 'portal'}
                  onClick={() => void handlePortal()}
                  className="btn-secondary"
                >
                  <Settings className="w-4 h-4" />
                  {busy === 'portal' ? 'Abriendo...' : 'Gestionar pago'}
                </button>
              )}
            </div>
          )}
        </div>

        {message && (
          <div
            className={`max-w-2xl flex items-center gap-2 p-4 rounded-lg text-sm border ${
              message.type === 'success'
                ? 'status-success'
                : message.type === 'error'
                  ? 'status-error'
                  : 'border-white/10 bg-white/[0.04] text-slate-300'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const isCurrent = activePlan.id === plan.id;
            const isPaid = plan.id !== 'free';

            return (
              <div
                key={plan.id}
                className={`glass-panel p-6 rounded-xl border flex flex-col gap-5 relative ${
                  plan.id === 'pro' ? 'border-cyan-300/60' : 'border-white/10'
                } ${isCurrent ? 'ring-2 ring-cyan-300/40' : ''}`}
              >
                {plan.id === 'pro' && (
                  <div className="absolute -top-3 left-4 bg-cyan-300 text-slate-950 text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full flex items-center gap-1">
                    <Zap className="w-3 h-3" />
                    Recomendado
                  </div>
                )}
                {plan.id === 'premium' && (
                  <div className="absolute -top-3 left-4 bg-amber-300 text-slate-950 text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full flex items-center gap-1">
                    <Crown className="w-3 h-3" />
                    Video LTX
                  </div>
                )}

                <div>
                  <h3 className="text-white font-bold text-xl">{plan.name}</h3>
                  <p className="text-slate-400 text-sm mt-1 min-h-[44px]">{plan.description}</p>
                  <p className="text-white font-extrabold text-2xl mt-4">{plan.priceFormatted}</p>
                </div>

                <ul className="flex flex-col gap-2.5 flex-1">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2 text-sm text-slate-300">
                      <Check className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                      {feature}
                    </li>
                  ))}
                </ul>

                {viewer.isAuthenticated ? (
                  isCurrent ? (
                    <span className="btn-secondary w-full">Plan actual</span>
                  ) : isPaid ? (
                    <button
                      type="button"
                      disabled={loading || busy !== null}
                      onClick={() => void handleSubscribe(plan.id as 'basic' | 'pro' | 'premium')}
                      className="btn-primary w-full disabled:opacity-50"
                    >
                      {busy === plan.id ? 'Abriendo...' : plan.actionText}
                    </button>
                  ) : (
                    <span className="btn-secondary w-full">Incluido</span>
                  )
                ) : (
                  <button type="button" onClick={openSignUp} className={isPaid ? 'btn-primary w-full' : 'btn-secondary w-full'}>
                    Crear cuenta
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="glass-panel rounded-xl border border-white/10 overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.03]">
                <th className="text-left p-4 text-slate-400 font-medium">Característica</th>
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <th key={plan.id} className="p-4 text-white font-semibold text-center">
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-white/10">
                <td className="p-4 text-slate-300">Generaciones por día</td>
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <td key={plan.id} className="p-4 text-center text-white">
                    {plan.limits.generations >= 999999 ? 'Ilimitadas' : plan.limits.generations}
                  </td>
                ))}
              </tr>
              <tr className="border-b border-white/10">
                <td className="p-4 text-slate-300">Descargas por día</td>
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <td key={plan.id} className="p-4 text-center text-white">
                    {plan.limits.downloads >= 999999 ? 'Ilimitadas' : plan.limits.downloads}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-slate-300">Video LTX-2.3</td>
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <td key={plan.id} className="p-4 text-center">
                    {plan.limits.videoEnabled ? <Check className="w-5 h-5 text-cyan-300 mx-auto" /> : <span className="text-slate-600">No</span>}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
