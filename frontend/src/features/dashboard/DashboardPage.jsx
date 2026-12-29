import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/authState.js';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import ProgressBar from '../../components/ui/ProgressBar.jsx';

import EmptyState from '../../components/ui/EmptyState.jsx';
import { planningDate, quarters, ranges, readPlan, statistics } from './planner.js';

export default function DashboardPage() {
  const { user } = useAuth();
  return <Dashboard key={user.id} user={user} />;
}

function Dashboard({ user }) {
  const [loaded] = useState(() => { try { return { plan: readPlan(window.localStorage, user) }; } catch (error) { return { error: error.message }; } });
  const [plan, setPlan] = useState(loaded.plan);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(loaded.plan?.vision || '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  if (!plan) return <section className="page"><h1>Dashboard unavailable</h1><p role="alert">{loaded.error}</p><Button onClick={() => window.location.reload()}>Retry</Button></section>;
  const date = planningDate(user.demo);
  const quarter = Math.floor((Number(date.slice(5, 7)) - 1) / 3);
  const quarterTasks = plan.tasks.filter((task) => task.date.startsWith('2027-') && Math.floor((Number(task.date.slice(5, 7)) - 1) / 3) === quarter);
  const summary = statistics(quarterTasks);
  const today = plan.tasks.filter((task) => task.date === date);
  function saveVision(event) {
    event.preventDefault();
    setError('');
    if (!draft.trim()) { setError('Please describe what matters to you this year.'); return; }
    const next = { ...plan, vision: draft.trim() };
    try { window.localStorage.setItem(`quarterpath.planner.${user.id}`, JSON.stringify(next)); setPlan(next); setEditing(false); setMessage('Annual vision saved.'); }
    catch { setError('Unable to save in this browser. Your draft is still here; please try again.'); }
  }
  return (
    <section className="page">
      <p className="eyebrow">Your 2027 workspace</p>
      <h1>Good day, {user.name?.split(' ')[0] || 'there'}.</h1>
      <p className="lede">{user.demo ? 'Explore an illustrative plan, one purposeful day at a time.' : 'Turn your yearly vision into measurable daily progress.'}</p>
      <p role="status">{message}</p>
      <Card className="hero-card">
        <div><small>{user.demo ? 'Sample date · 18 January 2027' : `Planning date · ${date}`}</small><h2>Q{quarter + 1} · {quarters[quarter]}</h2><p>{ranges[quarter]} · {summary.completed} of {summary.total} scheduled tasks completed.</p><Link className="dashboard-link" to={`/dashboard/quarters?quarter=${quarter + 1}`}>Open quarter →</Link></div>
        <div className="dashboard-progress-ring" role="progressbar" aria-label={`Q${quarter + 1} completion`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.rate}>
          <svg viewBox="0 0 108 108" aria-hidden="true">
            <circle cx="54" cy="54" r="48" fill="none" stroke="#ffffff24" strokeWidth="9" />
            <circle cx="54" cy="54" r="48" fill="none" stroke="var(--gold)" strokeWidth="9" pathLength="100" strokeDasharray={`${summary.rate} 100`} transform="rotate(-90 54 54)" />
          </svg>
          <span className="dashboard-ring-center">{summary.total ? `${summary.rate}%` : '—'}<small>Q{quarter + 1} complete</small></span>
        </div>
      </Card>
      <div className="stats">
        {[['Scheduled', summary.total], ['Completed', summary.completed], ['Outstanding', summary.outstanding], ['Completion rate', `${summary.rate}%`]].map(([label, value]) => <Card className="stat-card" key={label}><div>{label}</div><strong>{value}</strong><small>Current quarter</small></Card>)}
      </div>
      <Card><div className="dashboard-heading"><h2>Annual vision</h2>{!editing && <Button variant="secondary" onClick={() => { setDraft(plan.vision); setEditing(true); setMessage(''); }}>{plan.vision ? 'Edit vision' : 'Set your vision'}</Button>}</div>
        {editing ? <form className="ui-form" onSubmit={saveVision}><label htmlFor="annual-vision">What would make 2027 meaningful?</label><textarea id="annual-vision" rows="4" maxLength="2000" value={draft} onChange={(event) => setDraft(event.target.value)} autoFocus /><small>{draft.length}/2000 characters</small>{error && <p role="alert">{error}</p>}<div className="ui-form__actions"><Button type="button" variant="secondary" onClick={() => { setEditing(false); setError(''); }}>Cancel</Button><Button type="submit">Save vision</Button></div></form> : <p className="dashboard-vision">{plan.vision || 'Set a purpose for the year to guide your quarterly plans and daily decisions.'}</p>}
      </Card>
      <h2>2027 quarterly roadmap</h2>
      <div className="quarter-grid">
        {quarters.map((title, index) => { const stats = statistics(plan.tasks.filter((task) => task.date.startsWith('2027-') && Math.floor((Number(task.date.slice(5, 7)) - 1) / 3) === index)); return <Card as="article" className={`quarter-card ${quarter === index ? 'quarter-card--current' : ''}`} key={title}><strong>Q{index + 1}</strong><h3>{title}</h3><small>{ranges[index]}</small><ProgressBar value={stats.rate} label={`${stats.completed} of ${stats.total} tasks`} /><Link className="dashboard-link" to={`/dashboard/quarters?quarter=${index + 1}`}>Open quarter →</Link></Card>; })}
      </div>
      <div className="dashboard-split"><Card><div className="dashboard-heading"><h2>Daily focus</h2><Link to={`/dashboard/daily?date=${date}`}>Open board →</Link></div><p>{date} · {statistics(today).completed} of {today.length} completed</p>{today.length ? <ul className="dashboard-tasks">{today.slice(0, 5).map((task) => <li key={task.id}><span aria-label={task.status}>{task.status === 'Completed' ? '✓' : '○'}</span><div><strong>{task.title}</strong><small>{task.category} · {task.status}</small></div></li>)}</ul> : <EmptyState title="A clear day ahead" description="Your scheduled actions will appear here when you start planning." />}</Card>
        <Card><div className="dashboard-heading"><h2>Quarter activity</h2><Link to={`/dashboard/reports?quarter=${quarter + 1}`}>Reports →</Link></div><p>Scheduled and completed by month</p>{Array.from({ length: 3 }, (_, offset) => { const month = quarter * 3 + offset; const stats = statistics(quarterTasks.filter((task) => Number(task.date.slice(5, 7)) === month + 1)); const label = new Date(2027, month, 1).toLocaleString('en', { month: 'long' }); return <div key={month}><ProgressBar label={label} value={stats.rate} /><small>{stats.completed} completed / {stats.total} scheduled</small></div>; })}</Card></div>
    </section>
  );
}
