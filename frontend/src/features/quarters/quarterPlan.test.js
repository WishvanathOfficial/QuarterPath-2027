import test from 'node:test';
import assert from 'node:assert/strict';
import { initialPlan, readPlan } from '../dashboard/planner.js';
import { selectedQuarter, quarterTasks, goalStats, removeGoal, updatePlan } from './quarterPlan.js';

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
