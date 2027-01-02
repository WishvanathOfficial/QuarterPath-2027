import { errorMessage } from '../../lib/errors';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useRequiredUser } from '../auth/authState.js';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import ProgressBar from '../../components/ui/ProgressBar';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../landing/LandingPage';
import { planningDate, quarters, ranges, statistics } from './planner.js';
import { usePlanEditor } from '../planner/usePlanState';

import TaskEditorModal from '../daily/TaskEditorModal';
import type { SessionUser } from '../auth/auth.types';
import type { Task } from '../planner/planner.types';

export default function DashboardPage() {
  const user = useRequiredUser();
  return <Dashboard key={user.id} user={user} />;
}

function Dashboard({ user }: { user: SessionUser }) {
  const { plan, saving, failure, saveEdit, writeTask } = usePlanEditor(user);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [taskEditor, setTaskEditor] = useState<Task | null>(null);
  const [taskError, setTaskError] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  if (!plan)
    return (
      <section className="page">
        <h1>Dashboard unavailable</h1>
        <p role="alert">{failure}</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </section>
    );
  const date = planningDate(user.demo);
  const quarter = Math.floor((Number(date.slice(5, 7)) - 1) / 3);
  const quarterTasks = plan.tasks.filter(
    (task) =>
      task.date.startsWith('2027-') &&
      Math.floor((Number(task.date.slice(5, 7)) - 1) / 3) === quarter,
  );
  const summary = plan.dashboard?.quarters[quarter] ?? statistics(quarterTasks);
  const today = plan.tasks.filter((task) => task.date === date);
  const todayLabel = new Date(`${date}T00:00:00`).toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
  });
  const savedQuarter = plan.quarters?.[quarter + 1];
  const nextQuarter = quarter < 3 ? quarter + 2 : null;
  const beforeYear = new Date().getFullYear() < 2027;
  const afterYear = new Date().getFullYear() > 2027;
  const focusTitle = user.demo
    ? 'Daily focus · 18 Jan'
    : beforeYear
      ? `First day · ${todayLabel}`
      : afterYear
        ? `Last day · ${todayLabel}`
        : `Daily focus · ${todayLabel}`;
  function openVisionEditor() {
    if (!plan) return;
    setDraft(plan.vision);
    setEditing(true);
    setMessage('');
    setError('');
  }
  async function saveVision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plan) return;
    setError('');
    if (!draft.trim()) {
      setError('Please describe what matters to you this year.');
      return;
    }
    const next = { ...plan, vision: draft.trim() };
    try {
      await saveEdit(next, { kind: 'vision' });
      setEditing(false);
      setMessage('Annual vision saved.');
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  async function toggleTask(task: Task) {
    try {
      await writeTask(
        {
          ...task,
          status: task.status === 'Completed' ? 'Planned' : 'Completed',
          completedOn: task.status === 'Completed' ? '' : date,
        },
        'update',
      );
      setMessage(task.status === 'Completed' ? 'Task reopened.' : 'Task completed.');
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }
  function openTaskEditor(task: Task) {
    setTaskEditor({ ...task });
    setTaskError('');
    setMessage('');
  }
  function closeTaskEditor() {
    setTaskEditor(null);
    setTaskError('');
  }
  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!taskEditor) return;
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (!values.title.trim()) {
      setTaskError('Enter a task title.');
      return;
    }
    const updatedTask = {
      ...taskEditor,
      title: values.title.trim(),
      date: values.date,
      category: values.category,
      goal: values.goal,
      priority: values.priority,
      status: values.status,
      completedOn: values.status === 'Completed' ? values.completedOn || date : '',
      notes: values.notes.trim(),
    };
    try {
      await writeTask(updatedTask, 'update');
      closeTaskEditor();
      setMessage('Task updated.');
    } catch (err) {
      setTaskError(errorMessage(err));
    }
  }
  async function deleteTask() {
    if (!taskEditor || !window.confirm(`Delete "${taskEditor.title}"? This cannot be undone.`))
      return;
    const editor = taskEditor;
    try {
      await writeTask(editor, 'delete');
      closeTaskEditor();
      setMessage('Task deleted.');
    } catch (err) {
      setTaskError(errorMessage(err));
    }
  }
  return (
    <section className="page dashboard-page">
      <div className="dashboard-page-head">
        <div>
          <p className="eyebrow">Your 2027 workspace</p>
          <h1>Good day, {user.name?.split(' ')[0] || 'there'}.</h1>
          <p className="lede">
            {user.demo
              ? 'Explore the sample Q1 plan, then start fresh with your own goals.'
              : 'Turn your yearly vision into measurable daily progress.'}
          </p>
        </div>
        {nextQuarter && (
          <Link
            className="ui-button ui-button--primary"
            to={`/dashboard/quarters?quarter=${nextQuarter}`}
          >
            {plan.quarters?.[nextQuarter] ? 'View next quarter' : '＋ Plan next quarter'} · Q
            {nextQuarter}
          </Link>
        )}
      </div>
      <p role="status">{message}</p>
      <Card className="hero-card">
        <div className="dashboard-hero-copy">
          <small className="eyebrow">
            {user.demo ? 'Demo date · 18 January 2027' : `2027 · ${ranges[quarter]}`}
          </small>
          <h2>
            {savedQuarter
              ? beforeYear && !user.demo
                ? 'Q1 is ready for 2027.'
                : afterYear
                  ? 'Review your Q4 plan.'
                  : `Q${quarter + 1} is underway.`
              : `Plan Q${quarter + 1} of 2027.`}
          </h2>
          <p>
            {savedQuarter?.focus ||
              (savedQuarter
                ? 'Build momentum, one action at a time.'
                : 'Choose your quarterly focus, set milestones and schedule daily actions.')}
          </p>
          <div className="dashboard-hero-actions">
            <Link
              className="ui-button ui-button--primary"
              to={`/dashboard/quarters?quarter=${quarter + 1}`}
            >
              {savedQuarter ? `View Q${quarter + 1}` : `Plan Q${quarter + 1}`}
            </Link>
            {
              <Link className="ui-button ui-button--secondary" to={`/dashboard/daily?date=${date}`}>
                Daily planner
              </Link>
            }
          </div>
        </div>
        <div className="dashboard-hero-right">
          <div className="dashboard-ring-group">
            <div
              className="dashboard-progress-ring"
              role="progressbar"
              aria-label={`Q${quarter + 1} completion`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={summary.rate}
            >
              <svg viewBox="0 0 108 108" aria-hidden="true">
                <circle cx="54" cy="54" r="48" fill="none" stroke="#ffffff24" strokeWidth="9" />
                <circle
                  cx="54"
                  cy="54"
                  r="48"
                  fill="none"
                  stroke="var(--gold)"
                  strokeWidth="9"
                  pathLength="100"
                  strokeDasharray={`${summary.rate} 100`}
                  transform="rotate(-90 54 54)"
                />
              </svg>
              <span className="dashboard-ring-center">
                {summary.total ? `${summary.rate}%` : '—'}
              </span>
            </div>
            <small className="dashboard-ring-label">Q{quarter + 1} completion</small>
          </div>
          <div className="dashboard-hero-progress">
            <strong>
              {summary.completed} of {summary.total} tasks
            </strong>
            <p>
              {summary.total ? 'Keep making steady progress.' : 'No scheduled tasks yet.'}
              <br />
              {ranges[quarter]}, 2027
            </p>
          </div>
        </div>
      </Card>
      <div className="stats">
        {[
          ['Scheduled tasks', summary.total, 'calendar', 'In selected quarter'],
          ['Completed', summary.completed, 'check', 'Of scheduled tasks'],
          ['Outstanding', summary.outstanding, 'calendar', 'Still to complete'],
          [
            'Completion rate',
            summary.total ? `${summary.rate}%` : '—',
            'chart',
            'Completed ÷ scheduled',
          ],
        ].map(([label, value, icon, description]) => (
          <Card className="stat-card" key={String(label)}>
            <div>
              {label}
              <span className="dashboard-stat-icon">
                <Icon name={String(icon)} size={17} />
              </span>
            </div>
            <strong>{value}</strong>
            <small>{description}</small>
          </Card>
        ))}
      </div>
      <div className="dashboard-section-heading">
        <div>
          <h2>2027 quarterly roadmap</h2>
          <p>Plan your year in four focused chapters.</p>
        </div>
        <Button variant="ghost" onClick={openVisionEditor}>
          Annual vision
        </Button>
      </div>
      {editing && (
        <Card className="dashboard-vision-editor">
          <div className="dashboard-heading">
            <h2>Annual vision</h2>
          </div>
          {editing ? (
            <form className="ui-form" onSubmit={saveVision}>
              <label htmlFor="annual-vision">What would make 2027 meaningful?</label>
              <textarea
                id="annual-vision"
                rows={4}
                maxLength={2000}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                autoFocus
              />
              <small>{draft.length}/2000 characters</small>
              {error && <p role="alert">{error}</p>}
              <div className="ui-form__actions">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEditing(false);
                    setError('');
                  }}
                >
                  Cancel
                </Button>
                <Button disabled={saving} type="submit">
                  Save vision
                </Button>
              </div>
            </form>
          ) : (
            <p className="dashboard-vision">
              {plan.vision ||
                'Set a purpose for the year to guide your quarterly plans and daily decisions.'}
            </p>
          )}
        </Card>
      )}
      <div className="quarter-grid">
        {quarters.map((title, index) => {
          const stats = statistics(
            plan.tasks.filter(
              (task) =>
                task.date.startsWith('2027-') &&
                Math.floor((Number(task.date.slice(5, 7)) - 1) / 3) === index,
            ),
          );
          const saved = plan.quarters?.[index + 1];
          const goals = plan.goals.filter((goal) => goal.q === index + 1).length;
          return (
            <Card
              as="article"
              className={`quarter-card ${quarter === index ? 'quarter-card--current' : ''}`}
              key={title}
            >
              <div className={`dashboard-quarter-scenery dashboard-quarter-scenery-${index + 1}`} />
              <div className="dashboard-quarter-top">
                <strong>Q{index + 1}</strong>
                <span>
                  {saved
                    ? index === quarter
                      ? beforeYear && !user.demo
                        ? 'Upcoming'
                        : afterYear
                          ? 'Ended'
                          : 'Active'
                      : index < quarter
                        ? 'Past'
                        : 'Planned'
                    : 'Not planned'}
                </span>
              </div>
              <h3>{saved?.theme || title}</h3>
              <small>
                {ranges[index]} · {[90, 91, 92, 92][index]} days
              </small>
              <p>
                {saved
                  ? `${goals} goal${goals === 1 ? '' : 's'} · ${stats.total} scheduled tasks`
                  : 'Define your focus and monthly milestones.'}
              </p>
              <ProgressBar value={stats.rate} label={`${stats.completed} / ${stats.total} done`} />
              <Link
                className="ui-button ui-button--secondary"
                to={`/dashboard/quarters?quarter=${index + 1}`}
              >
                {saved ? 'View quarter' : '＋ Plan quarter'}
              </Link>
            </Card>
          );
        })}
      </div>
      <div className="dashboard-split">
        <Card>
          <div className="dashboard-focus-head">
            <div>
              <h2>{focusTitle}</h2>
              <p>
                {statistics(today).completed} of {today.length} scheduled tasks completed
              </p>
            </div>
            {
              <Link className="ui-button ui-button--ghost" to={`/dashboard/daily?date=${date}`}>
                Open board →
              </Link>
            }
          </div>
          {today.length ? (
            <ul className="dashboard-tasks">
              {today.slice(0, 5).map((task) => (
                <li key={task.id}>
                  <button
                    className={`dashboard-task-check ${task.status === 'Completed' ? 'done' : ''}`}
                    type="button"
                    aria-label={`${task.status === 'Completed' ? 'Reopen' : 'Complete'} ${task.title}`}
                    disabled={saving}
                    onClick={() => toggleTask(task)}
                  >
                    {task.status === 'Completed' ? '✓' : ''}
                  </button>
                  <div className="dashboard-task-copy">
                    <strong className={task.status === 'Completed' ? 'is-completed' : ''}>
                      {task.title}
                    </strong>
                    <small>
                      {task.category} ·{' '}
                      {plan.goals.find((goal) => goal.id === task.goal)?.title || 'No linked goal'}
                    </small>
                  </div>
                  <span
                    className={`dashboard-task-priority priority-${(task.priority || 'Medium').toLowerCase()}`}
                  >
                    {task.priority || 'Medium'}
                  </span>
                  <button
                    className="dashboard-task-edit"
                    type="button"
                    aria-label={`Edit ${task.title}`}
                    disabled={saving}
                    onClick={() => openTaskEditor(task)}
                  >
                    ⋯
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="A clear day ahead"
              description="Schedule the first task."
              action={
                <Link
                  className="ui-button ui-button--secondary"
                  to={`/dashboard/daily?date=${date}&add=1`}
                >
                  ＋ Add task
                </Link>
              }
            />
          )}
        </Card>
        <Card>
          <div className="dashboard-heading">
            <h2>Quarter activity</h2>
            {
              <Link
                className="ui-button ui-button--ghost"
                to={`/dashboard/reports?period=${quarter + 1}`}
              >
                Reports
              </Link>
            }
          </div>
          <p>Scheduled vs completed by month</p>
          {Array.from({ length: 3 }, (_, offset) => {
            const month = quarter * 3 + offset;
            const stats = statistics(
              quarterTasks.filter((task) => Number(task.date.slice(5, 7)) === month + 1),
            );
            const label = new Date(2027, month, 1).toLocaleString('en', { month: 'long' });
            const max = Math.max(
              1,
              ...Array.from(
                { length: 3 },
                (_, i) =>
                  quarterTasks.filter(
                    (task) => Number(task.date.slice(5, 7)) === quarter * 3 + i + 1,
                  ).length,
              ),
            );
            return (
              <div className="dashboard-chart-row" key={month}>
                <span>{label}</span>
                <div
                  className="dashboard-chart-track"
                  aria-label={`${stats.completed} completed of ${stats.total} scheduled`}
                >
                  <i style={{ width: `${(stats.total / max) * 100}%` }} />
                  <em style={{ width: `${(stats.completed / max) * 100}%` }} />
                </div>
                <b>
                  {stats.completed}/{stats.total}
                </b>
              </div>
            );
          })}
          <div className="dashboard-chart-legend">
            <span>Scheduled</span>
            <span>Completed</span>
          </div>
          <div className="dashboard-vision-divider" />
          <section className="dashboard-annual-vision">
            <h3>Annual vision</h3>
            <p>{plan.vision || 'Set a purpose for 2027 to guide your next decisions.'}</p>
            <Button variant="ghost" onClick={openVisionEditor}>
              {plan.vision ? 'Edit vision' : 'Set vision'}
            </Button>
          </section>
        </Card>
      </div>
      <TaskEditorModal
        date={date}
        error={taskError}
        goals={plan.goals}
        onChange={setTaskEditor}
        onClose={closeTaskEditor}
        onDelete={deleteTask}
        onSave={saveTask}
        task={taskEditor}
      />
    </section>
  );
}
