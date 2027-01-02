import type { z } from 'zod';
import type * as validators from '../validators/plan.validator.js';
import type { AnnualSnapshot } from './plan.service.js';
import { statistics } from './periods.js';

function page<T>(
  items: T[],
  { offset, limit }: { offset: number; limit: number },
  version: number,
) {
  return {
    version,
    total: items.length,
    offset,
    limit,
    items: items.slice(offset, offset + limit),
  };
}
export function calendar(plan: AnnualSnapshot, { query }: z.output<typeof validators.calendar>) {
  const items = plan.tasks.filter((task) => {
    const day = task[query.by];
    return (
      day && day >= query.from && day <= query.to && (!query.status || task.status === query.status)
    );
  });
  if (query.by === 'completedOn')
    items.sort((a, b) => a.completedOn!.localeCompare(b.completedOn!) || a.id.localeCompare(b.id));
  return page(items, query, plan.version);
}
export function goals(plan: AnnualSnapshot, { params, query }: z.output<typeof validators.goals>) {
  const quarter = plan.quarters.find((q) => q.number === params.quarter);
  return page(
    plan.goals.filter((goal) => goal.quarterId === quarter?.id),
    query,
    plan.version,
  );
}

export function history(plan: AnnualSnapshot, { query }: z.output<typeof validators.history>) {
  const rows = plan.reviews.filter(
    (row) =>
      (!query.type || query.type === row.type) &&
      (!query.from || row.selectedDate >= query.from) &&
      (!query.to || row.selectedDate <= query.to),
  );
  rows.sort(
    (a, b) =>
      b.selectedDate.localeCompare(a.selectedDate) || a.periodKey.localeCompare(b.periodKey),
  );
  return page(rows, query, plan.version);
}
export function reports(plan: AnnualSnapshot, { query }: z.output<typeof validators.reports>) {
  const { period, asOf } = query;
  const quarter = period === 'annual' ? 0 : Number(period[1]);
  const tasks = plan.tasks.filter(
    (t) => !quarter || Math.ceil(Number(t.scheduledDate.slice(5, 7)) / 3) === quarter,
  );
  const months = Array.from(
    { length: quarter ? 3 : 12 },
    (_, i) => i + 1 + (quarter ? 3 * (quarter - 1) : 0),
  );
  return {
    version: plan.version,
    period,
    ...statistics(tasks),
    ...(asOf
      ? {
          due: statistics(tasks.filter((t) => t.scheduledDate <= asOf)),
          overdue: tasks.filter((t) => t.scheduledDate < asOf && t.status !== 'completed').length,
        }
      : {}),
    months: months.map((month) => ({
      month,
      ...statistics(tasks.filter((t) => Number(t.scheduledDate.slice(5, 7)) === month)),
      completedInMonth: plan.tasks.filter(
        (t) => t.status === 'completed' && Number(t.completedOn?.slice(5, 7)) === month,
      ).length,
    })),
    categories: ['Career', 'Learning', 'Health', 'Family', 'Finance', 'Personal', 'Other'].map(
      (category) => ({ category, ...statistics(tasks.filter((t) => t.category === category)) }),
    ),
    goals: plan.goals
      .filter(
        (goal) =>
          !quarter || goal.quarterId === plan.quarters.find((q) => q.number === quarter)?.id,
      )
      .map((goal) => ({ id: goal.id, ...statistics(tasks.filter((t) => t.goalId === goal.id)) })),
    statuses: Object.fromEntries(
      ['completed', 'in_progress', 'planned'].map((status) => [
        status,
        tasks.filter((t) => t.status === status).length,
      ]),
    ),
  };
}

export function csv(plan: AnnualSnapshot, { query }: z.output<typeof validators.csv>) {
  if (query.version !== undefined && query.version !== plan.version)
    throw Object.assign(new Error('Your plan changed. Reload the report before exporting.'), {
      status: 409,
      code: 'VERSION_CONFLICT',
    });
  const goals = new Map(plan.goals.map((goal) => [goal.id, goal.title]));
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
  ];
  for (const task of plan.tasks) {
    const q = 'Q' + Math.ceil(Number(task.scheduledDate.slice(5, 7)) / 3);
    if (query.period !== 'annual' && query.period !== q) continue;
    rows.push([
      task.title,
      task.scheduledDate,
      q,
      goals.get(task.goalId ?? '') ?? '',
      task.category,
      { low: 'Low', medium: 'Medium', high: 'High' }[task.priority],
      { completed: 'Completed', in_progress: 'In progress', planned: 'Planned' }[task.status],
      task.completedOn ?? '',
      task.notes,
    ]);
  }
  const cell = (text: string) =>
    '"' + (/^[\t\r\n ]*[=+\-@]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
  return '\ufeff' + rows.map((row) => row.map(cell).join(',')).join('\r\n');
}
