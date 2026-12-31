import { errorMessage } from '../../lib/errors';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useRequiredUser } from '../auth/authState.js';
import { planningDate, quarters, ranges, readPlan, statistics } from '../dashboard/planner.js';
import { usePlanState } from '../planner/usePlanState';
import type { SessionUser } from '../auth/auth.types';
import type { Goal, Plan, Task } from '../planner/planner.types';
import {
  categories,
  selectedQuarter,
  quarterTasks,
  goalStats,
  removeGoal,
  updatePlan,
} from './quarterPlan.js';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import ProgressBar from '../../components/ui/ProgressBar';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import TaskEditorModal from '../daily/TaskEditorModal';
import { Icon } from '../landing/LandingPage';
import './quarters.scss';

const taskStatuses = ['Planned', 'In progress', 'Completed'];
const quarterDays = [90, 91, 92, 92];
const quarterShortRanges = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'];
type Editor =
  | { kind: 'quarter'; saveFirst?: boolean; goal?: never }
  | { kind: 'goal'; goal?: Goal; saveFirst?: never };

function isValidPlannerDate(value: string) {
  if (!/^2027-\d{2}-\d{2}$/.test(value || '')) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return (
    parsed.getFullYear() === 2027 &&
    parsed.getMonth() + 1 === Number(value.slice(5, 7)) &&
    parsed.getDate() === Number(value.slice(8, 10))
  );
}

export default function QuarterPage() {
  const user = useRequiredUser();
  const [params, setParams] = useSearchParams();
  const fallback = Math.ceil(Number(planningDate(user.demo).slice(5, 7)) / 3);
  const q = selectedQuarter(params.get('quarter'), fallback);
  return (
    <QuarterWorkspace
      key={`${user.id}-${q}`}
      user={user}
      q={q}
      select={(value) => setParams({ quarter: String(value) })}
    />
  );
}

