import { Link } from 'react-router-dom';
import { ArrowRight, Check, ImagePlus, Shield, Video } from 'lucide-react';
import { useAuthModal } from '../components/auth/AuthModal';
import { ImageComparison } from '../components/ui/image-comparison';
import { SUBSCRIPTION_PLANS } from '../lib/constants';
import { useAuth } from '../lib/auth-context';

export function LandingPage() {
  const { viewer } = useAuth();
  const { openSignUp } = useAuthModal();
  const sampleOriginal = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=900&auto=format&fit=crop&q=12&blur=20';
  const sampleRestored = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=900&auto=format&fit=crop&q=82';

  const primaryCta = viewer.isAuthenticated ? (
    <Link to="/dashboard" className="btn-primary">
      Abrir estudio
      <ArrowRight className="h-4 w-4" />
    </Link>
  ) : (
    <button type="button" className="btn-primary" onClick={openSignUp}>
      Crear cuenta
      <ArrowRight className="h-4 w-4" />
    </button>
  );

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary">
      <section className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-6 py-16 md:py-20 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="flex flex-col gap-6">
          <h1 className="max-w-3xl text-5xl font-extrabold leading-[1.05] text-white md:text-6xl">
            Restaura fotos antiguas con control y privacidad.
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-slate-400">
            Sube una imagen, elige restauración fiel o edición creativa y guarda los resultados en tu cuenta.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            {primaryCta}
            <Link to="/pricing" className="btn-secondary">
              Ver planes
            </Link>
          </div>
        </div>

        <div className="glass-panel rounded-xl border border-white/10 p-3">
          <ImageComparison original={sampleOriginal} restored={sampleRestored} />
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-4 px-6 py-12 md:grid-cols-3">
        {[
          {
            icon: ImagePlus,
            title: 'Restauración fiel',
            text: 'Reduce ruido, recupera detalle y conserva identidad, fondo y composición.',
          },
          {
            icon: Video,
            title: 'Video LTX',
            text: 'Anima imágenes con LTX-2.3 cuando tu plan incluye video.',
          },
          {
            icon: Shield,
            title: 'Galería privada',
            text: 'Cada usuario ve solo sus archivos, resultados y descargas.',
          },
        ].map((feature) => (
          <div key={feature.title} className="glass-panel rounded-xl border border-white/10 p-6">
            <feature.icon className="mb-4 h-6 w-6 text-cyan-300" />
            <h3 className="text-lg font-bold text-white">{feature.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{feature.text}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 py-12">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {SUBSCRIPTION_PLANS.map((plan) => (
            <div key={plan.id} className="glass-panel flex flex-col gap-4 rounded-xl border border-white/10 p-5">
              <div>
                <h3 className="font-bold text-white">{plan.name}</h3>
                <p className="mt-1 text-sm text-slate-400">{plan.priceFormatted}</p>
              </div>
              <ul className="flex flex-1 flex-col gap-2">
                {plan.features.slice(0, 3).map((feature) => (
                  <li key={feature} className="flex gap-2 text-xs text-slate-300">
                    <Check className="h-4 w-4 shrink-0 text-cyan-300" />
                    {feature}
                  </li>
                ))}
              </ul>
              {viewer.isAuthenticated ? (
                <Link to="/pricing" className={plan.id === 'free' ? 'btn-secondary' : 'btn-primary'}>
                  {plan.id === 'free' ? 'Empezar' : 'Ver plan'}
                </Link>
              ) : (
                <button type="button" onClick={openSignUp} className={plan.id === 'free' ? 'btn-secondary' : 'btn-primary'}>
                  {plan.id === 'free' ? 'Empezar' : 'Ver plan'}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
