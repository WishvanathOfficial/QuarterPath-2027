import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import test from 'node:test';

const values = new Map<string, string>();
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => {
    values.set(key, value);
  },
  removeItem: (key: string) => {
    values.delete(key);
  },
};

Object.defineProperty(globalThis, 'window', {
  value: { localStorage: storage, crypto: webcrypto, dispatchEvent: () => true },
  configurable: true,
});

test('Redux keeps the existing browser data format and isolates accounts', async () => {
  const { store } = await import('../../app/store');
  const { signUp, signOut, signInDemo } = await import('../auth/auth.thunks');
  const { loadPlan, savePlan } = await import('./planner.thunks');
  const { initialPlan } = await import('../dashboard/planner.js');

  const personal = await store
    .dispatch(signUp({ name: '  Alex  ', email: '  ALEX@example.com  ', password: 'password123' }))
    .unwrap();
  assert.equal(values.get('quarterpath.session'), JSON.stringify(personal));
  assert.equal(personal.name, 'Alex');
  assert.equal(personal.email, 'alex@example.com');

  const plan = { ...initialPlan(false), vision: 'Keep this plan' };
  await store.dispatch(savePlan({ user: personal, plan })).unwrap();
  await store.dispatch(loadPlan(personal)).unwrap();
  assert.equal(store.getState().planner.plan?.vision, 'Keep this plan');
  assert.equal(
    JSON.parse(values.get(`quarterpath.planner.${personal.id}`) ?? '{}').vision,
    'Keep this plan',
  );

  await store.dispatch(signOut()).unwrap();
  assert.equal(store.getState().planner.plan, null);
  assert.equal(values.get('quarterpath.session'), undefined);

  const demo = await store.dispatch(signInDemo()).unwrap();
  await store.dispatch(loadPlan(demo)).unwrap();
  assert.equal(store.getState().planner.plan?.vision, initialPlan(true).vision);
  assert.equal(values.get(`quarterpath.planner.${personal.id}`) !== undefined, true);
  assert.equal(values.get('quarterpath.planner.demo'), undefined);
});
