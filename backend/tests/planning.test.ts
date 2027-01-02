import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import type { Transaction } from 'sequelize';
import { sequelize } from '../src/config/database.js';
import { User, Plan, Quarter, Goal, Task, Review, MonthlyMilestone } from '../src/models/index.js';
import * as schemas from '../src/validators/plan.validator.js';
import { annualPlan, type AnnualSnapshot } from '../src/services/plan.service.js';
import { calendar, reports } from '../src/services/planQueries.js';
import { dashboard, reviewPeriod } from '../src/services/periods.js';
import { exportBackup, receiptFor } from '../src/services/backup.service.js';

const task = {
  id: randomUUID(),
  title: 'Write',
  scheduledDate: '2027-03-31',
  completedOn: '2027-04-01',
  goalId: null,
  category: 'Career',
  status: 'completed',
  priority: 'high',
  notes: '',
} as const;
const plan: AnnualSnapshot = {
  id: randomUUID(),
  version: 2,
  year: 2027,
  vision: 'First',
  quarters: [],
  goals: [],
  tasks: [task],
  reviews: [],
  dashboard: dashboard([task]),
};
const params = { year: '2027' };
test('date-only calendar, pagination, report scopes and invalid inputs', () => {
  const query = { from: '2027-04-01', to: '2027-04-01' };
  assert.equal(calendar(plan, schemas.calendar.parse({ params, query })).total, 0);
  assert.equal(
    calendar(plan, schemas.calendar.parse({ params, query: { ...query, by: 'completedOn' } }))
      .total,
    1,
  );
  for (const change of [
    { from: '2027-02-29' },
    { to: '2027-03-31' },
    { offset: '-1' },
    { limit: '101' },
    { ownerId: 'other' },
  ])
    assert.ok(!schemas.calendar.safeParse({ params, query: { ...query, ...change } }).success);
  const q2 = reports(plan, schemas.reports.parse({ params, query: { period: 'Q2' } }));
  assert.equal(q2.rate, 0);
  assert.equal(q2.months[0].completedInMonth, 1);
  assert.equal(plan.dashboard.quarters[0].rate, 100);
  const { id, ...fields } = task;
  assert.ok(id);
  for (const change of [
    { completedOn: null },
    { status: 'planned' },
    { priority: 'invalid' },
    { scheduledDate: '2028-01-01' },
    { goalId: 'other' },
  ])
    assert.ok(
      !schemas.createTask.safeParse({
        params,
        query: {},
        body: { version: 2, ...fields, ...change },
      }).success,
    );
});

test('review identities use the selected date and Monday across years', () => {
  assert.deepEqual(reviewPeriod('weekly', '2027-01-03'), {
    periodStart: '2026-12-28',
    periodKey: 'weekly:2026-12-28',
  });
  assert.equal(reviewPeriod('weekly', '2027-01-04').periodKey, 'weekly:2027-01-04');
  assert.equal(reviewPeriod('monthly', '2027-02-28').periodKey, 'monthly:2027-02');
  assert.equal(reviewPeriod('quarterly', '2027-12-31').periodStart, '2027-10-01');
  assert.equal(reviewPeriod('annual', '2027-12-31').periodKey, 'annual:2027');
});

const backup = schemas.backup.parse({
  ...exportBackup(plan),
  quarters: { 1: { theme: 'Read', focus: '', months: ['', 'B', ''] } },
  goals: [{ id: 'old', q: 1, title: 'Learn', category: 'Learning', target: 'Read' }],
  tasks: [{ ...exportBackup(plan).tasks[0], goal: 'old' }],
});
test('backup validation rejects duplicates, inconsistent links and noncanonical reviews', () => {
  const linked = backup.tasks[0];
  for (const data of [
    { tasks: [linked, linked] },
    { goals: [] },
    { tasks: [{ ...linked, date: '2027-04-01' }] },
    {
      reviews: [
        {
          type: 'annual',
          date: '2027-01-01',
          key: 'annual:2026',
          wins: '',
          challenges: '',
          next: '',
        },
      ],
    },
  ])
    assert.equal(schemas.backup.safeParse({ ...backup, ...data }).success, false);
});

