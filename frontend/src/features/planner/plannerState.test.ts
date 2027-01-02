import { Buffer } from 'node:buffer';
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
  value: {
    localStorage: storage,
    sessionStorage: storage,
    crypto: webcrypto,
    dispatchEvent: () => true,
  },
  configurable: true,
});

test('demo edits survive reload without contacting the API or touching legacy accounts', async () => {
  const { apiClient } = await import('../../lib/apiClient');
  let requests = 0;
  apiClient.defaults.adapter = async () => {
    requests++;
    throw new Error('offline');
  };
  const { store } = await import('../../app/store');
  const { signInDemo, signOut } = await import('../auth/auth.thunks');
  const { loadPlan, savePlan } = await import('./planner.thunks');
  const { initialPlan } = await import('../dashboard/planner.js');
  storage.setItem('quarterpath.planner.legacy', 'preserve');
  const user = await store.dispatch(signInDemo()).unwrap();
  const { plan } = await store.dispatch(loadPlan(user)).unwrap();
  assert.deepEqual(plan, initialPlan(true));
  await store
    .dispatch(savePlan({ user, plan: { ...plan, vision: 'Demo edit' }, edit: { kind: 'vision' } }))
    .unwrap();
  await store.dispatch(signOut(user)).unwrap();
  assert.equal(store.getState().planner.plan, null);
  await store.dispatch(signInDemo()).unwrap();
  const loaded = await store.dispatch(loadPlan(user)).unwrap();
  assert.equal(loaded.plan.vision, 'Demo edit');
  assert.deepEqual(loaded.plan.tasks, plan.tasks);
  assert.equal(storage.getItem('quarterpath.planner.legacy'), 'preserve');
  await store.dispatch(signOut(user)).unwrap();
  assert.equal(requests, 0);
});

