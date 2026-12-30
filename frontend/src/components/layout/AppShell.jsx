import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/authState.js';
import Button from '../ui/Button.jsx';
import Modal from '../ui/Modal.jsx';
import Toast from '../ui/Toast.jsx';
import { Icon, Logo } from '../../features/landing/LandingPage.jsx';
import { planningDate, readPlan } from '../../features/dashboard/planner.js';

const links = [
  ['/dashboard', 'home', 'Overview'],
  ['/dashboard/quarters', 'grid', 'Quarter planner'],
  ['/dashboard/daily', 'check', 'Daily planner'],
  ['/dashboard/reports', 'chart', 'Progress reports'],
  ['/dashboard/reviews', 'review', 'Reviews'],
];

const utilityLinks = [['/dashboard/settings', 'settings', 'Settings & data']];

const pageNames = Object.fromEntries([...links, ...utilityLinks].map(([path, , label]) => [path, label]));

export default function AppShell() {
  const { signOut, user } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.localStorage.getItem('quarterpath.sidebar') === 'collapsed');
  const [accountOpen, setAccountOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskError, setTaskError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => { setMobileOpen(false); setAccountOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const closeTaskModal = useCallback(() => setTaskModalOpen(false), []);

  function toggleSidebar() {
    setSidebarCollapsed((collapsed) => {
      const next = !collapsed;
      window.localStorage.setItem('quarterpath.sidebar', next ? 'collapsed' : 'expanded');
      return next;
    });
  }

  function handleSignOut() {
    signOut();
    window.location.replace('/');
  }

  function createTask(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (!values.title.trim()) { setTaskError('Enter a task title.'); return; }
    if (!/^2027-\d{2}-\d{2}$/.test(values.date)) { setTaskError('Choose a date in 2027.'); return; }
    try {
      const plan = readPlan(window.localStorage, user);
      const task = { id: window.crypto.randomUUID(), title: values.title.trim(), date: values.date, category: values.category, priority: values.priority, status: values.status, completedOn: values.status === 'Completed' ? values.date : '', goal: '', notes: values.notes.trim() };
      window.localStorage.setItem(`quarterpath.planner.${user.id}`, JSON.stringify({ ...plan, tasks: [...plan.tasks, task] }));
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setTaskModalOpen(false);
      setTaskError('');
      setToast('Task scheduled.');
    } catch { setTaskError('Unable to save in this browser. Please try again.'); }
  }

  function renderLinks(items) {
    return items.map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/dashboard'} aria-label={sidebarCollapsed ? label : undefined} data-tooltip={sidebarCollapsed ? label : undefined}><span aria-hidden="true"><Icon name={icon}/></span><b>{label}</b></NavLink>);
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'app-shell--collapsed' : ''}`}>
      <aside className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`} aria-label="Application sidebar">
        <div className="brand"><span><Logo light/></span><div className="brand-copy"><strong>QuarterPath</strong><small>2027 Planner</small></div><button className="sidebar-toggle" type="button" onClick={toggleSidebar} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{sidebarCollapsed ? '›' : '‹'}</button><button className="sidebar-close" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation">×</button></div>
        <p className="nav-caption">Workspace</p><nav aria-label="Workspace navigation">{renderLinks(links)}</nav>
        <p className="nav-caption">Application</p><nav aria-label="Application navigation">{renderLinks(utilityLinks)}</nav>
        <div className="sidebar-bottom">
          <div className="year-card"><small>Yearly progress</small><strong>2027</strong><div className="side-progress"><span /></div><span>Your year, one day at a time.</span></div>
          <div className="sidebar-profile" title={sidebarCollapsed ? user?.name : undefined}><span>{user?.name?.charAt(0).toUpperCase()}</span><div><strong>{user?.name}</strong><small>{user?.demo ? 'Demo workspace' : 'Personal workspace'}</small></div></div>
        </div>
      </aside>
      {mobileOpen && <button className="nav-overlay" type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <main className="app-main">
        <header className="topbar">
          <div className="breadcrumb"><button className="mobile-menu" type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation">☰</button><span>2027 Workspace</span><i>›</i><strong>{pageNames[location.pathname] || 'Overview'}</strong></div>
          <div className="top-actions"><span className={`workspace-mode ${user?.demo ? 'workspace-mode--demo' : ''}`}>● {user?.demo ? 'Sample scenario' : 'Personal workspace'}</span><Button className="new-task-button" onClick={() => setTaskModalOpen(true)}>＋ New task</Button><div className="account-menu"><button type="button" className="account-trigger" onClick={() => setAccountOpen((open) => !open)} aria-expanded={accountOpen}><span>{user?.name?.charAt(0).toUpperCase()}</span><b>{user?.name}</b><i>⌄</i></button>{accountOpen && <div className="account-popover"><strong>{user?.name}</strong><small>{user?.email}</small><hr /><button type="button" onClick={handleSignOut}>↪ Log out</button></div>}</div></div>
        </header>
        <Outlet />
      </main>
      <Modal open={taskModalOpen} onClose={closeTaskModal} title="Schedule a task"><form className="ui-form" onSubmit={createTask}><label>Task title<input name="title" autoFocus maxLength="160" required placeholder="What needs to be done?" /></label><label>Scheduled date<input name="date" type="date" min="2027-01-01" max="2027-12-31" defaultValue={planningDate(user?.demo)} required /></label><label>Life area<select name="category" defaultValue="Personal"><option>Career</option><option>Health</option><option>Personal</option><option>Family</option><option>Finance</option><option>Relationships</option><option>Learning</option></select></label><div className="task-form-row"><label>Priority<select name="priority" defaultValue="Medium"><option>Low</option><option>Medium</option><option>High</option></select></label><label>Status<select name="status" defaultValue="Planned"><option>Planned</option><option>In progress</option><option>Completed</option></select></label></div><label>Notes<textarea name="notes" rows="3" maxLength="2000" placeholder="Details or expected result" /></label>{taskError && <p role="alert">{taskError}</p>}<div className="ui-form__actions"><Button variant="secondary" type="button" onClick={closeTaskModal}>Cancel</Button><Button type="submit">Create task</Button></div></form></Modal>
      <Toast message={toast} />
    </div>
  );
}