test('ownership, deletes, version conflicts and retry-safe import under a simulated transaction', async (t) => {
  const owner = randomUUID(),
    quarterId = randomUUID(),
    goalId = randomUUID();
  const tx = { LOCK: { UPDATE: 'UPDATE' } } as Transaction;
  const model = Plan.build({ id: plan.id, version: 2, vision: plan.vision });
  const quarter = Quarter.build({ id: quarterId, number: 1 });
  const goal = Goal.build({ id: goalId });
  const ownedTask = Task.build({ id: task.id });
  t.mock.method(sequelize, 'transaction', async (fn: (tx: Transaction) => Promise<unknown>) =>
    fn(tx),
  );
  t.mock.method(User, 'findByPk', async (id: string) => (id === owner ? {} : null));
  t.mock.method(Plan, 'findOne', async ({ where }: { where: { userId: string } }) => {
    assert.equal(where.userId, owner);
    return model;
  });
  t.mock.method(model, 'update', async (fields: object) => {
    model.set(fields);
  });
  for (const table of [Quarter, Goal, Task, Review, MonthlyMilestone])
    t.mock.method(table, 'findAll', async () => []);
  t.mock.method(
    Quarter,
    'findOne',
    async ({ where }: { where: { planId: string; number: number } }) =>
      where.planId === plan.id && where.number === 1 ? quarter : null,
  );
  t.mock.method(Goal, 'findOne', async ({ where }: { where: { quarterId: string; id: string } }) =>
    where.quarterId === quarterId && where.id === goalId ? goal : null,
  );
  t.mock.method(Task, 'findOne', async ({ where }: { where: { planId: string; id: string } }) =>
    where.planId === plan.id && where.id === task.id ? ownedTask : null,
  );
  const unlink = t.mock.method(Task, 'update', async () => [1]);
  const destroyed = t.mock.method(goal, 'destroy', async () => {});
  const removeTask = t.mock.method(ownedTask, 'destroy', async () => {});
  await assert.rejects(annualPlan('unknown'), { status: 401 });
  const goalDelete = (id: string, version: number) =>
    annualPlan(owner, {
      kind: 'deleteGoal',
      input: { params: { year: '2027', quarter: 1, id }, body: { version }, query: {} },
    });
  await assert.rejects(goalDelete(randomUUID(), 2), { status: 404 });
  await assert.rejects(goalDelete(goalId, 1), { status: 409 });
  const { id, ...fields } = task;
  await assert.rejects(
    annualPlan(owner, {
      kind: 'createTask',
      input: {
        params: { year: '2027' },
        query: {},
        body: { ...fields, version: 2, goalId: randomUUID() },
      },
    }),
    { code: 'INVALID_GOAL' },
  );
  await goalDelete(goalId, 2);
  assert.equal(destroyed.mock.callCount(), 1);
  assert.deepEqual(unlink.mock.calls[0].arguments, [
    { goalId: null },
    { where: { planId: plan.id, goalId }, transaction: tx },
  ]);
  const deleteTask = (id: string) =>
    annualPlan(owner, {
      kind: 'deleteTask',
      input: { params: { year: '2027', id }, query: {}, body: { version: 3 } },
    });
  await assert.rejects(deleteTask(randomUUID()), { status: 404 });
  await deleteTask(id);
  assert.equal(removeTask.mock.callCount(), 1);
  const removals = [Task, Review, Quarter].map((table) =>
    t.mock.method(table, 'destroy', async () => 0),
  );
  t.mock.method(Quarter, 'create', async () => quarter);
  t.mock.method(MonthlyMilestone, 'bulkCreate', async () => []);
  t.mock.method(Review, 'bulkCreate', async () => []);
  let newId = '';
  t.mock.method(Goal, 'bulkCreate', async (rows: { id: string }[]) => {
    newId = rows[0].id;
    return [];
  });
  t.mock.method(Task, 'bulkCreate', async (rows: { goalId: string }[]) => {
    assert.equal(rows[0].goalId, newId);
    return [];
  });
  const restore = (receipt: string) =>
    annualPlan(owner, {
      kind: 'restore',
      input: { params: { year: '2027' }, query: {}, body: { backup, version: 4, receipt } },
    });
  await assert.rejects(restore(receiptFor('different', 4, backup)), { code: 'INVALID_PREVIEW' });
  const receipt = receiptFor(plan.id, 4, backup);
  assert.equal((await restore(receipt)).version, 5);
  assert.notEqual(newId, 'old');
  assert.ok(newId);
  assert.equal((await restore(receipt)).version, 5);
  for (const removal of removals) {
    assert.equal(removal.mock.callCount(), 1);
    assert.deepEqual(removal.mock.calls[0].arguments, [
      { where: { planId: plan.id }, transaction: tx },
    ]);
  }
});
