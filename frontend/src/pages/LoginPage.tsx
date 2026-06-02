import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SignInForm } from '../components/sign-in-form';
import { useAuth } from '../lib/auth-context';

export function LoginPage() {
  const { viewer, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && viewer.isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isLoading, viewer.isAuthenticated, navigate]);

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-stack">
          <div className="auth-header">
            <h1 id="login-title">Iniciar sesión</h1>
            <p>Accede con tu correo, contraseña o Google.</p>
          </div>

          <SignInForm providers={['google']} />

          <p className="auth-footer">
            ¿No tienes cuenta? <Link to="/auth/sign-up">Crear cuenta</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