test('server accounts share a refresh, reject stale responses and leave browser plans alone', async () => {
  const { apiClient } = await import('../../lib/apiClient');
  const { AxiosError, AxiosHeaders } = await import('axios');
  const { store } = await import('../../app/store');
  const { signIn, signOut } = await import('../auth/auth.thunks');
  const { loadPlan, savePlan } = await import('./planner.thunks');
  const user = { id: 'server', name: 'Test', email: 'test@example.invalid' };
  let refreshes = 0;
  const snapshot = {
    year: 2027,
    version: 1,
    vision: 'Original',
    quarters: [],
    reviews: [],
    tasks: [],
    goals: [],
  };
  apiClient.defaults.adapter = async (config) => {
    const response = {
      headers: new AxiosHeaders(),
      config,
      status: 200,
      statusText: 'OK',
      data: { data: {} },
    };
    if (config.url === '/auth/login') response.data.data = { user, accessToken: 'old' };
    else if (config.url === '/auth/refresh') {
      refreshes++;
      response.data.data = { user, accessToken: 'new' };
    } else if (config.url?.startsWith('/plans')) {
      if (config.headers.Authorization === 'Bearer old')
        throw new AxiosError('Expired', undefined, config, undefined, { ...response, status: 401 });
      assert.equal(config.headers.Authorization, 'Bearer new');
      if (config.method === 'patch')
        throw new AxiosError('Conflict', undefined, config, undefined, {
          ...response,
          status: 409,
          data: { error: { code: 'VERSION_CONFLICT', message: 'Reload plan' } },
        });
      response.data.data = snapshot;
    }
    return response;
  };
  const demo = storage.getItem('quarterpath.planner.demo');
  await store.dispatch(signIn({ email: user.email, password: 'test-password' })).unwrap();
  await Promise.all([
    store.dispatch(loadPlan(user)).unwrap(),
    store.dispatch(loadPlan(user)).unwrap(),
  ]);
  assert.equal(refreshes, 1);
  const plan = store.getState().planner.plan!;
  assert.equal(plan.vision, 'Original');
  await store.dispatch(
    savePlan({ user, plan: { ...plan, vision: 'Edited' }, edit: { kind: 'vision' } }),
  );
  assert.equal(store.getState().planner.error, 'Reload plan');
  assert.equal(store.getState().planner.conflict, true);
  await store.dispatch(loadPlan(user)).unwrap();
  assert.equal(store.getState().planner.conflict, false);
  assert.equal(store.getState().planner.plan?.vision, 'Original');
  const { loadList } = await import('./planner.thunks');
  const offsets: number[] = [];
  const tasksQuery = { owner: user.id, version: 1, kind: 'tasks' as const, period: 2 };
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.params.to, '2027-02-28');
    offsets.push(config.params.offset);
    return {
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      data: {
        data: {
          version: 1,
          total: 2,
          offset: config.params.offset,
          items: [
            {
              id: String(config.params.offset),
              scheduledDate: '2027-02-11',
              status: 'planned',
              priority: 'medium',
            },
          ],
        },
      },
    };
  };
  const page = await store.dispatch(loadList(tasksQuery)).unwrap();
  assert.deepEqual(offsets, [0, 1]);
  assert.deepEqual(
    page.tasks?.map((t) => t.id),
    ['0', '1'],
  );
  assert.equal(page.tasks?.[0].date, '2027-02-11');
  assert.deepEqual(store.getState().planner.plan?.tasks, []);
  apiClient.defaults.adapter = async (config) => ({
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
    data: {
      data: {
        version: config.params.offset === 0 ? 1 : 2,
        total: 2,
        offset: config.params.offset,
        items: [{}],
      },
    },
  });
  await store.dispatch(loadList(tasksQuery));
  assert.match(store.getState().planner.list?.error ?? '', /plan changed/);
  assert.equal(store.getState().planner.list?.data, undefined);
  const { downloadCsv, loadReport } = await import('./planner.thunks');
  let releaseReport!: () => void;
  const slow = new Promise<void>((resolve) => {
    releaseReport = resolve;
  });
  apiClient.defaults.adapter = async (config) => {
    const period = config.params.period;
    if (period === 'Q1') await slow;
    return {
      data: { data: { period, version: period === 'Q3' ? 2 : 1 } },
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
    };
  };
  const reportQuery = { owner: user.id, version: 1, asOf: '2027-06-30' };
  const firstReport = store.dispatch(loadReport({ ...reportQuery, period: 'Q1' }));
  await store.dispatch(loadReport({ ...reportQuery, period: 'Q2' })).unwrap();
  releaseReport();
  await firstReport;
  assert.equal(store.getState().planner.report?.metrics?.period, 'Q2');
  await store.dispatch(loadReport({ ...reportQuery, period: 'Q3' }));
  assert.match(store.getState().planner.report?.error ?? '', /plan changed/);
  assert.equal(store.getState().planner.report?.metrics, undefined);
  const arg = { user, version: 1, period: 'Q2' as const };
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  apiClient.defaults.adapter = async (config) => {
    if (config.url?.endsWith('/export.csv')) {
      calls++;
      assert.equal(config.params.period, 'Q2');
      assert.equal(config.params.version, 1);
      if (calls === 1) throw new Error('Download failed');
      if (calls === 3) await pending;
      return {
        data: '"Task","Date"',
        status: 200,
        statusText: 'OK',
        config,
        headers: { 'content-type': 'text/csv' },
      };
    }
    return { data: { data: snapshot }, status: 200, statusText: 'OK', config, headers: {} };
  };
  assert.equal((await store.dispatch(downloadCsv(arg))).payload, 'Download failed');
  assert.equal(await store.dispatch(downloadCsv(arg)).unwrap(), '"Task","Date"');
  const blocked = store.dispatch(downloadCsv(arg));
  assert.ok(store.getState().planner.csvRequest);
  await store.dispatch(downloadCsv(arg));
  assert.equal(calls, 3);
  const late = store.dispatch(loadPlan(user));
  await store.dispatch(signOut(user)).unwrap();
  release();
  assert.match(String((await blocked).payload), /Session changed/);
  assert.equal(store.getState().planner.csvRequest, undefined);
  await late;
  assert.equal(store.getState().planner.plan, null);
  assert.equal(storage.getItem('quarterpath.planner.server'), null);
  assert.equal(storage.getItem('quarterpath.planner.demo'), demo);
});

test('legacy browser recovery verifies the local profile and preserves the source backup', async () => {
  const { browserBackup, backupContent } = await import('../settings/backup');
  const { initialPlan } = await import('../dashboard/planner.js');
  const email = 'fixture@example.invalid';
  const source = initialPlan(true);
  const password = 'local fixture';
  const passwordDigest = Buffer.from(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password)),
  ).toString('hex');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  storage.setItem('quarterpath.accounts', JSON.stringify([{ id: 'old', email, passwordDigest }]));
  storage.setItem('quarterpath.planner.old', JSON.stringify(source));
  await assert.rejects(browserBackup(email, 'wrong'));
  await assert.rejects(browserBackup('different@example.invalid', password));
  const recovered = await browserBackup(email, password);
  assert.equal(recovered.vision, source.vision);
  assert.equal(recovered.tasks.length, source.tasks.length);
  assert.ok(!JSON.stringify(recovered).includes(passwordDigest));
  assert.equal(storage.getItem('quarterpath.planner.old'), JSON.stringify(source));
  assert.throws(() =>
    backupContent({ ...source, tasks: [{ ...source.tasks[0], priority: 'invalid' }] }),
  );
});
