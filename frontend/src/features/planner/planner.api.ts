import type { ReportMetrics, ReportPeriod, ReportQuery } from './planner.types';
import { accountCsv, accountRequest } from '../../lib/apiClient';
import { readPlan } from '../dashboard/planner.js';
import type { SessionUser } from '../auth/auth.types';
import type { ListQuery, ListData, Plan, QuarterPlan, Goal, Task, Review } from './planner.types';

interface Snapshot {
  dashboard: Plan['dashboard'];
  id: string;
  year: 2027;
  version: number;
  vision: string;
  quarters: (QuarterPlan & { id: string; number: number })[];
  goals: (Pick<Goal, 'id' | 'title' | 'target'> & { quarterId: string; lifeArea: string })[];
  tasks: (Pick<Task, 'id' | 'title' | 'category' | 'notes'> & {
    scheduledDate: string;
    goalId: string | null;
    completedOn: string | null;
    priority: 'low' | 'medium' | 'high';
    status: 'planned' | 'in_progress' | 'completed';
  })[];
  reviews: (Pick<Review, 'type' | 'wins' | 'challenges' | 'updatedAt'> & {
    periodKey: string | null;
    selectedDate: string | null;
    periodStart: string;
    nextSteps: string;
  })[];
}
const priorities = { low: 'Low', medium: 'Medium', high: 'High' };
const statuses = { planned: 'Planned', in_progress: 'In progress', completed: 'Completed' };

const mapTask = ({
  scheduledDate,
  goalId,
  completedOn,
  status,
  priority,
  ...task
}: Snapshot['tasks'][number]): Task => ({
  ...task,
  date: scheduledDate,
  goal: goalId ?? '',
  completedOn: completedOn ?? '',
  status: statuses[status],
  priority: priorities[priority],
});
const mapReview = ({
  periodKey,
  selectedDate,
  periodStart,
  nextSteps,
  ...review
}: Snapshot['reviews'][number]): Review => ({
  ...review,
  key: periodKey ?? review.type + '-' + periodStart,
  date: selectedDate ?? periodStart,
  next: nextSteps,
});
function mapPlan(data: Snapshot): Plan {
  const numbers = new Map(data.quarters.map((q) => [q.id, q.number]));
  return {
    version: data.version,
    dashboard: data.dashboard,
    vision: data.vision,
    quarters: Object.fromEntries(
      data.quarters.map(({ number, theme, focus, months }) => [number, { theme, focus, months }]),
    ),
    goals: data.goals.map(({ quarterId, lifeArea, ...goal }) => ({
      ...goal,
      q: numbers.get(quarterId)!,
      category: lifeArea,
    })),
    tasks: data.tasks.map(mapTask),
    reviews: data.reviews.map(mapReview),
  };
}
const path = '/plans/2027';
type Counts = Record<'quarters' | 'goals' | 'tasks' | 'reviews', number>;
export interface Preview {
  version: number;
  receipt: string;
  current: Counts;
  incoming: Counts;
}
export type Edit =
  | { kind: 'restore'; receipt: string; backup: Plan }
  | { kind: 'review'; review: Review }
  | { kind: 'task'; task: Task; action: 'create' | 'update' | 'delete' }
  | { kind: 'goal'; goal: Goal; action: 'create' | 'update' | 'delete' }
  | { kind: 'vision' }
  | { kind: 'quarter'; quarter: number }
  | { kind: 'milestone'; quarter: number; month: number };

