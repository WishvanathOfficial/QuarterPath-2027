import test from 'node:test';
import assert from 'node:assert/strict';
import { initialPlan, normalizeImportedPlan, readPlan, yearlyStatistics } from '../dashboard/planner.js';
import { categories, selectedMonth, selectedQuarter, quarterTasks, goalStats, removeGoal, updatePlan } from './quarterPlan.js';

test('month selection rejects malformed and out-of-range query values', () => {
  for (const value of ['0', '13', '-1', '1.5', '2x', null]) assert.equal(selectedMonth(value, 7), 7);
  assert.equal(selectedMonth('12'), 12);
  assert.equal(selectedMonth('4', 15), 4);
  assert.equal(selectedMonth(null, 15), 1);
});
test('quarter selection rejects out-of-range and malformed query values', () => {
  for (const value of ['0', '5', '-1', '1.5', '2x', null]) assert.equal(selectedQuarter(value, 3), 3);
  assert.equal(selectedQuarter('4'), 4);
});
test('quarter dates and linked goal progress are isolated', () => {
  const plan = { ...initialPlan(false), tasks: [
    { id: '1', date: '2027-03-31', goal: 'g', status: 'Completed' },
    { id: '2', date: '2027-01-01', goal: 'g', status: 'Planned' },
    { id: '3', date: '2027-04-01', goal: 'g', status: 'Completed' },
    { id: '4', date: '2026-01-01', goal: 'g', status: 'Completed' },
  ] };
  assert.equal(quarterTasks(plan, 1).length, 2);
  assert.equal(goalStats(plan, { id: 'g', q: 1 }).rate, 50);
  assert.equal(goalStats(plan, { id: 'empty', q: 1 }).rate, 0);
});
test('deleting a goal retains tasks and removes only its links', () => {
  const plan = { ...initialPlan(false), goals: [{ id: 'g' }, { id: 'other' }], tasks: [{ id: 't', goal: 'g' }, { id: 'u', goal: 'other' }] };
  const next = removeGoal(plan, 'g');
  assert.deepEqual(next.goals, [{ id: 'other' }]);
  assert.deepEqual(next.tasks, [{ id: 't', goal: '' }, { id: 'u', goal: 'other' }]);
  assert.equal(plan.tasks[0].goal, 'g');
});
test('storage updates preserve existing fields and isolate accounts', () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
  const user = { id: 'one' };
  updatePlan(storage, user, (plan) => ({ ...plan, vision: 'My vision' }));
  updatePlan(storage, user, (plan) => ({ ...plan, quarters: { 1: { theme: 'Focus', focus: '', months: ['', '', ''] } } }));
  assert.equal(readPlan(storage, user).vision, 'My vision');
  assert.equal(readPlan(storage, user).quarters[1].theme, 'Focus');
  assert.equal(readPlan(storage, { id: 'two' }).vision, '');
  data.set('quarterpath.planner.one', '{broken');
  assert.throws(() => updatePlan(storage, user, (plan) => plan));
  assert.equal(data.get('quarterpath.planner.one'), '{broken');
});
test('storage failure is reported without claiming a save', () => {
  assert.throws(() => updatePlan({ getItem: () => null, setItem: () => { throw Error('Storage full'); } }, { id: 'one' }, (plan) => plan), /Storage full/);
});
test('yearly progress counts only valid 2027 tasks and handles an empty year', () => {
  const plan = {
    ...initialPlan(false),
    tasks: [
      { date: '2027-01-01', status: 'Completed' },
      { date: '2027-12-31', status: 'Planned' },
      { date: '2026-12-31', status: 'Completed' },
      { date: '2027-02-29', status: 'Completed' },
    ],
  };
  assert.deepEqual(yearlyStatistics(plan), { total: 2, completed: 1, outstanding: 1, rate: 50 });
  assert.deepEqual(yearlyStatistics(initialPlan(false)), { total: 0, completed: 0, outstanding: 0, rate: 0 });
});
test('imported wireframe backups normalize keyed reviews without accepting invalid dates', () => {
  const plan = normalizeImportedPlan({
    vision: 'A focused year',
    quarters: { 2: { theme: 'Build', focus: 'Ship the work', months: ['April', 'May', 'June'] } },
    goals: [{ id: 'q2-goal', q: 2, title: 'Launch a prototype', category: 'Career' }],
    tasks: [{ id: 'q2-task', title: 'Build the first screen', date: '2027-04-04', status: 'Completed', completedOn: '2027-04-06' }],
    reviews: { 'monthly:2027-04': { wins: 'Launched', challenges: '', next: 'Iterate' } },
  });
  assert.equal(plan.reviews[0].key, 'monthly:2027-04');
  assert.equal(plan.reviews[0].date, '2027-04-01');
  assert.equal(plan.tasks[0].goal, '');
  assert.throws(() => normalizeImportedPlan({ ...plan, tasks: [{ id: 'bad-date', title: 'Invalid', date: '2027-02-29' }] }), /scheduled date/);
});
test('life areas match the wireframe and migrate legacy Relationships data to Other', () => {
  assert.deepEqual(categories, ['Career', 'Learning', 'Health', 'Family', 'Finance', 'Personal', 'Other']);
  const plan = initialPlan(false);
  plan.goals = [{ id: 'legacy-goal', q: 1, title: 'Connect with others', category: 'Relationships' }];
  plan.tasks = [{ id: 'legacy-task', title: 'Build connections', date: '2027-01-01', category: 'Relationships' }];
  const stored = new Map([['quarterpath.planner.legacy', JSON.stringify(plan)]]);
  const storage = { getItem: (key) => stored.get(key), setItem: (key, value) => stored.set(key, value) };
  assert.equal(readPlan(storage, { id: 'legacy' }).goals[0].category, 'Other');
  assert.equal(readPlan(storage, { id: 'legacy' }).tasks[0].category, 'Other');
  const imported = normalizeImportedPlan(plan);
  assert.equal(imported.goals[0].category, 'Other');
  assert.equal(imported.tasks[0].category, 'Other');
});
