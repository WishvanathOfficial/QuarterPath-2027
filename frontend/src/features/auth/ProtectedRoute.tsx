import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './authState.js';

export default function ProtectedRoute() {
  const { ready, user } = useAuth();
  const location = useLocation();

  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
