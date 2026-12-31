import assert from 'node:assert/strict';
import test from 'node:test';
import { User, Plan, Quarter, Goal, Task, Review } from '../src/models/index.js';

test('planner models retain their table names and associations', () => {
  assert.deepEqual(
    [User, Plan, Quarter, Goal, Task, Review].map((model) => model.getTableName()),
    ['users', 'plans', 'quarters', 'goals', 'tasks', 'reviews'],
  );
  assert.equal(Plan.associations.User.target, User);
  assert.equal(Task.associations.Goal.target, Goal);
  assert.equal(Review.associations.Plan.target, Plan);
});
