import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '../components/layout/AppShell.jsx';
import PlaceholderPage from '../components/layout/PlaceholderPage.jsx';
import DashboardPage from '../features/dashboard/DashboardPage.jsx';
import LandingPage from '../features/landing/LandingPage.jsx';
import AuthPage from '../features/auth/AuthPage.jsx';
import ProtectedRoute from '../features/auth/ProtectedRoute.jsx';

const routes = [
  ['quarters', 'Quarter plans'],
  ['daily', 'Daily planner'],
  ['reviews', 'Reviews'],
  ['reports', 'Reports'],
  ['settings', 'Settings'],
];

export default function App() {
  return (
    <Routes>
      <Route index element={<LandingPage />} />
      <Route path="login" element={<AuthPage mode="login" />} />
      <Route path="signup" element={<AuthPage mode="signup" />} />
      <Route element={<ProtectedRoute />}>
        <Route path="dashboard" element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          {routes.map(([path, title]) => (
            <Route key={path} path={path} element={<PlaceholderPage title={title} />} />
          ))}
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
