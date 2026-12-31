import { errorMessage } from '../../lib/errors';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useRequiredUser } from '../../features/auth/authState.js';
import Button from '../ui/Button';
import Toast from '../ui/Toast';
import { Icon, Logo } from '../../features/landing/LandingPage';
import { planningDate, readPlan, yearlyStatistics } from '../../features/dashboard/planner.js';
import { updatePlan } from '../../features/quarters/quarterPlan.js';
import { usePlanState } from '../../features/planner/usePlanState';
import type { Goal, Task } from '../../features/planner/planner.types';
import TaskEditorModal from '../../features/daily/TaskEditorModal';

const links: [string, string, string][] = [
  ['/dashboard', 'home', 'Overview'],
  ['/dashboard/quarters', 'grid', 'Quarter planner'],
  ['/dashboard/monthly', 'calendar', 'Monthly planner'],
  ['/dashboard/daily', 'check', 'Daily planner'],
  ['/dashboard/reports', 'chart', 'Progress reports'],
  ['/dashboard/reviews', 'review', 'Reviews'],
];

const utilityLinks: [string, string, string][] = [
  ['/dashboard/settings', 'settings', 'Settings & data'],
];

const pageNames = Object.fromEntries(
  [...links, ...utilityLinks].map(([path, , label]) => [path, label]),
);

