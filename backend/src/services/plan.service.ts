import type { Model, Transaction } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Plan, User, Quarter, MonthlyMilestone, Goal, Review, Task } from '../models/index.js';
import type { PlanEdit } from '../validators/plan.validator.js';

import { reviewPeriod, dashboard } from './periods.js';
import { receiptFor, replaceContents } from './backup.service.js';
function missing(resource: string): never {
  throw Object.assign(new Error(resource + ' not found.'), { status: 404, code: 'NOT_FOUND' });
}
async function editGoal(
  planId: string,
  edit: Extract<PlanEdit, { kind: 'createGoal' | 'updateGoal' | 'deleteGoal' }>,
  transaction: Transaction,
) {
  const quarter = await Quarter.findOne({
    where: { planId, number: edit.input.params.quarter },
    transaction,
  });
  if (!quarter) missing('Quarter');
  const quarterId = quarter.get('id') as string;
  if (edit.kind === 'createGoal') {
    const { title, lifeArea, target } = edit.input.body;
    await Goal.create({ quarterId, title, lifeArea, target }, { transaction });
    return;
  }
  const goal = await Goal.findOne({ where: { quarterId, id: edit.input.params.id }, transaction });
  if (!goal) missing('Goal');
  if (edit.kind === 'deleteGoal') {
    await Task.update(
      { goalId: null },
      { where: { planId, goalId: edit.input.params.id }, transaction },
    );
    await goal.destroy({ transaction });
  } else {
    const { title, lifeArea, target } = edit.input.body;
    await goal.update({ title, lifeArea, target }, { transaction });
  }
}

async function editTask(
  planId: string,
  edit: Extract<PlanEdit, { kind: 'createTask' | 'updateTask' | 'deleteTask' }>,
  transaction: Transaction,
) {
  const task =
    edit.kind === 'createTask'
      ? null
      : await Task.findOne({ where: { planId, id: edit.input.params.id }, transaction });
  if (edit.kind !== 'createTask' && !task) missing('Task');
  if (edit.kind === 'deleteTask') {
    await task!.destroy({ transaction });
    return;
  }
  const { title, scheduledDate, category, priority, status, goalId, notes, completedOn } =
    edit.input.body;
  const fields = { title, scheduledDate, category, priority, status, goalId, notes, completedOn };
  if (fields.goalId) {
    const number = Math.ceil(Number(fields.scheduledDate.slice(5, 7)) / 3);
    const quarter = await Quarter.findOne({ where: { planId, number }, transaction });
    if (
      !quarter ||
      !(await Goal.findOne({
        where: { id: fields.goalId, quarterId: quarter.get('id') as string },
        transaction,
      }))
    ) {
      throw Object.assign(new Error('Choose a goal in the scheduled quarter.'), {
        status: 400,
        code: 'INVALID_GOAL',
      });
    }
  }
  if (task) await task.update({ ...fields, completedAt: null }, { transaction });
  else await Task.create({ ...fields, planId }, { transaction });
}

async function applyEdit(plan: Model, edit: PlanEdit, transaction: Transaction) {
  const version = plan.get('version') as number;
  if (edit.kind === 'restore') {
    const body = edit.input.body;
    const planId = plan.get('id') as string;
    if (body.receipt !== receiptFor(planId, body.version, body.backup))
      throw Object.assign(new Error('Preview this exact backup before restoring.'), {
        status: 400,
        code: 'INVALID_PREVIEW',
      });
    if (body.version + 1 === version && plan.get('lastImport') === body.receipt) return;
  }
  if (version !== edit.input.body.version) {
    throw Object.assign(new Error('Your plan changed. Copy your draft and reload before saving.'), {
      status: 409,
      code: 'VERSION_CONFLICT',
    });
  }
  const planId = plan.get('id') as string;
  if (edit.kind === 'restore') {
    const { backup, receipt } = edit.input.body;
    await replaceContents(planId, backup, transaction);
    await plan.update(
      { version: version + 1, vision: backup.vision, lastImport: receipt },
      { transaction },
    );
    return;
  }
  if (edit.kind === 'review') {
    const { type } = edit.input.params;
    const { selectedDate, wins, challenges, nextSteps } = edit.input.body;
    const { periodStart, periodKey } = reviewPeriod(type, selectedDate);
    const where = { planId, type, periodStart };
    const existing = await Review.findOne({ where, transaction });
    const values = { selectedDate, periodKey, wins, challenges, nextSteps };
    if (existing) await existing.update(values, { transaction });
    else await Review.create({ ...where, ...values }, { transaction });
  } else if (
    edit.kind === 'createTask' ||
    edit.kind === 'updateTask' ||
    edit.kind === 'deleteTask'
  ) {
    await editTask(planId, edit, transaction);
  } else if (
    edit.kind === 'createGoal' ||
    edit.kind === 'updateGoal' ||
    edit.kind === 'deleteGoal'
  ) {
    await editGoal(planId, edit, transaction);
  } else if (edit.kind !== 'vision') {
    const where = { planId: plan.get('id') as string, number: edit.input.params.quarter };
    const quarter =
      (await Quarter.findOne({ where, transaction })) ??
      (await Quarter.create({ ...where, theme: '' }, { transaction }));
    if (edit.kind === 'quarter') {
      const { theme, focus } = edit.input.body;
      await quarter.update({ theme, focus }, { transaction });
    }
    const quarterId = quarter.get('id') as string;
    const existing = await MonthlyMilestone.findAll({ where: { quarterId }, transaction });
    for (let monthIndex = 1; monthIndex <= 3; monthIndex++) {
      const row = existing.find((item) => item.get('monthIndex') === monthIndex);
      const text =
        edit.kind === 'quarter'
          ? edit.input.body.months[monthIndex - 1]
          : edit.input.params.month === monthIndex
            ? edit.input.body.text
            : undefined;
      if (!row)
        await MonthlyMilestone.create({ quarterId, monthIndex, text: text ?? '' }, { transaction });
      else if (text !== undefined) await row.update({ text }, { transaction });
    }
  }
  await plan.update(
    { version: version + 1, ...(edit.kind === 'vision' ? { vision: edit.input.body.vision } : {}) },
    { transaction },
  );
}

