import { errorMessage } from '../../lib/errors';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import TaskEditorModal from './TaskEditorModal';
import { useRequiredUser } from '../auth/authState.js';
import { planningDate, statistics, readPlan } from '../dashboard/planner.js';
import { usePlanState } from '../planner/usePlanState';
import type { SessionUser } from '../auth/auth.types';
import type { Plan, Task } from '../planner/planner.types';
import { categories, updatePlan } from '../quarters/quarterPlan.js';
import './daily.scss';

const statuses = ['Planned', 'In progress', 'Completed'];
function isValidDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return (
    date.getFullYear() === Number(value.slice(0, 4)) &&
    date.getMonth() + 1 === Number(value.slice(5, 7)) &&
    date.getDate() === Number(value.slice(8, 10)) &&
    value.startsWith('2027-')
  );
}

function toISO(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  },
) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', options);
}

function NewTask(date: string): Task {
  return {
    id: '',
    title: '',
    date,
    category: categories[0],
    goal: '',
    priority: 'Medium',
    status: 'Planned',
    completedOn: '',
    notes: '',
  };
}

export default function DailyPage() {
  const user = useRequiredUser();
  const [params, setParams] = useSearchParams();
  const requestedDate = params.get('date');
  const selectedDate = isValidDate(requestedDate) ? requestedDate : planningDate(user.demo);
  return (
    <DailyWorkspace
      key={`${user.id}-${selectedDate}`}
      user={user}
      date={selectedDate}
      params={params}
      setParams={setParams}
    />
  );
}

