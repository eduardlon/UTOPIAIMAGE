import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthGuard } from './components/auth/AuthGuard';
import { AuthModalProvider } from './components/auth/AuthModal';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { PublicLayout } from './components/layout/PublicLayout';
import { ResetPasswordForm } from './components/reset-password-form';
import { exchangeAuthCode } from './lib/auth';
import { useAuth } from './lib/auth-context';
import { GalleryPage } from './pages/GalleryPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { PricingPage } from './pages/PricingPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { RestorePage } from './pages/RestorePage';

function AuthCallbackPage() {
  const navigate = useNavigate();
  const { viewer, isLoading, refreshViewer } = useAuth();
  const [error, setError] = useState('');
  const exchangeStarted = useRef(false);

  useEffect(() => {
    if (viewer.isAuthenticated) {
      window.location.replace('/dashboard');
    }
  }, [viewer.isAuthenticated]);

  useEffect(() => {
    if (isLoading || exchangeStarted.current) return;

    const url = new URL(window.location.href);
    const code = url.searchParams.get('insforge_code');

    if (!code) {
      if (!viewer.isAuthenticated) navigate('/auth/sign-in', { replace: true });
      return;
    }

    exchangeStarted.current = true;

    void (async () => {
      const result = await exchangeAuthCode(code);

      if (result.success) {
        await refreshViewer();
        window.location.replace('/dashboard');
        return;
      }

      setError(result.error);
    })();
  }, [isLoading, navigate, refreshViewer, viewer.isAuthenticated]);

  if (error) {
    return (
      <div className="auth-page">
        <div className="auth-card text-center">
          <h1 className="text-xl font-bold mb-2">Error de autenticación</h1>
          <p className="text-sm mb-6 text-slate-600">{error}</p>
          <Link to="/auth/sign-in" className="auth-inline-link">
            Volver a iniciar sesión
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin" />
    </div>
  );
}

function ResetPasswordPage() {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <ResetPasswordForm />
        <p className="auth-footer mt-6">
          <Link to="/auth/sign-in">Volver a iniciar sesión</Link>
        </p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthModalProvider>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/pricing" element={<PricingPage />} />
        </Route>

        <Route path="/auth/sign-in" element={<LoginPage />} />
        <Route path="/auth/sign-up" element={<RegisterPage />} />
        <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />

        <Route element={<AuthGuard />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<RestorePage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route path="/protected" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthModalProvider>
  );
}