export function annualPlan(userId: string, edit?: PlanEdit) {
  return withOwnedPlan(userId, async (plan, transaction) => {
    if (edit) await applyEdit(plan, edit, transaction);
    return snapshot(plan, transaction);
  });
}

export function withOwnedPlan<T>(
  userId: string,
  read: (plan: Model, transaction: Transaction) => Promise<T>,
) {
  return sequelize.transaction(async (transaction) => {
    // The owner row exists even on two simultaneous first reads.
    const owner = await User.findByPk(userId, {
      attributes: ['id'],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!owner)
      throw Object.assign(new Error('Session expired.'), { status: 401, code: 'INVALID_SESSION' });
    const where = { userId, year: 2027 };
    const plan =
      (await Plan.findOne({ where, transaction, lock: transaction.LOCK.UPDATE })) ??
      (await Plan.create(where, { transaction }));
    return read(plan, transaction);
  });
}

export type GoalRow = {
  id: string;
  quarterId: string;
  title: string;
  lifeArea: string;
  target: string;
};
export type TaskRow = {
  planId?: string;
  id: string;
  title: string;
  scheduledDate: string;
  category: string;
  goalId: string | null;
  priority: 'low' | 'medium' | 'high';
  status: 'planned' | 'in_progress' | 'completed';
  completedOn: string | null;
  notes: string;
};
export type ReviewRow = {
  planId?: string;
  id: string;
  type: 'weekly' | 'monthly' | 'quarterly' | 'annual';
  periodKey: string | null;
  selectedDate: string | null;
  periodStart: string;
  wins: string;
  challenges: string;
  nextSteps: string;
  updatedAt: Date;
};
export const goalFields = ['id', 'quarterId', 'title', 'lifeArea', 'target'];
export const taskFields = [
  'id',
  'title',
  'scheduledDate',
  'category',
  'goalId',
  'priority',
  'status',
  'completedOn',
  'notes',
];
export const reviewFields = [
  'id',
  'type',
  'periodKey',
  'selectedDate',
  'periodStart',
  'wins',
  'challenges',
  'nextSteps',
  'updatedAt',
];
export type AnnualSnapshot = Awaited<ReturnType<typeof snapshot>>;
async function snapshot(plan: Model, transaction: Transaction) {
  const planId = plan.get('id') as string;
  const rows = await Quarter.findAll({
    where: { planId },
    order: [['number', 'ASC']],
    transaction,
  });
  const quarterIds = rows.map((row) => row.get('id') as string);
  const milestones = await MonthlyMilestone.findAll({
    where: { quarterId: quarterIds },
    transaction,
  });
  const quarters = rows.map((row) => {
    const id = row.get('id') as string;
    const months = ['', '', ''];
    for (const slot of milestones) {
      const index = slot.get('monthIndex') as number;
      if (slot.get('quarterId') === id && index >= 1 && index <= 3)
        months[index - 1] = slot.get('text') as string;
    }
    return {
      id,
      number: row.get('number') as number,
      theme: row.get('theme') as string,
      focus: row.get('focus') as string,
      months,
    };
  });
  const goals = await Goal.findAll<Model<GoalRow>>({
    where: { quarterId: quarterIds },
    transaction,
    order: [['id', 'ASC']],
    attributes: goalFields,
  });
  const tasks = await Task.findAll<Model<TaskRow>>({
    where: { planId },
    transaction,
    order: [
      ['scheduledDate', 'ASC'],
      ['id', 'ASC'],
    ],
    attributes: taskFields,
  });
  const reviews = await Review.findAll<Model<ReviewRow>>({
    where: { planId },
    transaction,
    order: [
      ['periodStart', 'ASC'],
      ['id', 'ASC'],
    ],
    attributes: reviewFields,
  });
  const taskRows = tasks.map((row) => row.get({ plain: true }));
  return {
    dashboard: dashboard(taskRows),
    id: planId,
    year: 2027,
    version: plan.get('version') as number,
    vision: plan.get('vision') as string,
    quarters,
    goals: goals.map((row) => row.get({ plain: true })),
    tasks: taskRows,
    reviews: reviews.map(reviewDto),
  };
}

export function reviewDto(row: Model<ReviewRow>) {
  const record = row.get({ plain: true });
  const selectedDate =
    record.selectedDate ?? (record.periodStart < '2027-01-01' ? '2027-01-01' : record.periodStart);
  return { ...record, selectedDate, periodKey: reviewPeriod(record.type, selectedDate).periodKey };
}
