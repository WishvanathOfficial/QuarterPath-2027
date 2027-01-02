import { env } from '../config/env.js';
import { createHmac, randomUUID } from 'node:crypto';
import type { Transaction } from 'sequelize';
import type { z } from 'zod';
import { Quarter, Goal, MonthlyMilestone, Review, Task } from '../models/index.js';
import type { AnnualSnapshot } from './plan.service.js';
import { reviewPeriod } from './periods.js';
import { backup, type preview } from '../validators/plan.validator.js';
type Backup = z.output<typeof backup>;

export function exportBackup(plan: AnnualSnapshot): Backup {
  const quarterNumbers = new Map(plan.quarters.map((q) => [q.id, q.number]));
  const content = {
    vision: plan.vision,
    quarters: Object.fromEntries(
      plan.quarters.map(({ number, theme, focus, months }) => [number, { theme, focus, months }]),
    ),
    goals: plan.goals.map(({ id, quarterId, title, lifeArea, target }) => ({
      id,
      q: quarterNumbers.get(quarterId),
      title,
      category: lifeArea,
      target,
    })),
    tasks: plan.tasks.map(
      ({ id, title, category, scheduledDate, goalId, status, priority, completedOn, notes }) => ({
        id,
        title,
        category,
        date: scheduledDate,
        goal: goalId ?? '',
        priority: { low: 'Low', medium: 'Medium', high: 'High' }[priority],
        status: { planned: 'Planned', in_progress: 'In progress', completed: 'Completed' }[status],
        completedOn: completedOn ?? '',
        notes,
      }),
    ),
    reviews: plan.reviews.map(
      ({ periodKey, type, selectedDate, wins, challenges, nextSteps, updatedAt }) => ({
        key: periodKey,
        type,
        date: selectedDate,
        wins,
        challenges,
        next: nextSteps,
        updatedAt: updatedAt.toISOString(),
      }),
    ),
  };
  const result = backup.safeParse(content);
  if (!result.success)
    throw Object.assign(
      new Error('This plan has incompatible legacy records. Resolve them before replacing it.'),
      { status: 409, code: 'INCOMPATIBLE_BACKUP' },
    );
  return result.data;
}

export function receiptFor(planId: string, version: number, content: Backup) {
  return createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update('quarterpath-import-v1:')
    .update(JSON.stringify([planId, version, content]))
    .digest('hex');
}
export function previewBackup(plan: AnnualSnapshot, { body }: z.output<typeof preview>) {
  if (plan.version !== body.version)
    throw Object.assign(new Error('Reload the changed plan before importing.'), {
      status: 409,
      code: 'VERSION_CONFLICT',
    });
  const counts = (data: Backup) => ({
    quarters: Object.keys(data.quarters).length,
    goals: data.goals.length,
    tasks: data.tasks.length,
    reviews: data.reviews.length,
  });
  return {
    version: plan.version,
    receipt: receiptFor(plan.id, plan.version, body.backup),
    current: counts(exportBackup(plan)),
    incoming: counts(body.backup),
  };
}

// Called only after the owner, preview receipt and version have been verified under lock.
export async function replaceContents(planId: string, data: Backup, transaction: Transaction) {
  const scope = { where: { planId }, transaction };
  await Task.destroy(scope);
  await Review.destroy(scope);
  await Quarter.destroy(scope);
  const quarters = new Map<number, string>();
  for (const [number, { theme, focus, months }] of Object.entries(data.quarters)) {
    const quarterId = randomUUID();
    quarters.set(Number(number), quarterId);
    await Quarter.create(
      { id: quarterId, planId, number: Number(number), theme, focus },
      { transaction },
    );
    await MonthlyMilestone.bulkCreate(
      months.map((text, i) => ({ quarterId, text, monthIndex: i + 1 })),
      { transaction },
    );
  }
  const goals = new Map(data.goals.map((g) => [g.id, randomUUID()]));
  await Goal.bulkCreate(
    data.goals.map((g) => ({
      id: goals.get(g.id),
      quarterId: quarters.get(g.q),
      title: g.title,
      target: g.target,
      lifeArea: g.category,
    })),
    { transaction },
  );
  for (let i = 0; i < data.tasks.length; i += 250) {
    await Task.bulkCreate(
      data.tasks.slice(i, i + 250).map((t) => ({
        planId,
        title: t.title,
        scheduledDate: t.date,
        goalId: t.goal ? goals.get(t.goal) : null,
        category: t.category,
        priority: t.priority.toLowerCase(),
        status: t.status.toLowerCase().replace(' ', '_'),
        completedOn: t.completedOn || null,
        notes: t.notes,
      })),
      { transaction },
    );
  }
  await Review.bulkCreate(
    data.reviews.map((r) => ({
      planId,
      type: r.type,
      ...reviewPeriod(r.type, r.date),
      selectedDate: r.date,
      wins: r.wins,
      challenges: r.challenges,
      nextSteps: r.next,
      ...(r.updatedAt ? { updatedAt: new Date(r.updatedAt) } : {}),
    })),
    { transaction },
  );
}