export default function AppShell() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const user = useRequiredUser();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => window.localStorage.getItem('quarterpath.sidebar') === 'collapsed',
  );
  const [accountOpen, setAccountOpen] = useState(false);
  const [loadedPlan] = useState(() => {
    try {
      return { plan: readPlan(window.localStorage, user) };
    } catch (error) {
      return { error: errorMessage(error) };
    }
  });
  const [plan, setPlan] = usePlanState(loadedPlan.plan ?? null, user);
  const [planError, setPlanError] = useState(loadedPlan.error || '');
  const [taskEditor, setTaskEditor] = useState<Task | null>(null);
  const [taskGoals, setTaskGoals] = useState<Goal[]>([]);
  const [taskError, setTaskError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const refreshPlan = () => {
      try {
        setPlan(readPlan(window.localStorage, user));
        setPlanError('');
      } catch (error) {
        setPlan(null);
        setPlanError(errorMessage(error));
      }
    };
    window.addEventListener('quarterpath:plan-updated', refreshPlan);
    window.addEventListener('storage', refreshPlan);
    return () => {
      window.removeEventListener('quarterpath:plan-updated', refreshPlan);
      window.removeEventListener('storage', refreshPlan);
    };
  }, [user, setPlan]);

  const yearly = plan
    ? yearlyStatistics(plan)
    : { total: 0, completed: 0, outstanding: 0, rate: 0 };
  const yearlyProgressText = planError
    ? `Yearly progress unavailable: ${planError}`
    : yearly.total
      ? `${yearly.completed} of ${yearly.total} scheduled tasks completed`
      : 'No tasks scheduled yet.';

  const closeTaskModal = useCallback(() => {
    setTaskEditor(null);
    setTaskError('');
  }, []);

  function toggleSidebar() {
    setSidebarCollapsed((collapsed) => {
      const next = !collapsed;
      window.localStorage.setItem('quarterpath.sidebar', next ? 'collapsed' : 'expanded');
      return next;
    });
  }

  function handleSignOut() {
    signOut();
    navigate('/', { replace: true });
  }

  function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (!values.title.trim()) {
      setTaskError('Enter a task title.');
      return;
    }
    if (!isValidPlannerDate(values.date)) {
      setTaskError('Choose a valid date in 2027.');
      return;
    }
    if (values.completedOn && !isValidPlannerDate(values.completedOn)) {
      setTaskError('Choose a valid completion date in 2027.');
      return;
    }
    const goal = taskGoals.find((item) => item.id === values.goal);
    if (goal && goal.q !== Math.ceil(Number(values.date.slice(5, 7)) / 3)) {
      setTaskError('Choose a goal from the same quarter as the task date.');
      return;
    }
    try {
      updatePlan(window.localStorage, user, (plan) => {
        const task = {
          id: window.crypto.randomUUID(),
          title: values.title.trim(),
          date: values.date,
          category: values.category,
          priority: values.priority,
          status: values.status,
          completedOn: values.status === 'Completed' ? values.completedOn || values.date : '',
          goal: values.goal,
          notes: values.notes.trim(),
        };
        return { ...plan, tasks: [...plan.tasks, task] };
      });
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setTaskEditor(null);
      setTaskError('');
      setToast('Task scheduled.');
    } catch {
      setTaskError('Unable to save in this browser. Please try again.');
    }
  }

  function openTaskModal() {
    const date = planningDate(user?.demo);
    try {
      setTaskGoals(readPlan(window.localStorage, user).goals);
      setTaskError('');
    } catch {
      setTaskGoals([]);
      setTaskError('Saved planner data could not be read. Your data has not been changed.');
    }
    setTaskEditor({
      id: '',
      title: '',
      date,
      category: 'Personal',
      goal: '',
      priority: 'Medium',
      status: 'Planned',
      completedOn: '',
      notes: '',
    });
  }

  function renderLinks(items: [string, string, string][]) {
    return items.map(([to, icon, label]) => (
      <NavLink
        key={to}
        to={to}
        end={to === '/dashboard'}
        aria-label={sidebarCollapsed ? label : undefined}
        data-tooltip={sidebarCollapsed ? label : undefined}
      >
        <span aria-hidden="true">
          <Icon name={icon} />
        </span>
        <b>{label}</b>
      </NavLink>
    ));
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'app-shell--collapsed' : ''}`}>
      <aside
        className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`}
        aria-label="Application sidebar"
      >
        <div className="brand">
          <span>
            <Logo light />
          </span>
          <div className="brand-copy">
            <strong>QuarterPath</strong>
            <small>2027 Planner</small>
          </div>
          <button
            className="sidebar-toggle"
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? '›' : '‹'}
          </button>
          <button
            className="sidebar-close"
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            ×
          </button>
        </div>
        <p className="nav-caption">Workspace</p>
        <nav aria-label="Workspace navigation">{renderLinks(links)}</nav>
        <p className="nav-caption">Application</p>
        <nav aria-label="Application navigation">{renderLinks(utilityLinks)}</nav>
        <div className="sidebar-bottom">
          <div className="year-card">
            <small>Yearly progress</small>
            <strong>2027</strong>
            <div
              className="side-progress"
              role="progressbar"
              aria-label="Yearly task completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={yearly.rate}
              aria-valuetext={yearlyProgressText}
            >
              <span style={{ width: `${yearly.rate}%` }} />
            </div>
            <span role={planError ? 'alert' : undefined}>{yearlyProgressText}</span>
          </div>
          <div className="sidebar-profile" title={sidebarCollapsed ? user?.name : undefined}>
            <span>{user?.name?.charAt(0).toUpperCase()}</span>
            <div>
              <strong>{user?.name}</strong>
              <small>{user?.demo ? 'Demo workspace' : 'Personal workspace'}</small>
            </div>
          </div>
        </div>
      </aside>
      {mobileOpen && (
        <button
          className="nav-overlay"
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <main className="app-main">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu"
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              ☰
            </button>
            <span>2027 Workspace</span>
            <i>›</i>
            <strong>{pageNames[location.pathname] || 'Overview'}</strong>
          </div>
          <div className="top-actions">
            <span className={`workspace-mode ${user?.demo ? 'workspace-mode--demo' : ''}`}>
              ● {user?.demo ? 'Sample scenario' : 'Personal workspace'}
            </span>
            <Button className="new-task-button" onClick={openTaskModal}>
              ＋ New task
            </Button>
            <div className="account-menu">
              <button
                type="button"
                className="account-trigger"
                onClick={() => setAccountOpen((open) => !open)}
                aria-expanded={accountOpen}
              >
                <span>{user?.name?.charAt(0).toUpperCase()}</span>
                <b>{user?.name}</b>
                <i className="account-chevron" aria-hidden="true">
                  ⌄
                </i>
              </button>
              {accountOpen && (
                <div className="account-popover">
                  <strong>{user?.name}</strong>
                  <small>{user?.email}</small>
                  <hr />
                  <button type="button" onClick={handleSignOut}>
                    ↪ Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <Outlet />
      </main>
      <TaskEditorModal
        date={planningDate(user?.demo)}
        error={taskError}
        goals={taskGoals}
        onChange={setTaskEditor}
        onClose={closeTaskModal}
        onSave={createTask}
        task={taskEditor}
      />
      <Toast message={toast} />
    </div>
  );
}

function isValidPlannerDate(value: string) {
  if (!/^2027-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00`);
  return (
    date.getFullYear() === 2027 &&
    date.getMonth() + 1 === Number(value.slice(5, 7)) &&
    date.getDate() === Number(value.slice(8, 10))
  );
}
