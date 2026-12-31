import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';
import DashboardPage from '../features/dashboard/DashboardPage';
import LandingPage from '../features/landing/LandingPage';
import AuthPage from '../features/auth/AuthPage';
import ProtectedRoute from '../features/auth/ProtectedRoute';
import QuarterPage from '../features/quarters/QuarterPage';
import DailyPage from '../features/daily/DailyPage';
import MonthlyPage from '../features/monthly/MonthlyPage';
import ReportPage from '../features/reports/ReportPage';
import ReviewPage from '../features/reviews/ReviewPage';
import SettingsPage from '../features/settings/SettingsPage';

export default function App() {
  return (
    <Routes>
      <Route index element={<LandingPage />} />
      <Route path="login" element={<AuthPage mode="login" />} />
      <Route path="signup" element={<AuthPage mode="signup" />} />
      <Route element={<ProtectedRoute />}>
        <Route path="dashboard" element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="quarters" element={<QuarterPage />} />
          <Route path="monthly" element={<MonthlyPage />} />
          <Route path="daily" element={<DailyPage />} />
          <Route path="reports" element={<ReportPage />} />
          <Route path="reviews" element={<ReviewPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
