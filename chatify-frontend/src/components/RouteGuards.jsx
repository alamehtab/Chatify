import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import Logo from './ui/Logo';
import Spinner from './ui/Spinner';

export function FullScreenLoader() {
  return (
    <div className="flex h-screen-safe flex-col items-center justify-center gap-6 bg-slate-50 dark:bg-slate-950">
      <Logo />
      <Spinner />
    </div>
  );
}

export function ProtectedRoute() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === 'loading') return <FullScreenLoader />;
  if (status !== 'authed') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

export function GuestRoute() {
  const status = useAuthStore((s) => s.status);
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'authed') return <Navigate to="/" replace />;
  return <Outlet />;
}
