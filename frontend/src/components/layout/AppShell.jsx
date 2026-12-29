import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/authState.js';
import Button from '../ui/Button.jsx';
import Modal from '../ui/Modal.jsx';
import Toast from '../ui/Toast.jsx';

const links = [
  ['/dashboard', '⌂', 'Overview'],
  ['/dashboard/quarters', '▤', 'Quarter planner'],
  ['/dashboard/daily', '▦', 'Calendar & daily board'],
  ['/dashboard/reports', '▥', 'Analytics & reports'],
  ['/dashboard/reviews', '✎', 'Review & reflect'],
];

const utilityLinks = [['/dashboard/settings', '⚙', 'Settings & data']];

const pageNames = Object.fromEntries([...links, ...utilityLinks].map(([path, , label]) => [path, label]));

export default function AppShell() {
  const { signOut, user } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.localStorage.getItem('quarterpath.sidebar') === 'collapsed');
  const [accountOpen, setAccountOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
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

  function renderLinks(items) {
    return items.map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/dashboard'} aria-label={sidebarCollapsed ? label : undefined} data-tooltip={sidebarCollapsed ? label : undefined}><span aria-hidden="true">{icon}</span><b>{label}</b></NavLink>);
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'app-shell--collapsed' : ''}`}>
      <aside className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`} aria-label="Application sidebar">
        <div className="brand"><span>◈</span><div className="brand-copy"><strong>QuarterPath</strong><small>Plan. Execute. Reflect.</small></div><button className="sidebar-toggle" type="button" onClick={toggleSidebar} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{sidebarCollapsed ? '›' : '‹'}</button><button className="sidebar-close" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation">×</button></div>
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
      <Modal open={taskModalOpen} onClose={closeTaskModal} title="Create a new task"><div className="ui-form"><label>Task title<input autoFocus placeholder="What needs to be done?" /></label><label>Scheduled date<input type="date" defaultValue="2027-01-01" /></label><div className="ui-form__actions"><Button variant="secondary" type="button" onClick={closeTaskModal}>Cancel</Button><Button type="button" onClick={() => { closeTaskModal(); setToast('Task form is ready for the Daily Planner stage.'); }}>Continue</Button></div></div></Modal>
      <Toast message={toast} />
    </div>
  );
}
