import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { downloadCsv, loadReport, loadPlan } from '../planner/planner.thunks';
import { selectExportingCsv, selectReport } from '../planner/planner.selectors';
import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useRequiredUser } from '../auth/authState.js';
import { planningDate, statistics } from '../dashboard/planner.js';
import { usePlanEditor } from '../planner/usePlanState';
import type { Task, ReportPeriod } from '../planner/planner.types';
import { categories, selectedQuarter } from '../quarters/quarterPlan.js';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import './reports.scss';

const months = Array.from({ length: 12 }, (_, index) =>
  new Date(2027, index, 1).toLocaleString('en', { month: 'long' }),
);
const statusNames = ['Completed', 'In progress', 'Planned'];
const statusColors = ['#376f56', '#d9b77b', '#dfe7df'];

function reportStatusCount(tasks: Task[], status: string) {
  return tasks.filter((task) => task.status === status).length;
}

function csvCell(value: unknown) {
  const text = String(value ?? '');
  const safe = /^[\t\r\n ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export default function ReportPage() {
  const dispatch = useAppDispatch();
  const exporting = useAppSelector(selectExportingCsv);
  const user = useRequiredUser();
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState('');
  const fallbackQuarter = Math.ceil(Number(planningDate(user.demo).slice(5, 7)) / 3);
  const selected =
    params.get('period') === 'all'
      ? 'all'
      : String(selectedQuarter(params.get('period'), fallbackQuarter));
  const { plan, failure } = usePlanEditor(user);

  const period: ReportPeriod = selected === 'all' ? 'annual' : (('Q' + selected) as ReportPeriod);
  const referenceDate = planningDate(user.demo);
  const query = useMemo(
    () =>
      user.demo || !plan?.version
        ? null
        : { owner: user.id, version: plan.version, period, asOf: referenceDate },
    [user.demo, user.id, plan?.version, period, referenceDate],
  );
  const cached = useAppSelector(selectReport);
  const current =
    query &&
    cached?.query.owner === query.owner &&
    cached.query.version === query.version &&
    cached.query.period === period &&
    cached.query.asOf === referenceDate
      ? cached
      : undefined;
  useEffect(() => {
    if (query && !current) void dispatch(loadReport(query));
  }, [dispatch, query, current]);
  const metrics = current?.metrics;
  if (!plan)
    return (
      <section className="page">
        <h1>Progress reports unavailable</h1>
        <p role="alert">{failure}</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </section>
    );

  const tasks =
    selected === 'all'
      ? plan.tasks
      : plan.tasks.filter(
          (task) => Math.ceil(Number(task.date.slice(5, 7)) / 3) === Number(selected),
        );
  const totals =
    metrics ??
    (selected === 'all'
      ? plan.dashboard?.annual
      : plan.dashboard?.quarters[Number(selected) - 1]) ??
    statistics(tasks);

  const dueTasks = tasks.filter((task) => task.date <= referenceDate);
  const dueStats = metrics?.due ?? statistics(dueTasks);
  const overdue =
    metrics?.overdue ??
    dueTasks.filter((task) => task.date < referenceDate && task.status !== 'Completed').length;
  const monthIndexes =
    selected === 'all'
      ? Array.from({ length: 12 }, (_, index) => index)
      : Array.from({ length: 3 }, (_, index) => (Number(selected) - 1) * 3 + index);
  const monthly = monthIndexes.map((month) => {
    const monthTasks = tasks.filter((task) => Number(task.date.slice(5, 7)) - 1 === month);
    return {
      ...(metrics?.months.find((item) => item.month === month + 1) ?? statistics(monthTasks)),
      month,
      tasks: monthTasks,
    };
  });
  const maxMonthly = Math.max(1, ...monthly.map((item) => item.total));
  const categoriesByStats =
    metrics?.categories ??
    categories.map((category) => {
      const areaTasks = tasks.filter((task) => task.category === category);
      return { category, ...statistics(areaTasks) };
    });
  const statusCounts = metrics
    ? [metrics.statuses.completed, metrics.statuses.in_progress, metrics.statuses.planned]
    : statusNames.map((status) => reportStatusCount(tasks, status));
  const statusValues = statusCounts.map((count) =>
    totals.total ? (count / totals.total) * 100 : 0,
  );
  const donutStops = statusValues.reduce<string[]>((stops, value, index) => {
    const start = index ? statusValues.slice(0, index).reduce((sum, item) => sum + item, 0) : 0;
    return [...stops, `${statusColors[index]} ${start}% ${start + value}%`];
  }, []);
  const completionMonths = monthIndexes.map((month) => ({
    month,
    count:
      metrics?.months.find((item) => item.month === month + 1)?.completedInMonth ??
      plan.tasks.filter(
        (task) =>
          task.status === 'Completed' &&
          task.completedOn &&
          Number(task.completedOn.slice(5, 7)) - 1 === month,
      ).length,
  }));
  const maxCompletions = Math.max(1, ...completionMonths.map((item) => item.count));
  const periodLabel =
    selected === 'all'
      ? 'Full year 2027'
      : `Q${selected} · ${['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'][Number(selected) - 1]}`;

  function setPeriod(value: string) {
    setParams({ period: value });
  }

  function demoCsv() {
    if (!plan) return '';
    const rows = [
      [
        'Task',
        'Scheduled date',
        'Quarter',
        'Goal',
        'Life area',
        'Priority',
        'Status',
        'Completed on',
        'Notes',
      ],
      ...tasks
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((task) => [
          task.title,
          task.date,
          `Q${Math.ceil(Number(task.date.slice(5, 7)) / 3)}`,
          plan.goals.find((goal) => goal.id === task.goal)?.title || '',
          task.category,
          task.priority,
          task.status,
          task.completedOn,
          task.notes,
        ]),
    ];
    return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  }
  async function exportCsv() {
    if (!plan || exporting) return;
    setError('');
    try {
      const csv = user.demo
        ? demoCsv()
        : await dispatch(
            downloadCsv({
              user,
              period,
              version: plan.version!,
            }),
          ).unwrap();
      const blob = new Blob(['\ufeff' + csv.replace(/^\ufeff/, '')], {
        type: 'text/csv;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `QuarterPath-2027-${selected === 'all' ? 'Annual' : `Q${selected}`}-Report.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError('');
    } catch (reason) {
      setError(
        typeof reason === 'string' ? reason : 'Unable to export the report in this browser.',
      );
    }
  }

  return (
    <section className="page reports-page">
      <div className="reports-page-head">
        <div>
          <p className="eyebrow">Measure what matters</p>
          <h1>Progress reports</h1>
          <p className="lede">
            Understand scheduled work, actual completions and the areas that need attention.
          </p>
        </div>
        <div className="reports-actions">
          <label className="visually-hidden" htmlFor="report-period">
            Report period
          </label>
          <select
            id="report-period"
            value={selected}
            disabled={exporting}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="all">Full year 2027</option>
            {[1, 2, 3, 4].map((quarter) => (
              <option value={quarter} key={quarter}>
                Q{quarter} · {['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'][quarter - 1]}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            onClick={exportCsv}
            disabled={exporting}
            aria-busy={exporting}
          >
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
          <Button onClick={() => window.print()}>Print report</Button>
        </div>
      </div>
      {current?.requestId && <p role="status">Updating report…</p>}
      {current?.error && query && (
        <div role="alert">
          <p>{current.error} Showing the loaded plan.</p>
          <Button onClick={() => dispatch(loadReport(query))}>Retry report</Button>
          <Button onClick={() => dispatch(loadPlan(user))}>Reload plan</Button>
        </div>
      )}
      {error && (
        <p className="reports-error" role="alert">
          {error}
        </p>
      )}
      <div className="report-hint">
        {periodLabel} · Metrics are grouped by scheduled date. Completion rate = completed tasks ÷
        scheduled tasks (including future tasks in this period). Empty periods have no completion
        rate.
      </div>
      <div className="stats reports-stats">
        {[
          ['Scheduled tasks', totals.total, 'In selected period'],
          ['Completed', totals.completed, 'Of scheduled tasks'],
          [
            'Outstanding',
            totals.outstanding,
            `${reportStatusCount(tasks, 'In progress')} currently in progress`,
          ],
          [
            'Completion rate',
            totals.total ? `${totals.rate}%` : '—',
            totals.total ? 'Completed ÷ scheduled' : 'No scheduled tasks',
          ],
        ].map(([label, value, caption]) => (
          <Card className="report-stat" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{caption}</small>
          </Card>
        ))}
      </div>
      <div className="report-hint">
        <strong>
          Execution to date (
          {new Date(`${referenceDate}T00:00:00`).toLocaleDateString('en', {
            day: 'numeric',
            month: 'short',
          })}
          ):
        </strong>{' '}
        {dueStats.completed}/{dueStats.total} due tasks completed ·{' '}
        {dueStats.total ? `${dueStats.rate}%` : 'No due tasks'} · {overdue} overdue outstanding
        (scheduled before reference date).
      </div>
      <div className="report-grid report-grid--primary">
        <Card>
          <div className="report-card-head">
            <div>
              <h2>Monthly execution</h2>
              <p>Scheduled vs completed task count</p>
            </div>
            <span className="ui-badge ui-badge--green">{periodLabel}</span>
          </div>
          <div
            className="report-bars"
            role="img"
            aria-label={monthly
              .map((item) => `${months[item.month]}: ${item.completed} of ${item.total} completed`)
              .join('; ')}
          >
            {monthly.map((item) => (
              <div className="report-bar-group" key={item.month}>
                <div
                  className="report-bar"
                  title={`Scheduled: ${item.total}`}
                  style={{ height: `${(item.total / maxMonthly) * 100}%` }}
                />
                <div
                  className="report-bar is-done"
                  title={`Completed: ${item.completed}`}
                  style={{ height: `${(item.completed / maxMonthly) * 100}%` }}
                />
              </div>
            ))}
          </div>
          <div className="report-axis">
            {monthly.map((item) => (
              <span key={item.month}>{months[item.month].slice(0, 3)}</span>
            ))}
          </div>
          <div className="report-legend">
            <span>Scheduled</span>
            <span>Completed</span>
          </div>
        </Card>
        <Card>
          <div className="report-card-head">
            <div>
              <h2>Task status</h2>
              <p>Distribution of scheduled work</p>
            </div>
          </div>
          <div className="report-status-chart">
            <div
              className={`report-donut ${totals.total ? '' : 'is-empty'}`}
              role="img"
              aria-label={statusNames
                .map((status, index) => `${status}: ${statusCounts[index]}`)
                .join('; ')}
              style={{
                background: totals.total ? `conic-gradient(${donutStops.join(', ')})` : '#e8ede7',
              }}
            >
              <div>
                <strong>{totals.total}</strong>
                <span>Total tasks</span>
              </div>
            </div>
            <div className="report-status-legend">
              {statusNames.map((status, index) => (
                <div key={status}>
                  <span>
                    <i style={{ background: statusColors[index] }} />
                    {status}
                  </span>
                  <strong>{statusCounts[index]}</strong>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
      <div className="report-grid">
        <Card>
          <div className="report-card-head">
            <div>
              <h2>Progress by life area</h2>
              <p>Completed / scheduled</p>
            </div>
          </div>
          <div className="report-horizontal-chart">
            {categoriesByStats.map((item) => (
              <div className="report-horizontal-row" key={item.category}>
                <span>{item.category}</span>
                <div>
                  <i style={{ width: `${item.rate}%` }} />
                </div>
                <strong>
                  {item.completed}/{item.total}
                </strong>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <div className="report-card-head">
            <div>
              <h2>Recorded completions</h2>
              <p>By actual logged date, regardless of scheduled period</p>
            </div>
          </div>
          <div className="report-horizontal-chart">
            {completionMonths.map((item) => (
              <div className="report-horizontal-row" key={item.month}>
                <span>{months[item.month].slice(0, 3)}</span>
                <div>
                  <i style={{ width: `${(item.count / maxCompletions) * 100}%` }} />
                </div>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <div className="report-section-head">
        <div>
          <h2>Monthly performance report</h2>
          <p>Exportable summary and completion breakdown.</p>
        </div>
      </div>
      <Card className="report-table-wrap report-table-wrap--monthly">
        <table className="report-table report-monthly-table">
          <thead>
            <tr>
              <th>Month</th>
              <th>Scheduled</th>
              <th>Completed</th>
              <th>In progress</th>
              <th>Planned</th>
              <th>Rate</th>
            </tr>
          </thead>
          <tbody>
            {monthly.map((item) => (
              <tr key={item.month}>
                <td>{months[item.month]}</td>
                <td>{item.total}</td>
                <td>{item.completed}</td>
                <td>{reportStatusCount(item.tasks, 'In progress')}</td>
                <td>{reportStatusCount(item.tasks, 'Planned')}</td>
                <td>{item.total ? `${item.rate}%` : '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td>{totals.total}</td>
              <td>{totals.completed}</td>
              <td>{reportStatusCount(tasks, 'In progress')}</td>
              <td>{reportStatusCount(tasks, 'Planned')}</td>
              <td>{totals.total ? `${totals.rate}%` : '—'}</td>
            </tr>
          </tfoot>
        </table>
      </Card>
      <div className="report-section-head">
        <div>
          <h2>Task-level report</h2>
          <p>{tasks.length} records in the selected period</p>
        </div>
      </div>
      <Card className="report-table-wrap">
        {tasks.length ? (
          <table className="report-table report-task-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Scheduled</th>
                <th>Life area</th>
                <th>Status</th>
                <th>Completed on</th>
              </tr>
            </thead>
            <tbody>
              {tasks
                .slice()
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((task) => (
                  <tr key={task.id}>
                    <td>{task.title}</td>
                    <td>{task.date}</td>
                    <td>{task.category}</td>
                    <td>
                      <span
                        className={`ui-badge ${task.status === 'Completed' ? 'ui-badge--green' : ''}`}
                      >
                        {task.status}
                      </span>
                    </td>
                    <td>{task.completedOn || '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : (
          <EmptyState
            title="No report records"
            description="Schedule tasks to populate your reports."
          />
        )}
      </Card>
    </section>
  );
}
