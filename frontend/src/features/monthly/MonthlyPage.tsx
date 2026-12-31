import { errorMessage } from '../../lib/errors';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useRequiredUser } from '../auth/authState.js';
import { planningDate, quarters, readPlan, statistics } from '../dashboard/planner.js';
import { usePlanState } from '../planner/usePlanState';
import type { SessionUser } from '../auth/auth.types';
import type { Plan, Task } from '../planner/planner.types';
import { categories, selectedMonth, updatePlan } from '../quarters/quarterPlan.js';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import ProgressBar from '../../components/ui/ProgressBar';
import TaskEditorModal from '../daily/TaskEditorModal';
import './monthly.scss';

const monthNames = Array.from({ length: 12 }, (_, index) =>
  new Date(2027, index, 1).toLocaleString('en', { month: 'long' }),
);
const statuses = ['Planned', 'In progress', 'Completed'];

function isValidPlannerDate(value: string) {
  if (!/^2027-\d{2}-\d{2}$/.test(value || '')) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return (
    parsed.getFullYear() === 2027 &&
    parsed.getMonth() + 1 === Number(value.slice(5, 7)) &&
    parsed.getDate() === Number(value.slice(8, 10))
  );
}

function monthDate(month: number) {
  return `2027-${String(month).padStart(2, '0')}-01`;
}

export default function MonthlyPage() {
  const user = useRequiredUser();
  const [params, setParams] = useSearchParams();
  const fallback = Number(planningDate(user.demo).slice(5, 7));
  const month = selectedMonth(params.get('month'), fallback);
  return (
    <MonthlyWorkspace
      key={`${user.id}-${month}`}
      user={user}
      month={month}
      selectMonth={(value) => setParams({ month: String(value) })}
    />
  );
}