function DailyWorkspace({
  user,
  date,
  params,
  setParams,
}: {
  user: SessionUser;
  date: string;
  params: URLSearchParams;
  setParams: ReturnType<typeof useSearchParams>[1];
}) {
  const [loaded] = useState(() => {
    try {
      return { plan: readPlan(window.localStorage, user) };
    } catch (error) {
      return { error: errorMessage(error) };
    }
  });
  const [plan, setPlan] = usePlanState(loaded.plan ?? null, user);
  const [editor, setEditor] = useState<Task | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const month = Number(date.slice(5, 7)) - 1;
  const monthStart = new Date(2027, month, 1);
  const daysInMonth = new Date(2027, month + 1, 0).getDate();
  const firstOffset = (monthStart.getDay() + 6) % 7;
  const totalCells = Math.ceil((firstOffset + daysInMonth) / 7) * 7;
  const dayTasks = plan?.tasks.filter((task) => task.date === date) || [];
  const dayStats = statistics(dayTasks);
  const completedOnDate =
    plan?.tasks.filter((task) => task.status === 'Completed' && task.completedOn === date) || [];
  const rescheduledCompletions = completedOnDate.filter((task) => task.date !== date);

  useEffect(() => {
    if (!plan) return;
    const taskId = params.get('task');
    if (taskId) {
      const task = plan.tasks.find((item) => item.id === taskId);
      if (task) setEditor({ ...task });
    } else if (params.get('add') === '1') {
      setEditor(NewTask(date));
    }
  }, [date, params, plan]);

  useEffect(() => {
    const refresh = () => {
      try {
        setPlan(readPlan(window.localStorage, user));
      } catch {
        setNotice('Saved planner data could not be refreshed.');
      }
    };
    window.addEventListener('quarterpath:plan-updated', refresh);
    return () => window.removeEventListener('quarterpath:plan-updated', refresh);
  }, [user, setPlan]);

  if (!plan)
    return (
      <section className="page">
        <h1>Daily planner unavailable</h1>
        <p role="alert">{loaded.error}</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </section>
    );

  function clearEditorQuery() {
    if (params.has('task') || params.has('add')) setParams({ date });
  }

  function closeEditor() {
    setEditor(null);
    setError('');
    clearEditorQuery();
  }

  function openEditor(task: Task | null) {
    setEditor(task ? { ...task } : NewTask(date));
    setError('');
    setNotice('');
  }

  function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plan || !editor) return;
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (!values.title.trim()) {
      setError('Enter a task title.');
      return;
    }
    if (!isValidDate(values.date)) {
      setError('Choose a valid date in 2027.');
      return;
    }
    if (values.completedOn && !isValidDate(values.completedOn)) {
      setError('Choose a valid completion date in 2027.');
      return;
    }
    const goal = plan.goals.find((item) => item.id === values.goal);
    if (goal && goal.q !== Math.ceil(Number(values.date.slice(5, 7)) / 3)) {
      setError('Choose a goal from the same quarter as the task date.');
      return;
    }
    const task = {
      id: editor.id || crypto.randomUUID(),
      title: values.title.trim(),
      date: values.date,
      category: values.category,
      goal: values.goal,
      priority: values.priority,
      status: values.status,
      completedOn: values.status === 'Completed' ? values.completedOn || date : values.completedOn,
      notes: values.notes.trim(),
    };
    persist(
      (latest) => ({
        ...latest,
        tasks: editor.id
          ? latest.tasks.map((item) => (item.id === editor.id ? task : item))
          : [...latest.tasks, task],
      }),
      editor.id ? 'Task updated.' : 'Task scheduled.',
    );
  }

  function persist(update: (plan: Plan) => Plan, message: string) {
    clearEditorQuery();
    try {
      setPlan(updatePlan(window.localStorage, user, update));
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setEditor(null);
      setError('');
      setNotice(message);
    } catch {
      setError('Unable to save in this browser. Your changes are still here; please try again.');
    }
  }

  function changeStatus(task: Task, status: string) {
    persist(
      (latest) => ({
        ...latest,
        tasks: latest.tasks.map((item) =>
          item.id === task.id
            ? {
                ...item,
                status,
                completedOn:
                  status === 'Completed'
                    ? item.status === 'Completed'
                      ? item.completedOn || date
                      : date
                    : '',
              }
            : item,
        ),
      }),
      status === 'Completed' ? 'Task marked completed.' : 'Task status updated.',
    );
  }

  function deleteTask() {
    if (!editor?.id || !window.confirm(`Delete "${editor.title}"? This cannot be undone.`)) return;
    const currentEditor = editor;
    persist(
      (latest) => ({
        ...latest,
        tasks: latest.tasks.filter((item) => item.id !== currentEditor.id),
      }),
      'Task deleted.',
    );
  }

  function selectDate(value: string) {
    if (isValidDate(value)) setParams({ date: value });
  }

  function shiftMonth(amount: number) {
    const next = new Date(2027, month + amount, 1);
    selectDate(toISO(next));
  }

  const weekStart = new Date(`${date}T00:00:00`);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  return (
    <section className="page daily-planner">
      <p className="eyebrow">Daily execution</p>
      <div className="daily-page-head">
        <div>
          <h1>Daily planner</h1>
          <p className="lede">
            Choose any day in 2027 to view your scheduled tasks and completion activity.
          </p>
        </div>
        <Button onClick={() => openEditor(null)}>＋ Add task</Button>
      </div>
      <p className="daily-notice" role="status">
        {notice}
      </p>
      <div className="daily-layout">
        <Card className="daily-calendar-card">
          <div className="daily-calendar-head">
            <div>
              <h2>{monthStart.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h2>
              <p>Q{Math.floor(month / 3) + 1} · Select a date</p>
            </div>
            <div className="daily-calendar-actions">
              <Button
                variant="secondary"
                aria-label="Previous month"
                disabled={month === 0}
                onClick={() => shiftMonth(-1)}
              >
                ‹
              </Button>
              <Button
                variant="secondary"
                aria-label="Next month"
                disabled={month === 11}
                onClick={() => shiftMonth(1)}
              >
                ›
              </Button>
            </div>
          </div>
          <div
            className="daily-calendar"
            role="group"
            aria-label={monthStart.toLocaleDateString('en', { month: 'long', year: 'numeric' })}
          >
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <span className="daily-calendar-weekday" role="columnheader" key={day}>
                {day}
              </span>
            ))}
            {Array.from({ length: totalCells }, (_, index) => {
              const dayNumber = index - firstOffset + 1;
              if (dayNumber < 1 || dayNumber > daysInMonth)
                return (
                  <span className="daily-calendar-blank" aria-hidden="true" key={`blank-${index}`}>
                    –
                  </span>
                );
              const dayDate = `2027-${String(month + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
              const tasks = plan.tasks.filter((task) => task.date === dayDate);
              const counts = statistics(tasks);
              return (
                <button
                  className={`daily-calendar-day ${date === dayDate ? 'is-selected' : ''}`}
                  type="button"
                  aria-pressed={date === dayDate}
                  aria-label={`${formatDate(dayDate)}, ${counts.total} scheduled, ${counts.completed} completed`}
                  onClick={() => selectDate(dayDate)}
                  key={dayDate}
                >
                  <strong>{dayNumber}</strong>
                  <span aria-hidden="true">
                    {counts.completed ? <i className="is-completed" /> : null}
                    {counts.outstanding ? <i className="is-outstanding" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="daily-calendar-legend">
            <span>
              <i className="is-completed" />
              Completed
            </span>
            <span>
              <i className="is-outstanding" />
              Outstanding
            </span>
          </div>
          <div className="daily-divider" />
          <div className="daily-date-jump">
            <label htmlFor="daily-date-jump">Jump to date</label>
            <input
              id="daily-date-jump"
              type="date"
              min="2027-01-01"
              max="2027-12-31"
              value={date}
              onChange={(event) => selectDate(event.target.value)}
            />
          </div>
          <div className="daily-divider" />
          <div className="daily-week-head">
            <div>
              <h3>Selected week</h3>
              <p>Monday to Sunday</p>
            </div>
          </div>
          <div className="daily-week-strip">
            {Array.from({ length: 7 }, (_, index) => {
              const day = new Date(weekStart);
              day.setDate(day.getDate() + index);
              const dayDate = toISO(day);
              const tasks = plan.tasks.filter((task) => task.date === dayDate);
              const counts = statistics(tasks);
              return (
                <button
                  type="button"
                  className={date === dayDate ? 'is-selected' : ''}
                  disabled={!isValidDate(dayDate)}
                  aria-label={`${formatDate(dayDate)}, ${counts.completed} of ${counts.total} completed`}
                  onClick={() => selectDate(dayDate)}
                  key={dayDate}
                >
                  <span>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}</span>
                  <strong>{day.getDate()}</strong>
                  <small>
                    {counts.completed}/{counts.total}
                  </small>
                </button>
              );
            })}
          </div>
        </Card>
        <Card className="daily-board-card">
          <div className="daily-board-head">
            <div>
              <span className="ui-badge ui-badge--green">
                Q{Math.floor(month / 3) + 1} ·{' '}
                {monthStart.toLocaleDateString('en', { month: 'long' })}
              </span>
              <h2>{formatDate(date)}</h2>
              <p>Tasks scheduled for the selected day.</p>
            </div>
            <Button variant="secondary" onClick={() => selectDate(planningDate(user.demo))}>
              {user.demo ? 'Demo day' : 'Today'}
            </Button>
          </div>
          <div className="daily-day-stats">
            <span>
              <strong>{dayStats.total}</strong>Scheduled
            </span>
            <span>
              <strong>{dayTasks.filter((task) => task.status === 'In progress').length}</strong>In
              progress
            </span>
            <span>
              <strong>{dayStats.completed}</strong>Completed
            </span>
            <span>
              <strong>{dayStats.total ? `${dayStats.rate}%` : '—'}</strong>Rate
            </span>
          </div>
          <div
            className="daily-progress-track"
            role="progressbar"
            aria-label="Selected day completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={dayStats.rate}
          >
            <span style={{ width: `${dayStats.rate}%` }} />
          </div>
          <div className="daily-divider" />
          <div className="daily-board">
            {statuses.map((status) => {
              const tasks = dayTasks.filter((task) => task.status === status);
              return (
                <section className="daily-lane" aria-label={status} key={status}>
                  <h3>
                    <i
                      className={`daily-status-dot status-${status.toLowerCase().replace(' ', '-')}`}
                    />
                    {status}
                    <span>{tasks.length}</span>
                  </h3>
                  {tasks.length ? (
                    tasks.map((task) => (
                      <article className="daily-lane-task" key={task.id}>
                        <h4>{task.title}</h4>
                        <span
                          className={`ui-badge ${task.priority === 'High' ? 'ui-badge--gold' : task.priority === 'Low' ? 'ui-badge--green' : ''}`}
                        >
                          {task.priority || 'Medium'}
                        </span>
                        <p>
                          {task.category}
                          {task.goal
                            ? ` · ${plan.goals.find((goal) => goal.id === task.goal)?.title || 'Linked goal'}`
                            : ''}
                        </p>
                        {task.completedOn && (
                          <p>
                            Logged:{' '}
                            {formatDate(task.completedOn, { month: 'short', day: 'numeric' })}
                          </p>
                        )}
                        <label className="daily-status-select">
                          <span className="visually-hidden">Status for {task.title}</span>
                          <select
                            value={task.status}
                            onChange={(event) => changeStatus(task, event.target.value)}
                          >
                            {statuses.map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </select>
                        </label>
                        <div className="daily-task-actions">
                          <Button variant="secondary" onClick={() => openEditor(task)}>
                            Edit
                          </Button>
                          {status !== 'Completed' && (
                            <Button variant="ghost" onClick={() => changeStatus(task, 'Completed')}>
                              ✓ Done
                            </Button>
                          )}
                        </div>
                      </article>
                    ))
                  ) : (
                    <div className="daily-lane-empty">No tasks</div>
                  )}
                </section>
              );
            })}
          </div>
          <section className="daily-completion-log">
            <div className="daily-divider" />
            <h3>Completion log for {formatDate(date, { month: 'short', day: 'numeric' })}</h3>
            <p>
              {completedOnDate.length} task{completedOnDate.length === 1 ? '' : 's'} recorded as
              completed on this date, regardless of scheduled date.
            </p>
            {rescheduledCompletions.map((task) => (
              <div className="daily-log-row" key={task.id}>
                <div>
                  <strong>{task.title}</strong>
                  <small>
                    Originally scheduled {formatDate(task.date, { month: 'short', day: 'numeric' })}
                  </small>
                </div>
                <span className="ui-badge ui-badge--green">{task.status}</span>
              </div>
            ))}
            <Button variant="secondary" onClick={() => openEditor(null)}>
              ＋ Schedule another task
            </Button>
          </section>
        </Card>
      </div>
      <TaskEditorModal
        date={date}
        error={error}
        goals={plan.goals}
        onChange={setEditor}
        onClose={closeEditor}
        onDelete={editor?.id ? deleteTask : undefined}
        onSave={saveTask}
        task={editor}
      />
    </section>
  );
}
