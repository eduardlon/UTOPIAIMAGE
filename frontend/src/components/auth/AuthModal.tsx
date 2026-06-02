import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { SignInForm } from '../sign-in-form';
import { SignUpForm } from '../sign-up-form';
import { useAuth } from '../../lib/auth-context';

type AuthMode = 'sign-in' | 'sign-up';

type AuthModalContextValue = {
  openSignIn: () => void;
  openSignUp: () => void;
  closeAuth: () => void;
};

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

function getAuthMode(value: string | null): AuthMode | null {
  if (value === 'sign-in' || value === 'sign-up') return value;
  return null;
}

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const { viewer } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<AuthMode | null>(() => getAuthMode(searchParams.get('auth')));
  const nextParam = searchParams.get('next');
  const nextPath = nextParam?.startsWith('/') ? nextParam : '/dashboard';

  useEffect(() => {
    setMode(getAuthMode(searchParams.get('auth')));
  }, [searchParams]);

  useEffect(() => {
    if (viewer.isAuthenticated && mode) {
      setMode(null);
    }
  }, [mode, viewer.isAuthenticated]);

  const openAuth = useCallback((nextMode: AuthMode) => {
    const params = new URLSearchParams(searchParams);
    params.set('auth', nextMode);
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: false });
    setMode(nextMode);
  }, [location.pathname, navigate, searchParams]);

  const closeAuth = useCallback(() => {
    const params = new URLSearchParams(searchParams);
    params.delete('auth');
    params.delete('next');
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
    setMode(null);
  }, [location.pathname, navigate, searchParams]);

  useEffect(() => {
    if (!mode) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAuth();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [closeAuth, mode]);

  const value = useMemo(
    () => ({
      openSignIn: () => openAuth('sign-in'),
      openSignUp: () => openAuth('sign-up'),
      closeAuth,
    }),
    [closeAuth, openAuth],
  );

  return (
    <AuthModalContext.Provider value={value}>
      {children}
      {mode ? (
        <div className="auth-modal-backdrop" role="presentation" onMouseDown={closeAuth}>
          <section
            className="auth-modal auth-card"
            aria-modal="true"
            role="dialog"
            aria-labelledby="auth-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" className="auth-modal__close" onClick={closeAuth} aria-label="Cerrar">
              <X className="h-4 w-4" />
            </button>

            {mode === 'sign-in' ? (
              <div className="auth-stack">
                <div className="auth-header">
                  <h1 id="auth-modal-title">Iniciar sesión</h1>
                  <p>Accede con tu correo, contraseña o Google.</p>
                </div>
                <SignInForm providers={['google']} onSuccess={closeAuth} successRedirectTo={nextPath} />
                <p className="auth-footer">
                  ¿No tienes cuenta?{' '}
                  <button type="button" className="auth-inline-button" onClick={() => openAuth('sign-up')}>
                    Crear cuenta
                  </button>
                </p>
              </div>
            ) : (
              <div className="auth-stack">
                <div className="auth-header">
                  <h1 id="auth-modal-title">Crear cuenta</h1>
                  <p>Regístrate con correo o continúa con Google.</p>
                </div>
                <SignUpForm providers={['google']} onSuccess={closeAuth} successRedirectTo={nextPath} />
                <p className="auth-footer">
                  ¿Ya tienes cuenta?{' '}
                  <button type="button" className="auth-inline-button" onClick={() => openAuth('sign-in')}>
                    Iniciar sesión
                  </button>
                </p>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const context = useContext(AuthModalContext);
  if (!context) throw new Error('useAuthModal must be used within AuthModalProvider.');
  return context;
}
