import type { z } from 'zod';
import type * as validators from '../validators/plan.validator.js';
import type { AnnualSnapshot } from './plan.service.js';
import { statistics } from './periods.js';

import { Op, col, fn, where, type Model } from 'sequelize';
import { Task, Goal, Quarter, Review } from '../models/index.js';
import {
  withOwnedPlan,
  reviewDto,
  goalFields,
  taskFields,
  reviewFields,
  type GoalRow,
  type TaskRow,
  type ReviewRow,
} from './plan.service.js';

function page<T>(
  plan: Model,
  { limit, offset }: { limit: number; offset: number },
  total: number,
  items: T[],
) {
  return { version: plan.get('version') as number, total, limit, offset, items };
}

export function calendar(userId: string, { query }: z.output<typeof validators.calendar>) {
  const { limit, offset, by, status, from, to } = query;
  return withOwnedPlan(userId, async (plan, transaction) => {
    const { count, rows } = await Task.findAndCountAll<Model<TaskRow>>({
      where: {
        planId: plan.get('id') as string,
        [by]: { [Op.between]: [from, to] },
        ...(status ? { status } : {}),
      },
      attributes: taskFields,
      transaction,
      limit,
      offset,
      order: [
        [by, 'ASC'],
        ['id', 'ASC'],
      ],
    });
    return page(
      plan,
      query,
      count,
      rows.map((row) => row.get({ plain: true })),
    );
  });
}

export function goals(userId: string, { params, query }: z.output<typeof validators.goals>) {
  return withOwnedPlan(userId, async (plan, transaction) => {
    const quarter = await Quarter.findOne({
      where: { planId: plan.get('id'), number: params.quarter },
      attributes: ['id'],
      transaction,
    });
    if (!quarter) return page<GoalRow>(plan, query, 0, []);
    const { count, rows } = await Goal.findAndCountAll<Model<GoalRow>>({
      where: { quarterId: quarter.get('id') as string },
      attributes: goalFields,
      transaction,
      ...query,
      order: [['id', 'ASC']],
    });
    return page(
      plan,
      query,
      count,
      rows.map((row) => row.get({ plain: true })),
    );
  });
}

export function history(userId: string, { query }: z.output<typeof validators.history>) {
  const { limit, offset, type, from, to } = query;
  return withOwnedPlan(userId, async (plan, transaction) => {
    // Legacy weeks may begin in December. Use the same selected day as the annual DTO.
    const day = fn(
      'COALESCE',
      col('selected_date'),
      fn('GREATEST', col('period_start'), '2027-01-01'),
    );
    const { count, rows } = await Review.findAndCountAll<Model<ReviewRow>>({
      where: {
        planId: plan.get('id') as string,
        ...(type ? { type } : {}),
        [Op.and]: [
          ...(from ? [where(day, Op.gte, from)] : []),
          ...(to ? [where(day, Op.lte, to)] : []),
        ],
      },
      attributes: reviewFields,
      transaction,
      limit,
      offset,
      order: [
        [day, 'DESC'],
        [fn('LOWER', col('type')), 'ASC'],
        ['periodStart', 'ASC'],
        ['id', 'ASC'],
      ],
    });
    return page(plan, query, count, rows.map(reviewDto));
  });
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
