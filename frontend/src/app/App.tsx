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
import { useLocation } from 'react-router-dom';
import { restoreSession, signOut } from '../features/auth/auth.thunks';
import { useAppDispatch, useAppSelector } from './hooks';
import { Logo } from '../features/landing/LandingPage';
import './transitions.scss';

export default function App() {
  const { pathname } = useLocation();
  const dispatch = useAppDispatch();
  const { user, ready, status, issue } = useAppSelector((state) => state.auth);
  const planner = useAppSelector((state) => state.planner);
  const opening =
    !!user &&
    !user.demo &&
    !planner.plan &&
    planner.status === 'loading' &&
    planner.ownerId === user.id &&
    pathname !== '/';
  const pending = status === 'loading' || opening;
  const message = opening
    ? 'Opening your planner…'
    : !ready
      ? 'Checking your session…'
      : pathname === '/signup'
        ? 'Creating your account…'
        : 'Signing you in…';
  return (
    <>
      {pending && (
        <div className="workspace-loader" role="status" aria-live="polite" aria-atomic="true">
          <div className="workspace-loader__content">
            <Logo />
            <strong>QuarterPath</strong>
            <span>{message}</span>
          </div>
        </div>
      )}
      <div
        className="route-content"
        ref={(node) => {
          if (node) node.inert = pending;
        }}
        aria-busy={pending}
      >
        {issue && !user && !pending && (
          <aside className="session-notice" role="alert">
            {issue === 'restore' ? (
              <>
                Couldn’t restore your session. Retry or sign in again.{' '}
                <button type="button" onClick={() => dispatch(restoreSession())}>
                  Retry session
                </button>
              </>
            ) : issue === 'logout' ? (
              <>
                Signed out on this device. Server logout could not be confirmed.{' '}
                <button type="button" onClick={() => dispatch(signOut(null))}>
                  Retry server logout
                </button>
              </>
            ) : (
              'Your session expired. Please sign in again.'
            )}
          </aside>
        )}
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
      </div>
    </>
  );
}
