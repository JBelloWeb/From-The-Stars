import { Navigate, Outlet, useLocation } from 'react-router';
import { StarrySky } from '@/components/StarrySky';
import { useSession } from './useSession';

/** Guard de rutas: sin sesión → /entrar. */
export function RequireSession() {
  const { session, loading } = useSession();
  const location = useLocation();

  if (loading) {
    return (
      <div className="relative min-h-dvh" aria-busy="true">
        <StarrySky />
        <p className="sr-only" role="status">
          Abriendo el escritorio…
        </p>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
