import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { app } from '../src/app.js';

test('unknown routes use the standard error envelope', async () => {
  const response = await request(app).get('/api/v1/does-not-exist');
  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, 'NOT_FOUND');
});

test('planner summary returns the initial application year', async () => {
  const response = await request(app).get('/api/v1/planner/summary');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, {
    year: 2027,
    quarters: 4,
    goals: 0,
    tasks: 0,
    completionRate: 0,
  });
});
