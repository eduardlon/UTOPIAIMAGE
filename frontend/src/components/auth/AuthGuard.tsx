import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/auth-context';

export function AuthGuard() {
  const { viewer, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-300 border-t-transparent" />
      </div>
    );
  }

  if (!viewer.isAuthenticated) {
    return <Navigate to={`/?auth=sign-in&next=${encodeURIComponent(location.pathname)}`} replace />;
  }

  return <Outlet />;
}
