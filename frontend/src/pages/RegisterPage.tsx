import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SignUpForm } from '../components/sign-up-form';
import { useAuth } from '../lib/auth-context';

export function RegisterPage() {
  const { viewer, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && viewer.isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isLoading, viewer.isAuthenticated, navigate]);

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="register-title">
        <div className="auth-stack">
          <div className="auth-header">
            <h1 id="register-title">Crear cuenta</h1>
            <p>Usa un correo válido o continúa con Google.</p>
          </div>

          <SignUpForm providers={['google']} />

          <p className="auth-footer">
            ¿Ya tienes cuenta? <Link to="/auth/sign-in">Iniciar sesión</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
