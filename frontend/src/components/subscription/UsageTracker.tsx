import { Link } from 'react-router-dom';
import { Download, Info, Sparkles } from 'lucide-react';
import { useSubscription } from '../../hooks/useSubscription';

function Meter({ value, max, tone }: { value: number; max: number; tone: 'cyan' | 'amber' }) {
  const unlimited = max >= 999999;
  const percentage = unlimited ? 100 : Math.min(100, (value / max) * 100);
  const color = percentage >= 100 ? 'bg-rose-400' : percentage >= 80 ? 'bg-amber-300' : tone === 'cyan' ? 'bg-cyan-300' : 'bg-amber-300';

  return (
    <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-white/10">
      <div className={`h-full rounded-full transition-all duration-300 ${color}`} style={{ width: `${percentage}%` }} />
    </div>
  );
}

export function UsageTracker() {
  const { profile, activePlan } = useSubscription();
  if (!profile) return null;

  const maxGenerations = activePlan.limits.generations;
  const maxDownloads = activePlan.limits.downloads;
  const isFree = profile.subscription_tier === 'free';

  return (
    <aside className="glass-panel p-6 rounded-xl border border-white/10 flex flex-col gap-5">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <h3 className="text-white font-semibold">Uso diario</h3>
          <p className="text-xs text-slate-400 mt-1">Se reinicia cada día.</p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 bg-white/5 text-slate-300 border border-white/10 rounded-full">
          {activePlan.name}
        </span>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-sm">
            <span className="text-slate-300 flex items-center gap-1.5 font-medium">
              <Sparkles className="w-4 h-4 text-cyan-300" />
              Generaciones
            </span>
            <span className="text-white font-semibold">
              {profile.daily_generations_used} / {maxGenerations >= 999999 ? 'Ilimitadas' : maxGenerations}
            </span>
          </div>
          <Meter value={profile.daily_generations_used} max={maxGenerations} tone="cyan" />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-sm">
            <span className="text-slate-300 flex items-center gap-1.5 font-medium">
              <Download className="w-4 h-4 text-amber-300" />
              Descargas
            </span>
            <span className="text-white font-semibold">
              {profile.daily_downloads_used} / {maxDownloads >= 999999 ? 'Ilimitadas' : maxDownloads}
            </span>
          </div>
          <Meter value={profile.daily_downloads_used} max={maxDownloads} tone="amber" />
        </div>
      </div>

      {isFree && (
        <div className="bg-white/[0.04] p-4 rounded-lg border border-white/10 flex flex-col gap-3">
          <div className="flex gap-2">
            <Info className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-300 leading-relaxed">
              Gratis incluye 3 generaciones y 1 descarga al día.
            </p>
          </div>
          <Link to="/pricing" className="btn-primary text-xs">
            Ver planes
          </Link>
        </div>
      )}
    </aside>
  );
}
