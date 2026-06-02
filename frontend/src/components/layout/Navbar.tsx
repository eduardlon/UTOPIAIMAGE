import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ImagePlus, LogOut, Menu, User, X } from 'lucide-react';
import { useAuthModal } from '../auth/AuthModal';
import { ThemeToggle } from '../theme-toggle';
import { useSubscription } from '../../hooks/useSubscription';
import { useAuth } from '../../lib/auth-context';

export function Navbar() {
  const { viewer, signOut } = useAuth();
  const { openSignIn, openSignUp } = useAuthModal();
  const { activePlan } = useSubscription();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path;
  const itemClass = (path: string) =>
    `px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
      isActive(path) ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
    }`;

  const openMobileSignIn = () => {
    setMobileMenuOpen(false);
    openSignIn();
  };

  const openMobileSignUp = () => {
    setMobileMenuOpen(false);
    openSignUp();
  };

  const links = (
    <>
      <Link to="/" className={itemClass('/')} onClick={() => setMobileMenuOpen(false)}>
        Inicio
      </Link>
      {viewer.isAuthenticated && (
        <>
          <Link to="/dashboard" className={itemClass('/dashboard')} onClick={() => setMobileMenuOpen(false)}>
            Restaurar
          </Link>
          <Link to="/gallery" className={itemClass('/gallery')} onClick={() => setMobileMenuOpen(false)}>
            Galería
          </Link>
        </>
      )}
      <Link to="/pricing" className={itemClass('/pricing')} onClick={() => setMobileMenuOpen(false)}>
        Precios
      </Link>
    </>
  );

  return (
    <nav className="sticky top-0 z-50 border-b border-white/10 bg-bg-primary/95 px-6 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 font-extrabold text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-300 text-slate-950">
            <ImagePlus className="h-5 w-5" />
          </span>
          Utopia
        </Link>

        <div className="hidden items-center gap-1 md:flex">{links}</div>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          {viewer.isAuthenticated ? (
            <>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-slate-300">
                {activePlan.name}
              </span>
              <Link to="/profile" className="flex items-center gap-2 text-slate-300 hover:text-white">
                <User className="h-4 w-4" />
                <span className="max-w-[150px] truncate text-sm">{viewer.name || viewer.email}</span>
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.04] hover:text-white"
                aria-label="Cerrar sesión"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn-secondary" onClick={openSignIn}>
                Iniciar sesión
              </button>
              <button type="button" className="btn-primary" onClick={openSignUp}>
                Crear cuenta
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((open) => !open)}
          className="rounded-lg border border-white/10 p-2 text-slate-300 md:hidden"
          aria-label="Abrir menú"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="mx-auto flex max-w-7xl flex-col gap-2 pb-2 pt-4 md:hidden">
          {links}
          <div className="my-2 h-px bg-white/10" />
          <div className="px-3 py-2">
            <ThemeToggle />
          </div>
          {viewer.isAuthenticated ? (
            <>
              <Link to="/profile" className={itemClass('/profile')} onClick={() => setMobileMenuOpen(false)}>
                Perfil
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signOut();
                }}
                className="rounded-lg px-3 py-2 text-left text-sm font-semibold text-rose-300 hover:bg-white/[0.04]"
              >
                Cerrar sesión
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn-secondary" onClick={openMobileSignIn}>
                Iniciar sesión
              </button>
              <button type="button" className="btn-primary" onClick={openMobileSignUp}>
                Crear cuenta
              </button>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