function MonthlyWorkspace({
  user,
  month,
  selectMonth,
}: {
  user: SessionUser;
  month: number;
  selectMonth: (month: number) => void;
}) {
  const [loaded] = useState(() => {
    try {
      return { plan: readPlan(window.localStorage, user) };
    } catch (error) {
      return { error: errorMessage(error) };
    }
  });
  const [plan, setPlan] = usePlanState(loaded.plan ?? null, user);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [task, setTask] = useState<Task | null>(null);
  const [error, setError] = useState('');
  const [taskError, setTaskError] = useState('');
  const [rowError, setRowError] = useState('');
  const [notice, setNotice] = useState('');
  const monthIndex = month - 1;
  const quarter = Math.floor(monthIndex / 3) + 1;
  const quarterMonthIndex = monthIndex % 3;
  const selectedDate = monthDate(month);
  const quarterPlan = plan?.quarters?.[quarter];
  const monthTasks = (plan?.tasks || [])
    .filter((item) => item.date?.startsWith(`2027-${String(month).padStart(2, '0')}-`))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  const totals = statistics(monthTasks);
  const days = [...new Set(monthTasks.map((item) => item.date))];

  useEffect(() => {
    if (!plan) return undefined;
    const refresh = () => {
      try {
        setPlan(readCurrentPlan(user));
      } catch (refreshError) {
        setNotice(`Saved planner data could not be refreshed: ${errorMessage(refreshError)}`);
      }
    };
    window.addEventListener('quarterpath:plan-updated', refresh);
    return () => window.removeEventListener('quarterpath:plan-updated', refresh);
  }, [plan, user, setPlan]);

  if (!plan)
    return (
      <section className="page">
        <h1>Monthly planner unavailable</h1>
        <p role="alert">{loaded.error || 'Saved planner data could not be read.'}</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </section>
    );

  function persist(update: (plan: Plan) => Plan, message: string) {
    try {
      const next = updatePlan(window.localStorage, user, update);
      setPlan(next);
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setNotice(message);
      setError('');
      setTaskError('');
      setMilestoneOpen(false);
      setTask(null);
    } catch {
      setError('Unable to save in this browser. Your changes are still here; please try again.');
    }
  }

  function saveMilestone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('milestone');
    persist(
      (latest) => ({
        ...latest,
        quarters: {
          ...latest.quarters,
          [quarter]: {
            theme: latest.quarters?.[quarter]?.theme || quarters[quarter - 1],
            focus: latest.quarters?.[quarter]?.focus || '',
            months: [0, 1, 2].map((index) =>
              index === quarterMonthIndex
                ? String(value).trim()
                : latest.quarters?.[quarter]?.months?.[index] || '',
            ),
          },
        },
      }),
      'Monthly milestone saved.',
    );
  }

  function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plan || !task) return;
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
    const goal = plan.goals.find((item) => item.id === values.goal);
    if (goal && goal.q !== quarter) {
      setTaskError('Choose a goal from the same quarter as the task date.');
      return;
    }
    const nextTask = {
      id: task.id || crypto.randomUUID(),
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
        tasks: task.id
          ? latest.tasks.map((item) => (item.id === task.id ? nextTask : item))
          : [...latest.tasks, nextTask],
      }));
      setPlan(next);
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setTask(null);
      setTaskError('');
      setNotice(task.id ? 'Task updated.' : 'Task scheduled.');
    } catch {
      setTaskError(
        'Unable to save the task in this browser. Your draft is unchanged; please try again.',
      );
    }
  }

  function deleteTask() {
    if (!task?.id || !window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    const currentTask = task;
    try {
      const next = updatePlan(window.localStorage, user, (latest) => ({
        ...latest,
        tasks: latest.tasks.filter((item) => item.id !== currentTask.id),
      }));
      setPlan(next);
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setTask(null);
      setTaskError('');
      setNotice('Task deleted.');
    } catch {
      setTaskError('Unable to delete the task in this browser. Please try again.');
    }
  }

  function changeTaskDate(nextDate: string) {
    if (!plan || !task) return;
    const eligibleGoals = plan.goals.filter(
      (goal) => goal.q === Math.ceil(Number(nextDate.slice(5, 7)) / 3),
    );
    setTask({
      ...task,
      date: nextDate,
      goal: eligibleGoals.some((goal) => goal.id === task.goal) ? task.goal : '',
    });
  }

  function toggleTaskCompletion(item: Task) {
    const status = item.status === 'Completed' ? 'Planned' : 'Completed';
    try {
      const next = updatePlan(window.localStorage, user, (latest) => ({
        ...latest,
        tasks: latest.tasks.map((current) =>
          current.id === item.id
            ? { ...current, status, completedOn: status === 'Completed' ? item.date : '' }
            : current,
        ),
      }));
      setPlan(next);
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setNotice(status === 'Completed' ? 'Task marked completed.' : 'Task reopened.');
      setRowError('');
    } catch {
      setRowError('Unable to update this task in the browser. Please try again.');
    }
  }

  return (
    <section className="page monthly-planner">
      <div className="monthly-page-head">
        <div>
          <p className="eyebrow">Monthly planner</p>
          <h1>{monthNames[monthIndex]} 2027</h1>
          <p className="lede">
            Q{quarter} · {quarterPlan?.theme || quarters[quarter - 1]}
          </p>
        </div>
        <div className="monthly-head-actions">
          <label className="visually-hidden" htmlFor="monthly-select">
            Select month
          </label>
          <select
            id="monthly-select"
            value={month}
            onChange={(event) => selectMonth(Number(event.target.value))}
          >
            {monthNames.map((name, index) => (
              <option value={index + 1} key={name}>
                {name}
              </option>
            ))}
          </select>
          <Button
            onClick={() => {
              setTask({
                id: '',
                title: '',
                date: selectedDate,
                category: categories[0],
                goal: '',
                priority: 'Medium',
                status: statuses[0],
                completedOn: '',
                notes: '',
              });
              setTaskError('');
            }}
          >
            ＋ Add task
          </Button>
        </div>
      </div>
      <p className="monthly-notice" role="status">
        {notice}
      </p>
      {rowError && (
        <p className="monthly-error" role="alert">
          {rowError}
        </p>
      )}
      <Card className="monthly-milestone">
        <div className="monthly-milestone-head">
          <h2>Monthly milestone</h2>
          <Button
            variant="secondary"
            onClick={() => {
              setError('');
              setMilestoneOpen(true);
            }}
          >
            Edit milestone
          </Button>
        </div>
        <p className="monthly-milestone-copy">
          {quarterPlan?.months?.[quarterMonthIndex] ||
            `What would you like to accomplish by the end of ${monthNames[monthIndex]}?`}
        </p>
        <ProgressBar
          label={`${totals.completed} of ${totals.total} tasks completed`}
          value={totals.rate}
          displayValue={totals.total ? `${totals.rate}%` : '—'}
        />
      </Card>
      <div className="monthly-tabs" role="group" aria-label="Months in this quarter">
        {[0, 1, 2].map((offset) => {
          const monthNumber = (quarter - 1) * 3 + offset + 1;
          return (
            <button
              type="button"
              className={month === monthNumber ? 'active' : ''}
              aria-pressed={month === monthNumber}
              key={monthNumber}
              onClick={() => selectMonth(monthNumber)}
            >
              {monthNames[monthNumber - 1]}
            </button>
          );
        })}
      </div>
      <div className="monthly-section-head">
        <h2>Daily plans</h2>
        <Link
          className="ui-button ui-button--secondary"
          to={`/dashboard/daily?date=${selectedDate}`}
        >
          Open calendar
        </Link>
      </div>
      <Card className={`monthly-day-list${days.length ? '' : ' monthly-day-list--empty'}`}>
        {days.length ? (
          days.map((date) => {
            const dateTasks = monthTasks.filter((item) => item.date === date);
            const day = new Date(`${date}T00:00:00`);
            const dayLabel = `${day.toLocaleDateString('en', { weekday: 'long' })} ${day.getDate()} ${day.toLocaleDateString('en', { month: 'short' })}`;
            return (
              <section className="monthly-day" key={date}>
                <div className="monthly-day-head">
                  <h3>{dayLabel}</h3>
                  <Link className="ui-button ui-button--ghost" to={`/dashboard/daily?date=${date}`}>
                    View day
                  </Link>
                </div>
                {dateTasks.map((item) => (
                  <div className="monthly-task-row" key={item.id}>
                    <Button
                      className={`monthly-task-complete ${item.status === 'Completed' ? 'is-completed' : ''}`}
                      variant="secondary"
                      type="button"
                      aria-label={`${item.status === 'Completed' ? 'Reopen' : 'Complete'} ${item.title}`}
                      aria-pressed={item.status === 'Completed'}
                      onClick={() => toggleTaskCompletion(item)}
                    >
                      {item.status === 'Completed' ? '✓' : ''}
                    </Button>
                    <div
                      className={`monthly-task-copy ${item.status === 'Completed' ? 'is-completed' : ''}`}
                    >
                      <strong>{item.title}</strong>
                      <small>
                        {item.category} ·{' '}
                        {plan.goals.find((goal) => goal.id === item.goal)?.title ||
                          'No linked goal'}
                      </small>
                    </div>
                    <span
                      className={`monthly-task-priority priority-${(item.priority || 'Medium').toLowerCase()}`}
                    >
                      {item.priority || 'Medium'}
                    </span>
                    <Button
                      className="monthly-task-edit"
                      variant="secondary"
                      aria-label={`Edit ${item.title}`}
                      onClick={() => {
                        setTask({ ...item });
                        setTaskError('');
                      }}
                    >
                      ⋯
                    </Button>
                  </div>
                ))}
              </section>
            );
          })
        ) : (
          <EmptyState
            title="No tasks scheduled"
            description={`Choose your first day in ${monthNames[monthIndex]}.`}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setTask({
                    id: '',
                    title: '',
                    date: selectedDate,
                    category: categories[0],
                    goal: '',
                    priority: 'Medium',
                    status: statuses[0],
                    completedOn: '',
                    notes: '',
                  });
                  setTaskError('');
                }}
              >
                Schedule a task
              </Button>
            }
          />
        )}
      </Card>
      <Modal
        open={milestoneOpen}
        onClose={() => {
          setMilestoneOpen(false);
          setError('');
        }}
        title={`${monthNames[monthIndex]} milestone`}
      >
        <p className="monthly-modal-description">
          {quarterPlan
            ? `Q${quarter} · ${quarterPlan.theme}`
            : `Saving creates a Q${quarter} plan with the theme “${quarters[quarter - 1]}”.`}
        </p>
        <form className="ui-form" onSubmit={saveMilestone}>
          <label>
            Milestone
            <textarea
              name="milestone"
              defaultValue={quarterPlan?.months?.[quarterMonthIndex] || ''}
              placeholder="What result are you aiming for?"
              maxLength={500}
              rows={4}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="ui-form__actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setMilestoneOpen(false);
                setError('');
              }}
            >
              Cancel
            </Button>
            <Button type="submit">Save milestone</Button>
          </div>
        </form>
      </Modal>
      <TaskEditorModal
        date={selectedDate}
        error={taskError}
        goals={plan.goals}
        onChange={(nextTask) => {
          if (nextTask.date !== task?.date) changeTaskDate(nextTask.date);
          else setTask(nextTask);
        }}
        onClose={() => {
          setTask(null);
          setTaskError('');
        }}
        onDelete={task?.id ? deleteTask : undefined}
        onSave={saveTask}
        task={task}
      />
    </section>
  );
}

function readCurrentPlan(user: SessionUser) {
  return readPlan(window.localStorage, user);
}
