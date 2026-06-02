import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Crown, LogOut, Mail, User } from 'lucide-react';
import { UsageTracker } from '../components/subscription/UsageTracker';
import { useSubscription } from '../hooks/useSubscription';
import { useAuth } from '../lib/auth-context';
import { getInsforgeClient } from '../lib/insforge';

export function ProfilePage() {
  const { viewer, signOut } = useAuth();
  const { profile, activePlan, refreshProfile } = useSubscription();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? viewer.name ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? viewer.name ?? '');
  }, [profile?.display_name, viewer.name]);

  const handleSave = async () => {
    if (!viewer.id) return;
    setSaving(true);
    setMessage(null);
    try {
      const insforge = getInsforgeClient();
      const { error } = await insforge.database
        .from('profiles')
        .update({ display_name: displayName.trim(), updated_at: new Date().toISOString() })
        .eq('id', viewer.id);

      if (error) throw error;
      setMessage('Perfil actualizado.');
      await refreshProfile();
    } catch {
      setMessage('No se pudo guardar el perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold text-white">
          Mi <span className="text-gradient">perfil</span>
        </h1>
        <p className="text-slate-400 mt-2">Cuenta, plan y uso diario.</p>
      </div>

      <div className="glass-panel p-8 rounded-xl border border-white/10 flex flex-col gap-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center overflow-hidden">
            {viewer.avatarUrl ? (
              <img src={viewer.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <User className="w-8 h-8 text-slate-500" />
            )}
          </div>
          <div>
            <p className="text-white font-semibold text-lg">{displayName || 'Usuario Utopia'}</p>
            <p className="text-slate-400 text-sm flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" />
              {viewer.email}
            </p>
            <span className="inline-flex items-center gap-1 mt-2 text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/5 text-slate-300 border border-white/10">
              <Crown className="w-3 h-3 text-amber-300" />
              {activePlan.name}
            </span>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex flex-col gap-4">
          <label className="text-sm text-slate-300 font-medium" htmlFor="display-name">
            Nombre para mostrar
          </label>
          <input
            id="display-name"
            type="text"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            className="w-full bg-slate-950/60 border border-white/10 rounded-lg px-4 py-3 text-white focus:border-cyan-300/70 focus:outline-none"
          />
          <button type="button" disabled={saving} onClick={() => void handleSave()} className="btn-primary self-start disabled:opacity-50">
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
          {message && <p className="text-sm text-cyan-200">{message}</p>}
        </div>
      </div>

      <UsageTracker />

      <div className="flex flex-wrap gap-3">
        <Link to="/pricing" className="btn-primary">
          <Camera className="w-4 h-4" />
          Gestionar plan
        </Link>
        <button type="button" onClick={() => void signOut()} className="btn-secondary text-rose-300">
          <LogOut className="w-4 h-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
