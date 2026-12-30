import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/authState.js';
import { planningDate, quarters, ranges, readPlan, statistics } from '../dashboard/planner.js';
import { categories, selectedQuarter, quarterTasks, goalStats, removeGoal, updatePlan } from './quarterPlan.js';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import ProgressBar from '../../components/ui/ProgressBar.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import './quarters.css';

export default function QuarterPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const fallback = Math.ceil(Number(planningDate(user.demo).slice(5, 7)) / 3);
  const q = selectedQuarter(params.get('quarter'), fallback);
  return <QuarterWorkspace key={`${user.id}-${q}`} user={user} q={q} select={(value) => setParams({ quarter: String(value) })} />;
}

function QuarterWorkspace({ user, q, select }) {
  const [loaded] = useState(() => { try { return { plan: readPlan(localStorage, user) }; } catch { return { error: 'Saved planner data could not be loaded. Nothing has been overwritten.' }; } });
  const [plan, setPlan] = useState(loaded.plan);
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  if (!plan) return <section className="page"><h1>Quarter planner unavailable</h1><p role="alert">{loaded.error}</p><Button onClick={() => window.location.reload()}>Retry</Button></section>;
  const saved = plan.quarters?.[q];
  const tasks = quarterTasks(plan, q);
  const stats = statistics(tasks);
  const goals = plan.goals.filter((goal) => goal.q === q);
  const months = Array.from({ length: 3 }, (_, i) => new Date(2027, (q - 1) * 3 + i, 1).toLocaleString('en', { month: 'long' }));
  const firstDate = `2027-${String((q - 1) * 3 + 1).padStart(2, '0')}-01`;
  function open(value) { setEditor(value); setError(''); setNotice(''); }
  function persist(update, message) {
    try { setPlan(updatePlan(localStorage, user, update)); setEditor(null); setError(''); setNotice(message); }
    catch { setError('Unable to save in this browser. Your draft is unchanged; please try again.'); }
  }
  function save(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (editor.kind === 'quarter') {
      if (!values.theme.trim()) { setError('Enter a quarter theme.'); return; }
      persist((latest) => ({ ...latest, quarters: { ...latest.quarters, [q]: { theme: values.theme.trim(), focus: values.focus.trim(), months: [0, 1, 2].map((i) => values[`month${i}`].trim()) } } }), 'Quarter plan saved.');
    } else {
      if (!values.title.trim() || !values.target.trim()) { setError('Enter a goal title and a measurable target.'); return; }
      const goal = { id: editor.goal?.id || crypto.randomUUID(), q, title: values.title.trim(), target: values.target.trim(), category: values.category };
      persist((latest) => ({ ...latest, goals: editor.goal ? latest.goals.map((item) => item.id === goal.id ? goal : item) : [...latest.goals, goal] }), 'Goal saved.');
    }
  }
  return <section className="page quarter-planner">
    <p className="eyebrow">Quarterly planning</p><h1>Quarter planner</h1><p className="lede">Meaningful outcomes. Three monthly milestones. One focused quarter.</p>
    <div className="quarter-selector" role="group" aria-label="Select quarter">{quarters.map((title, i) => <Button key={title} aria-pressed={q === i + 1} variant={q === i + 1 ? 'primary' : 'secondary'} onClick={() => { if (!editor || window.confirm('Discard your unsaved changes and switch quarters?')) select(i + 1); }}>Q{i + 1}<small>{ranges[i]}</small></Button>)}</div>
    <p role="status">{notice}</p>
    <Card className="hero-card"><div><small>Q{q} · {ranges[q - 1]} 2027 · {saved ? 'Plan saved' : 'Not planned yet'}</small><h2>{saved?.theme || quarters[q - 1]}</h2><p>{saved?.focus || 'Define your focus and turn your intentions into monthly milestones.'}</p></div><Button variant="secondary" disabled={!!editor} onClick={() => open({ kind: 'quarter' })}>{saved ? 'Edit quarter plan' : 'Create quarter plan'}</Button></Card>
    <div className="stats">{[['Goals', goals.length], ['Scheduled tasks', stats.total], ['Completed tasks', stats.completed], ['Completion rate', `${stats.rate}%`]].map(([label, value]) => <Card className="stat-card" key={label}><div>{label}</div><strong>{value}</strong></Card>)}</div>
    {editor && <Card className="quarter-editor"><h2>{editor.kind === 'quarter' ? 'Quarter focus and milestones' : editor.kind === 'delete' ? 'Delete this goal?' : editor.goal ? 'Edit goal' : 'Create goal'}</h2>
      {editor.kind === 'delete' ? <><p>Delete “{editor.goal.title}”? Linked tasks will remain, but their goal link will be removed. This cannot be undone.</p><div className="ui-form__actions"><Button autoFocus variant="secondary" onClick={() => open(null)}>Cancel</Button><Button variant="danger" onClick={() => persist((latest) => removeGoal(latest, editor.goal.id), 'Goal deleted. Linked tasks were retained.')}>Confirm delete</Button></div></> : <form className="ui-form" onSubmit={save}>
        {editor.kind === 'quarter' ? <><label>Quarter theme<input name="theme" defaultValue={saved?.theme || quarters[q - 1]} maxLength={120} required autoFocus /></label><label>Quarter focus<textarea name="focus" defaultValue={saved?.focus || ''} maxLength={1500} rows={3} /></label><div className="month-grid">{months.map((month, i) => <label key={month}>{month} focus<textarea name={`month${i}`} defaultValue={saved?.months?.[i] || ''} maxLength={500} rows={3} /></label>)}</div></> : <><label>Goal title<input name="title" defaultValue={editor.goal?.title || ''} maxLength={160} required autoFocus /></label><label>Measurable target<textarea name="target" defaultValue={editor.goal?.target || ''} placeholder="For example: finish 12 lessons by quarter end" maxLength={500} required rows={2} /></label><label>Life area<select name="category" defaultValue={editor.goal?.category || categories[0]}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label></>}
        <div className="ui-form__actions"><Button type="button" variant="secondary" onClick={() => open(null)}>Cancel</Button><Button type="submit">{editor.kind === 'quarter' ? 'Save quarter' : 'Save goal'}</Button></div>
      </form>}{error && <p role="alert">{error}</p>}</Card>}
    <div className="dashboard-heading"><h2>Quarter goals</h2><Button disabled={!!editor} onClick={() => open({ kind: 'goal' })}>Add goal</Button></div>
    <p>Progress measures completed linked tasks, not whether the target outcome has been achieved.</p>
    <div className="goal-grid">{goals.length ? goals.map((goal) => { const progress = goalStats(plan, goal); return <Card as="article" key={goal.id}><span className="ui-badge ui-badge--green">{goal.category}</span><h3>{goal.title}</h3><p>{goal.target}</p><ProgressBar label={`${progress.completed} of ${progress.total} linked tasks completed`} value={progress.rate} /><div className="goal-actions"><Button disabled={!!editor} variant="secondary" aria-label={`Edit ${goal.title}`} onClick={() => open({ kind: 'goal', goal })}>Edit</Button><Button disabled={!!editor} variant="danger" aria-label={`Delete ${goal.title}`} onClick={() => open({ kind: 'delete', goal })}>Delete</Button><Link to={`/dashboard/daily?date=${firstDate}&goal=${encodeURIComponent(goal.id)}`}>Open daily planner →</Link></div></Card>; }) : <Card><EmptyState title="No goals yet" description="Choose a meaningful outcome, then add a measurable target." /></Card>}</div>
    <h2>Three monthly milestones</h2><div className="month-grid">{months.map((month, i) => { const date = `2027-${String((q - 1) * 3 + i + 1).padStart(2, '0')}-01`; const monthly = statistics(tasks.filter((task) => task.date.slice(0, 7) === date.slice(0, 7))); return <Card key={month}><h3>{month}</h3><p>{saved?.months?.[i] || 'No focus defined yet. Edit the quarter plan to add one.'}</p><ProgressBar value={monthly.rate} label={`${monthly.completed} of ${monthly.total} tasks completed`} /><Link className="dashboard-link" to={`/dashboard/daily?date=${date}`}>Open month →</Link></Card>; })}</div>
    <h2>Scheduled work</h2><Card>{tasks.length ? <ul className="dashboard-tasks">{[...tasks].sort((a, b) => a.date.localeCompare(b.date)).map((task) => <li key={task.id}><div><Link to={`/dashboard/daily?date=${task.date}`}>{task.title}</Link><small>{task.date} · {task.status}</small></div></li>)}</ul> : <EmptyState title="No tasks scheduled" description="Task scheduling and goal linking will be available in the next daily-planner task." />}</Card>
    <p className="quarter-note">Saved to this browser for your account. Daily planner links preserve context; calendar and task editing are the next implementation step.</p>
  </section>;
}
