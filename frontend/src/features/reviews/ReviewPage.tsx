import { errorMessage } from '../../lib/errors';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useRequiredUser } from '../auth/authState.js';
import { planningDate, statistics, readPlan } from '../dashboard/planner.js';
import { usePlanState } from '../planner/usePlanState';
import type { Task } from '../planner/planner.types';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import './reviews.scss';

const reviewTypes = ['weekly', 'monthly', 'quarterly', 'annual'];

function isValidPlannerDate(value: string | null): value is string {
  if (!value || !/^2027-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return (
    parsed.getFullYear() === 2027 &&
    parsed.getMonth() + 1 === Number(value.slice(5, 7)) &&
    parsed.getDate() === Number(value.slice(8, 10))
  );
}

function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function mondayOf(value: string) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return isoDate(date);
}

function reviewKey(type: string, date: string) {
  if (type === 'weekly') return `weekly:${mondayOf(date)}`;
  if (type === 'monthly') return `monthly:${date.slice(0, 7)}`;
  if (type === 'quarterly') return `quarterly:Q${Math.ceil(Number(date.slice(5, 7)) / 3)}`;
  return 'annual:2027';
}

function reviewLabel(type: string, date: string) {
  if (type === 'weekly')
    return `Week of ${new Date(`${mondayOf(date)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  if (type === 'monthly')
    return new Date(`${date.slice(0, 7)}-01T00:00:00`).toLocaleDateString('en', {
      month: 'long',
      year: 'numeric',
    });
  if (type === 'quarterly') return `Q${Math.ceil(Number(date.slice(5, 7)) / 3)} review`;
  return '2027 year-end review';
}

function scopedTasks(tasks: Task[], type: string, date: string) {
  const key = type === 'weekly' ? mondayOf(date) : '';
  return tasks.filter((task) => {
    if (type === 'annual') return task.date.startsWith('2027-');
    if (type === 'quarterly')
      return (
        Math.ceil(Number(task.date.slice(5, 7)) / 3) === Math.ceil(Number(date.slice(5, 7)) / 3)
      );
    if (type === 'monthly') return task.date.slice(0, 7) === date.slice(0, 7);
    return mondayOf(task.date) === key;
  });
}

export default function ReviewPage() {
  const user = useRequiredUser();
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loaded] = useState(() => {
    try {
      return { plan: readPlan(window.localStorage, user) };
    } catch (readError) {
      return { error: errorMessage(readError) };
    }
  });
  const [plan, setPlan] = usePlanState(loaded.plan ?? null, user);
  const dateParam = params.get('date');
  const date = isValidPlannerDate(dateParam) ? dateParam : planningDate(user.demo);
  const typeParam = params.get('type');
  const type = typeParam && reviewTypes.includes(typeParam) ? typeParam : 'weekly';

  useEffect(() => {
    const refresh = () => {
      try {
        setPlan(readPlan(window.localStorage, user));
        setError('');
      } catch (refreshError) {
        setError(`Saved planner data could not be refreshed: ${errorMessage(refreshError)}`);
      }
    };
    window.addEventListener('quarterpath:plan-updated', refresh);
    return () => window.removeEventListener('quarterpath:plan-updated', refresh);
  }, [user, setPlan]);

  if (!plan)
    return (
      <section className="page">
        <h1>Reviews unavailable</h1>
        <p role="alert">{loaded.error}</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </section>
    );

  const key = reviewKey(type, date);
  const saved = plan.reviews.find((item) => item.key === key);
  const tasks = scopedTasks(plan.tasks, type, date);
  const totals = statistics(tasks);
  const history = plan.reviews
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.key.localeCompare(a.key));

  function changePeriod(nextType: string, nextDate = date) {
    setParams({ type: nextType, date: nextDate });
    setError('');
    setNotice('');
  }

  function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const record = {
      key,
      type,
      date,
      wins: values.wins.trim(),
      challenges: values.challenges.trim(),
      next: values.next.trim(),
      updatedAt: new Date().toISOString(),
    };
    try {
      const current = readPlan(window.localStorage, user);
      const nextPlan = {
        ...current,
        reviews: [...current.reviews.filter((item) => item.key !== key), record],
      };
      window.localStorage.setItem(`quarterpath.planner.${user.id}`, JSON.stringify(nextPlan));
      setPlan(nextPlan);
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
      setError('');
      setNotice('Review saved.');
    } catch {
      setError(
        'Unable to save this review in the browser. Your draft is unchanged; please try again.',
      );
    }
  }

  return (
    <section className="page reviews-page">
      <div className="reviews-page-head">
        <div>
          <p className="eyebrow">Continuous improvement</p>
          <h1>Review &amp; reflect</h1>
          <p className="lede">
            Use recurring reviews to assess results, capture lessons and adapt your next plan.
          </p>
        </div>
      </div>
      {notice && (
        <p className="reviews-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="reviews-error" role="alert">
          {error}
        </p>
      )}
      <div className="reviews-grid">
        <Card>
          <div className="review-card-head">
            <div>
              <h2>{reviewLabel(type, date)}</h2>
              <p>
                {totals.completed} of {totals.total} scheduled tasks completed ·{' '}
                {totals.total ? `${totals.rate}%` : 'No tasks'}
              </p>
            </div>
            <span className={`ui-badge ${saved ? 'ui-badge--green' : ''}`}>
              {saved ? 'Saved review' : 'Draft'}
            </span>
          </div>
          <form className="ui-form review-form" key={key} onSubmit={saveReview}>
            <div className="review-period-fields">
              <label htmlFor="review-type">
                Review level
                <select
                  id="review-type"
                  value={type}
                  onChange={(event) => changePeriod(event.target.value)}
                >
                  {reviewTypes.map((value) => (
                    <option value={value} key={value}>
                      {value[0].toUpperCase() + value.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="review-date">
                Date in period
                <input
                  id="review-date"
                  type="date"
                  min="2027-01-01"
                  max="2027-12-31"
                  value={date}
                  onChange={(event) => {
                    if (isValidPlannerDate(event.target.value))
                      changePeriod(type, event.target.value);
                  }}
                />
              </label>
            </div>
            <label>
              What went well?
              <textarea
                name="wins"
                defaultValue={saved?.wins || ''}
                placeholder="Capture achievements and outcomes."
                maxLength={2000}
                rows={4}
              />
            </label>
            <label>
              What didn't go to plan?
              <textarea
                name="challenges"
                defaultValue={saved?.challenges || ''}
                placeholder="Identify blockers, missed commitments and lessons."
                maxLength={2000}
                rows={4}
              />
            </label>
            <label>
              What will I change next?
              <textarea
                name="next"
                defaultValue={saved?.next || ''}
                placeholder="Write the next actions and decisions."
                maxLength={2000}
                rows={4}
              />
            </label>
            <div className="ui-form__actions">
              <Button type="submit">Save review</Button>
            </div>
          </form>
        </Card>
        <Card>
          <div className="review-card-head">
            <div>
              <h2>Review history</h2>
              <p>Saved reflections across 2027</p>
            </div>
          </div>
          <div className="review-history">
            {history.length ? (
              history.map((record) => (
                <button
                  type="button"
                  className={`review-history-item ${record.key === key ? 'active' : ''}`}
                  key={record.key}
                  onClick={() => changePeriod(record.type, record.date)}
                >
                  <strong>{reviewLabel(record.type, record.date)}</strong>
                  <small>{record.type} reflection</small>
                </button>
              ))
            ) : (
              <EmptyState
                title="No reviews saved"
                description="Create your first weekly or monthly reflection."
              />
            )}
          </div>
          <div className="review-divider" />
          <h3>Suggested review cadence</h3>
          <div className="review-cadence">
            <div>
              <strong>Weekly · 10–15 min</strong>
              <small>Review actions, blockers and next week.</small>
            </div>
            <div>
              <strong>Monthly · 30 min</strong>
              <small>Check milestone outcomes and rebalance workload.</small>
            </div>
            <div>
              <strong>Quarterly · 60 min</strong>
              <small>Confirm results and create the next quarter’s plan.</small>
            </div>
            <div>
              <strong>Year-end</strong>
              <small>Reflect on 2027 and create your 2028 vision.</small>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