interface Page<T> {
  version: number;
  offset: number;
  total: number;
  items: T[];
}
async function readPages<T>(
  query: ListQuery,
  url: string,
  params: Record<string, string>,
  signal: AbortSignal,
) {
  const rows: T[] = [];
  let total: number | undefined;
  do {
    const page: Page<T> = await accountRequest(query.owner, {
      url: path + url,
      params: { ...params, limit: 100, offset: rows.length },
      signal,
    });
    if (page.version !== query.version || (total !== undefined && page.total !== total))
      throw new Error('The plan changed. Reload to get the latest records.');
    total = page.total;
    if (
      page.offset !== rows.length ||
      !Number.isSafeInteger(total) ||
      rows.length + page.items.length > total ||
      (!page.items.length && rows.length < total)
    )
      throw new Error('Incomplete planner response. Try again.');
    rows.push(...page.items);
  } while (rows.length < total);
  return rows;
}
export const plannerApi = {
  async list(query: ListQuery, signal: AbortSignal): Promise<Partial<ListData>> {
    const { period, kind } = query;
    if (kind === 'tasks') {
      const prefix = '2027-' + String(period).padStart(2, '0') + '-';
      const rows = await readPages<Snapshot['tasks'][number]>(
        query,
        '/tasks',
        { from: prefix + '01', to: prefix + new Date(2027, period, 0).getDate() },
        signal,
      );
      return { tasks: rows.map(mapTask) };
    }
    if (kind === 'goals') {
      const rows = await readPages<Snapshot['goals'][number]>(
        query,
        '/quarters/' + period + '/goals',
        {},
        signal,
      );
      return {
        goals: rows.map(({ id, title, lifeArea, target }) => ({
          id,
          title,
          target,
          category: lifeArea,
          q: period,
        })),
      };
    }
    const rows = await readPages<Snapshot['reviews'][number]>(query, '/reviews', {}, signal);
    return { reviews: rows.map(mapReview) };
  },
  async report({ owner, period, asOf, version }: ReportQuery) {
    const result = await accountRequest<ReportMetrics>(owner, {
      url: path + '/reports',
      params: { period, asOf },
    });
    if (result.version !== version || result.period !== period)
      throw new Error('Your plan changed. Reload the report to see the latest data.');
    return result;
  },
  csv(user: SessionUser, period: ReportPeriod, version: number) {
    if (user.demo) throw new Error('Demo reports stay in your browser.');
    return accountCsv(user.id, { url: path + '/export.csv', params: { period, version } });
  },
  export(user: SessionUser) {
    if (user.demo) return Promise.resolve(readPlan(window.localStorage, user));
    return accountRequest<Plan>(user.id, { url: path + '/export.json' });
  },
  preview(user: SessionUser, version: number, backup: Plan) {
    if (user.demo) throw new Error('Demo backups stay in this browser.');
    return accountRequest<Preview>(user.id, {
      url: path + '/import/preview',
      method: 'post',
      data: { version, backup },
    });
  },
  async read(user: SessionUser): Promise<Plan> {
    if (user.demo) return readPlan(window.localStorage, user);
    return mapPlan(await accountRequest<Snapshot>(user.id, { url: path }));
  },
  async save(user: SessionUser, plan: Plan, edit: Edit): Promise<Plan> {
    if (user.demo) {
      window.localStorage.setItem('quarterpath.planner.demo', JSON.stringify(plan));

      return plan;
    }
    const { version, vision } = plan;
    if (edit.kind === 'restore') {
      return mapPlan(
        await accountRequest<Snapshot>(user.id, {
          url: path + '/import',
          method: 'post',
          data: { version, backup: edit.backup, receipt: edit.receipt },
        }),
      );
    }
    if (edit.kind === 'review') {
      const { type, date, wins, challenges, next } = edit.review;
      return mapPlan(
        await accountRequest<Snapshot>(user.id, {
          method: 'put',
          url: path + '/reviews/' + type,
          data: { version, selectedDate: date, wins, challenges, nextSteps: next },
        }),
      );
    }
    if (edit.kind === 'task') {
      const { id, date, goal, completedOn, status, priority, ...fields } = edit.task;
      const url = path + '/tasks' + (edit.action === 'create' ? '' : '/' + id);
      const method = { create: 'post', update: 'patch', delete: 'delete' }[edit.action];
      const data =
        edit.action === 'delete'
          ? { version }
          : {
              version,
              ...fields,
              scheduledDate: date,
              goalId: goal || null,
              completedOn: completedOn || null,
              status: status.toLowerCase().replace(' ', '_'),
              priority: priority.toLowerCase(),
            };
      return mapPlan(await accountRequest<Snapshot>(user.id, { url, method, data }));
    }
    if (edit.kind === 'goal') {
      const { q, id, title, category, target } = edit.goal;
      const url = path + '/quarters/' + q + '/goals' + (edit.action === 'create' ? '' : '/' + id);
      const method = { create: 'post', update: 'patch', delete: 'delete' }[edit.action];
      const data =
        edit.action === 'delete' ? { version } : { version, title, lifeArea: category, target };
      return mapPlan(await accountRequest<Snapshot>(user.id, { url, method, data }));
    }
    const change =
      edit.kind === 'vision'
        ? { method: 'patch', url: path + '/vision', data: { version, vision } }
        : edit.kind === 'quarter'
          ? {
              method: 'put',
              url: path + '/quarters/' + edit.quarter,
              data: { version, ...plan.quarters[edit.quarter] },
            }
          : {
              method: 'put',
              url: path + '/quarters/' + edit.quarter + '/milestones/' + edit.month,
              data: { version, text: plan.quarters[edit.quarter].months[edit.month - 1] },
            };
    return mapPlan(await accountRequest<Snapshot>(user.id, change));
  },
};