function QuarterWorkspace({
  user,
  q,
  select,
}: {
  user: SessionUser;
  q: number;
  select: (value: number) => void;
}) {
  const [loaded] = useState(() => {
    try {
      return { plan: readPlan(window.localStorage, user) };
    } catch (error) {
      return { error: errorMessage(error) };
    }
  });
  const [plan, setPlan] = usePlanState(loaded.plan ?? null, user);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [taskEditor, setTaskEditor] = useState<Task | null>(null);
  const [error, setError] = useState('');
  const [pageError, setPageError] = useState('');
  const [taskError, setTaskError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const refresh = () => {
      try {
        setPlan(readPlan(window.localStorage, user));
        setPageError('');
      } catch (refreshError) {
        setPageError(`Saved planner data could not be refreshed: ${errorMessage(refreshError)}`);
      }
    };
    window.addEventListener('quarterpath:plan-updated', refresh);
    return () => window.removeEventListener('quarterpath:plan-updated', refresh);
  }, [user, setPlan]);

  if (!plan)
    return (
      <section className="page">
        <h1>Quarter planner unavailable</h1>
        <p role="alert">{loaded.error}</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </section>
    );

  const saved = plan.quarters?.[q];
  const tasks = quarterTasks(plan, q)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  const stats = statistics(tasks);
  const inProgress = tasks.filter((task) => task.status === 'In progress').length;
  const goals = plan.goals.filter((goal) => goal.q === q);
  const months = Array.from({ length: 3 }, (_, i) =>
    new Date(2027, (q - 1) * 3 + i, 1).toLocaleString('en', { month: 'long' }),
  );
  const monthStats = months.map((_, index) => {
    const month = (q - 1) * 3 + index;
    return statistics(tasks.filter((task) => Number(task.date.slice(5, 7)) === month + 1));
  });
  const maxMonthlyTasks = Math.max(1, ...monthStats.map((item) => item.total));
  const firstDate = `2027-${String((q - 1) * 3 + 1).padStart(2, '0')}-01`;
  const quarterStart = firstDate;

  function openEditor(value: Editor) {
    setEditor(value);
    setError('');
    setNotice('');
  }

  function closeEditor() {
    setEditor(null);
    setError('');
  }

  function deleteGoal() {
    if (
      !editor?.goal ||
      !window.confirm(
        `Delete "${editor.goal.title}"? Linked tasks will remain, but their goal link will be removed. This cannot be undone.`,
      )
    )
      return;
    const goal = editor.goal;
    persist((latest) => removeGoal(latest, goal.id), 'Goal deleted. Linked tasks were retained.');
  }

  function persist(update: (plan: Plan) => Plan, message: string) {
    try {
      const next = updatePlan(window.localStorage, user, update);
      setPlan(next);
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setEditor(null);
      setError('');
      setNotice(message);
    } catch {
      setError('Unable to save in this browser. Your draft is unchanged; please try again.');
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const currentEditor = editor;
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (currentEditor.kind === 'quarter') {
      if (!values.theme.trim()) {
        setError('Enter a quarter theme.');
        return;
      }
      persist(
        (latest) => ({
          ...latest,
          quarters: {
            ...latest.quarters,
            [q]: {
              theme: values.theme.trim(),
              focus: values.focus.trim(),
              months: [0, 1, 2].map((index) => values[`month${index}`].trim()),
            },
          },
        }),
        'Quarter plan saved.',
      );
      return;
    }
    if (!values.title.trim() || !values.target.trim()) {
      setError('Enter a goal title and a measurable target.');
      return;
    }
    const goal = {
      id: currentEditor.goal?.id || crypto.randomUUID(),
      q,
      title: values.title.trim(),
      target: values.target.trim(),
      category: values.category,
    };
    persist(
      (latest) => ({
        ...latest,
        goals: currentEditor.goal
          ? latest.goals.map((item) => (item.id === goal.id ? goal : item))
          : [...latest.goals, goal],
      }),
      'Goal saved.',
    );
  }

  function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plan || !taskEditor) return;
    const currentTask = taskEditor;
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (!values.title.trim()) {
      setTaskError('Enter a task title.');
      return;
    }
    if (!isValidPlannerDate(values.date)) {
      setTaskError('Choose a valid date in 2027.');
      return;
    }
    const goal = plan.goals.find((item) => item.id === values.goal);
    if (goal && goal.q !== Math.ceil(Number(values.date.slice(5, 7)) / 3)) {
      setTaskError('Choose a goal from the same quarter as the task date.');
      return;
    }
    if (values.completedOn && !isValidPlannerDate(values.completedOn)) {
      setTaskError('Choose a valid completion date in 2027.');
      return;
    }
    const task = {
      id: currentTask.id || crypto.randomUUID(),
      title: values.title.trim(),
      date: values.date,
      category: values.category,
      goal: values.goal,
      priority: values.priority,
      status: values.status,
      completedOn: values.status === 'Completed' ? values.completedOn || values.date : '',
      notes: values.notes.trim(),
    };
    try {
      const next = updatePlan(window.localStorage, user, (latest) => ({
        ...latest,
        tasks: currentTask.id
          ? latest.tasks.map((item) => (item.id === task.id ? task : item))
          : [...latest.tasks, task],
      }));
      setPlan(next);
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setTaskEditor(null);
      setTaskError('');
      setNotice(currentTask.id ? 'Task updated.' : 'Task scheduled.');
    } catch {
      setTaskError('Unable to save in this browser. Your draft is unchanged; please try again.');
    }
  }

  function deleteTask() {
    if (!taskEditor || !window.confirm(`Delete "${taskEditor.title}"? This cannot be undone.`))
      return;
    const currentTask = taskEditor;
    try {
      const next = updatePlan(window.localStorage, user, (latest) => ({
        ...latest,
        tasks: latest.tasks.filter((item) => item.id !== currentTask.id),
      }));
      setPlan(next);
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setTaskEditor(null);
      setTaskError('');
      setNotice('Task deleted.');
    } catch {
      setTaskError('Unable to delete this task in the browser. Please try again.');
    }
  }

  function closeTaskEditor() {
    setTaskEditor(null);
    setTaskError('');
  }

  return (
    <section className="page quarter-planner">
      <div className="quarter-page-head">
        <div>
          <p className="eyebrow">Quarterly planning</p>
          <h1>Quarter planner</h1>
          <p className="lede">
            Set meaningful outcomes and translate them into three monthly milestones.
          </p>
        </div>
        <Button onClick={() => openEditor({ kind: 'quarter' })}>
          {saved ? 'Edit quarter plan' : '＋ Create quarter plan'}
        </Button>
      </div>
      <div className="quarter-tabs" role="group" aria-label="Select quarter">
        {quarters.map((title, index) => (
          <button
            type="button"
            className={q === index + 1 ? 'active' : ''}
            aria-pressed={q === index + 1}
            onClick={() => {
              if (!editor || window.confirm('Discard your unsaved changes and switch quarters?'))
                select(index + 1);
            }}
            key={title}
          >
            Q{index + 1} · {quarterShortRanges[index]}
          </button>
        ))}
      </div>
      {pageError && (
        <p className="quarter-error" role="alert">
          {pageError}
        </p>
      )}
      <p className="quarter-notice" role="status">
        {notice}
      </p>
      <Card className="quarter-banner">
        <div className="quarter-banner-copy">
          <span className={`ui-badge ${saved ? 'ui-badge--green' : ''}`}>
            {saved ? 'Plan saved' : 'Not planned'}
          </span>
          <h2>{saved?.theme || quarters[q - 1]}</h2>
          <p>
            {saved?.focus ||
              'Write the quarter focus, define the outcomes you want, and map them to monthly milestones.'}
          </p>
        </div>
        <div className="quarter-banner-period">
          <strong>Q{q}</strong>
          <span>{quarterDays[q - 1]} days</span>
        </div>
      </Card>
      <div className="stats quarter-stats">
        {[
          ['Scheduled tasks', stats.total, 'calendar', 'In selected quarter'],
          ['Completed', stats.completed, 'check', 'Of scheduled tasks'],
          ['Outstanding', stats.outstanding, 'calendar', `${inProgress} currently in progress`],
          [
            'Completion rate',
            stats.total ? `${stats.rate}%` : '—',
            'chart',
            stats.total ? 'Completed ÷ scheduled' : 'No scheduled tasks',
          ],
        ].map(([label, value, icon, description], index) => (
          <Card className="stat-card" key={String(label)}>
            <div>
              {label}
              <span className={`quarter-stat-icon quarter-stat-icon-${index + 1}`}>
                <Icon name={String(icon)} size={17} />
              </span>
            </div>
            <strong>{value}</strong>
            <small>{description}</small>
          </Card>
        ))}
      </div>
      <div className="quarter-section-head quarter-goals-head">
        <div>
          <h2>Quarter goals</h2>
          <p>Each goal has a measurable outcome and linked daily work.</p>
        </div>
        <Button
          onClick={() =>
            openEditor(saved ? { kind: 'goal' } : { kind: 'quarter', saveFirst: true })
          }
        >
          ＋ Add goal
        </Button>
      </div>
      <div className="quarter-content-grid">
        <Card className={`quarter-goals-card${goals.length ? '' : ' quarter-goals-card--empty'}`}>
          {goals.length ? (
            goals.map((goal) => {
              const progress = goalStats(plan, goal);
              return (
                <article className="quarter-goal" key={goal.id}>
                  <div className="quarter-goal-heading">
                    <div>
                      <span className="ui-badge ui-badge--green">{goal.category}</span>
                      <h3>{goal.title}</h3>
                      <p>{goal.target || 'Outcome not specified'}</p>
                    </div>
                    <div className="quarter-goal-actions">
                      <Button
                        variant="secondary"
                        aria-label={`Edit ${goal.title}`}
                        onClick={() => openEditor({ kind: 'goal', goal })}
                      >
                        ⋯
                      </Button>
                    </div>
                  </div>
                  <ProgressBar
                    label={`${progress.completed}/${progress.total} linked tasks completed`}
                    value={progress.rate}
                  />
                </article>
              );
            })
          ) : (
            <EmptyState
              title="No goals yet"
              description="Create a goal and link daily tasks to it."
            />
          )}
        </Card>
        <Card className="quarter-month-activity">
          <div className="quarter-card-heading">
            <div>
              <h2>Monthly activity</h2>
              <p>Progress across the quarter</p>
            </div>
          </div>
          <div className="quarter-month-chart">
            {monthStats.map((month, index) => (
              <div className="quarter-month-row" key={months[index]}>
                <span>{months[index]}</span>
                <div
                  className="quarter-month-track"
                  aria-label={`${month.completed} completed of ${month.total} scheduled`}
                >
                  <i style={{ width: `${(month.total / maxMonthlyTasks) * 100}%` }} />
                  <em style={{ width: `${(month.completed / maxMonthlyTasks) * 100}%` }} />
                </div>
                <b>
                  {month.completed}/{month.total}
                </b>
              </div>
            ))}
          </div>
          <div className="quarter-chart-legend">
            <span>Scheduled</span>
            <span>Completed</span>
          </div>
          <div className="quarter-activity-divider" />
          <div className="quarter-planning-hint">
            Use your quarterly review to compare completed tasks with the outcomes you set.
          </div>
        </Card>
      </div>
      <div
        className={`quarter-section-head quarter-milestone-head${goals.length ? '' : ' quarter-milestone-head--empty'}`}
      >
        <div>
          <h2>Three monthly milestones</h2>
          <p>Define a deliverable, then plan the individual days.</p>
        </div>
        <Button variant="secondary" onClick={() => openEditor({ kind: 'quarter' })}>
          Edit milestones
        </Button>
      </div>
      <div className="month-grid">
        {months.map((month, index) => {
          const monthNumber = (q - 1) * 3 + index;
          const monthProgress = monthStats[index];
          return (
            <Card className="quarter-milestone" key={month}>
              <h3>{month}</h3>
              <p>{saved?.months?.[index] || 'No milestone defined.'}</p>
              <ProgressBar
                label={`${monthProgress.completed}/${monthProgress.total} tasks`}
                value={monthProgress.rate}
                displayValue={monthProgress.total ? `${monthProgress.rate}%` : '—'}
              />
              <Link
                className="ui-button ui-button--secondary"
                to={`/dashboard/monthly?month=${monthNumber + 1}`}
              >
                Open monthly plan
              </Link>
            </Card>
          );
        })}
      </div>
      <div className="quarter-section-head quarter-scheduled-head">
        <div>
          <h2>Scheduled work</h2>
          <p>All tasks linked to selected quarter dates.</p>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setTaskEditor({
              id: '',
              title: '',
              date: quarterStart,
              category: categories[0],
              goal: '',
              priority: 'Medium',
              status: taskStatuses[0],
              completedOn: '',
              notes: '',
            });
            setTaskError('');
          }}
        >
          ＋ Schedule task
        </Button>
      </div>
      <Card className="quarter-scheduled-work">
        {tasks.length ? (
          tasks.map((task) => (
            <div className="quarter-task-row" key={task.id}>
              <div className="quarter-task-title">
                <strong>{task.title}</strong>
                <small>
                  {new Date(`${task.date}T00:00:00`).toLocaleDateString('en', {
                    day: 'numeric',
                    month: 'short',
                  })}{' '}
                  · {plan.goals.find((goal) => goal.id === task.goal)?.title || 'No linked goal'}
                </small>
              </div>
              <span
                className={`ui-badge quarter-task-status status-${task.status.toLowerCase().replace(' ', '-')}`}
              >
                {task.status}
              </span>
              <Button
                className="quarter-task-edit"
                variant="secondary"
                aria-label={`Edit ${task.title}`}
                onClick={() => {
                  setTaskEditor({ ...task });
                  setTaskError('');
                }}
              >
                ⋯
              </Button>
            </div>
          ))
        ) : (
          <EmptyState
            title="No tasks scheduled"
            description="Start from a monthly milestone and choose a date."
          />
        )}
      </Card>
      <p className="quarter-note">
        Your quarter plan, goals, and task progress are saved in this browser for your account.
      </p>

      <Modal
        open={!!editor}
        onClose={closeEditor}
        title={
          editor?.kind === 'quarter'
            ? saved
              ? `Edit Q${q} plan`
              : `Create Q${q} plan`
            : editor?.goal
              ? 'Edit quarterly goal'
              : 'Add quarterly goal'
        }
      >
        {editor && (
          <form className="ui-form" onSubmit={save}>
            {editor.kind === 'quarter' ? (
              <>
                <p className="quarter-modal-description">
                  {ranges[q - 1]} 2027 · {quarterDays[q - 1]} days
                </p>
                {editor.saveFirst && (
                  <p className="quarter-modal-save-first" role="status">
                    Save the quarter plan before adding goals.
                  </p>
                )}
                <label>
                  Quarter theme
                  <input
                    name="theme"
                    defaultValue={saved?.theme || quarters[q - 1]}
                    placeholder="Your theme"
                    maxLength={120}
                    required
                    autoFocus
                  />
                </label>
                <label>
                  Quarter focus
                  <textarea
                    name="focus"
                    defaultValue={saved?.focus || ''}
                    placeholder="What outcomes matter most?"
                    maxLength={1500}
                    rows={3}
                  />
                </label>
                <div className="quarter-modal-months">
                  {months.map((month, index) => (
                    <label key={month}>
                      {month} milestone
                      <textarea
                        name={`month${index}`}
                        defaultValue={saved?.months?.[index] || ''}
                        placeholder={`Define a specific result for ${month}.`}
                        maxLength={500}
                        rows={3}
                      />
                    </label>
                  ))}
                </div>
              </>
            ) : (
              <>
                <label>
                  Goal title
                  <input
                    name="title"
                    defaultValue={editor.goal?.title || ''}
                    placeholder="e.g. Complete a React MVP"
                    maxLength={160}
                    required
                    autoFocus
                  />
                </label>
                <label>
                  Life area
                  <select name="category" defaultValue={editor.goal?.category || categories[0]}>
                    {categories.map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Measurable target / success criteria
                  <textarea
                    name="target"
                    defaultValue={editor.goal?.target || ''}
                    placeholder="A working MVP deployed by the end of March."
                    maxLength={500}
                    required
                    rows={3}
                  />
                </label>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <div
              className={`ui-form__actions${editor.kind === 'goal' && editor.goal ? ' quarter-goal-form-actions' : ''}`}
            >
              {editor.kind === 'goal' && editor.goal && (
                <Button type="button" variant="danger" onClick={deleteGoal}>
                  Delete goal
                </Button>
              )}
              <Button type="button" variant="secondary" onClick={closeEditor}>
                Cancel
              </Button>
              <Button type="submit">
                {editor.kind === 'quarter' ? 'Save quarter plan' : 'Save goal'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
      <TaskEditorModal
        date={quarterStart}
        error={taskError}
        goals={plan.goals}
        onChange={setTaskEditor}
        onClose={closeTaskEditor}
        onDelete={taskEditor?.id ? deleteTask : undefined}
        onSave={saveTask}
        task={taskEditor}
      />
    </section>
  );
}
