import { test, expect, type BrowserContext, type Route } from '@playwright/test';
import { Buffer } from 'node:buffer';

const identity = { id: 'synthetic', name: 'Fixture', email: 'planner@example.invalid' };
const session = { user: identity, accessToken: 'fixture' };
const counts = { quarters: 4, tasks: 0, reviews: 0, goals: 0 };
const snapshot = (version: number) => ({
  version,
  vision: '',
  goals: [],
  reviews: [],
  tasks: [],
  quarters: [1, 2, 3, 4].map((number) => ({
    id: String(number),
    number,
    theme: '',
    focus: '',
    months: ['', '', ''],
  })),
});
const ok = (route: Route, data: unknown) => route.fulfill({ json: { data } });
const fail = (route: Route, status: number, message: string) =>
  route.fulfill({
    status,
    json: { error: { code: status === 409 ? 'VERSION_CONFLICT' : 'UNAVAILABLE', message } },
  });

async function fixture(
  context: BrowserContext,
  handle: (route: Route, path: string) => Promise<void>,
  demo = false,
) {
  await context.addInitScript((demo) => {
    if (sessionStorage.getItem('test-initialized')) return;
    sessionStorage.setItem('test-initialized', 'yes');
    if (demo)
      localStorage.setItem('quarterpath.session', JSON.stringify({ id: 'demo', demo: true }));
    else sessionStorage.setItem('quarterpath.owner', 'synthetic');
  }, demo);
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/v1/')) return handle(route, url.pathname.slice(7));
    if (url.origin !== 'http://127.0.0.1:41937') return route.abort();
    return route.continue();
  });
}

test('oversized file never reaches preview and lost replacement response retries identical receipt', async ({
  context,
  page,
}) => {
  const previews: unknown[] = [],
    attempts: unknown[] = [];
  await fixture(context, async (route, path) => {
    if (path === '/auth/refresh') return ok(route, session);
    if (path === '/plans/2027') return ok(route, snapshot(1));
    if (path.endsWith('/import/preview')) {
      previews.push(route.request().postDataJSON());
      return ok(route, {
        version: 1,
        receipt: 'fixture-receipt',
        current: counts,
        incoming: counts,
      });
    }
    if (path.endsWith('/import')) {
      attempts.push(route.request().postDataJSON());
      if (attempts.length === 1) return route.abort();
      return ok(route, snapshot(2));
    }
    return route.abort();
  });
  await page.goto('/dashboard/settings');
  await page.locator('input[type=file]').setInputFiles({
    name: 'oversized.json',
    mimeType: 'application/json',
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(page.getByText(/5 MB or smaller/)).toBeVisible();
  expect(previews).toHaveLength(0);
  await page.getByRole('button', { name: 'Start fresh' }).click();
  const replace = page.getByRole('button', { name: 'Replace plan' });
  page.on('dialog', (dialog) => dialog.accept());
  await replace.click();
  await expect(page.getByRole('alert')).toContainText('Could not confirm the replacement');
  await replace.click();
  await expect(page.getByText('Plan replaced successfully.')).toBeVisible();
  expect(previews).toHaveLength(1);
  expect(attempts).toHaveLength(2);
  expect(attempts[0]).toMatchObject({ version: 1, receipt: 'fixture-receipt' });
  expect(attempts[1]).toEqual(attempts[0]);
});

test('competing vision drafts survive a failed reload and require explicit save', async ({
  context,
  page,
}) => {
  let version = 1,
    writes = 0,
    interrupt = false;
  await fixture(context, async (route, path) => {
    if (path === '/auth/refresh') return ok(route, session);
    if (path === '/plans/2027') {
      if (interrupt) {
        interrupt = false;
        return fail(route, 503, 'Unavailable');
      }
      return ok(route, snapshot(version));
    }
    if (path.endsWith('/vision')) {
      writes++;
      if (route.request().postDataJSON().version !== version) return fail(route, 409, 'Conflict');
      return ok(route, snapshot(++version));
    }
    return route.abort();
  });
  const competing = await context.newPage();
  for (const tab of [page, competing]) {
    await tab.goto('/dashboard');
    await tab.getByRole('button', { name: 'Annual vision' }).click();
    await tab.locator('#annual-vision').fill(tab === page ? 'Earlier' : 'Retained draft');
  }
  await page.getByText('Save vision').click();
  await expect(page.getByText('Annual vision saved.')).toBeVisible();
  await competing.getByText('Save vision').click();
  const dialog = competing.getByRole('dialog');
  await expect(dialog).toBeVisible();
  interrupt = true;
  await dialog.getByText('Load latest plan').click();
  await expect(dialog.getByText('Unavailable')).toBeVisible();
  await dialog.getByText('Load latest plan').click();
  await expect(dialog).toBeHidden();
  await expect(competing.locator('#annual-vision')).toHaveValue('Retained draft');
  expect(writes).toBe(2);
  await competing.getByText('Save vision').click();
  await expect(competing.getByText('Annual vision saved.')).toBeVisible();
  expect(writes).toBe(3);
});

test('offline demo navigates all screens without API traffic', async ({ context, page }) => {
  const calls: string[] = [];
  await fixture(
    context,
    async (route, path) => {
      calls.push(path);
      await route.abort();
    },
    true,
  );
  for (const [path, selector] of [
    ['', 'dashboard-page'],
    ['quarters', 'quarter-planner'],
    ['daily', 'daily-planner'],
    ['monthly', 'monthly-planner'],
    ['reports', 'reports-page'],
    ['reviews', 'reviews-page'],
    ['settings', 'settings-page'],
  ]) {
    await page.goto('/dashboard/' + path);
    await expect(page.locator('.' + selector)).toBeVisible();
    await expect(page.locator('.workspace-loader')).toHaveCount(0);
  }
  expect(calls).toEqual([]);
});

test('interrupted refresh retries and failed logout keeps planner data inaccessible', async ({
  context,
  page,
}) => {
  let refreshes = 0,
    logouts = 0;
  await fixture(context, async (route, path) => {
    if (path === '/auth/refresh') return ++refreshes === 1 ? route.abort() : ok(route, session);
    if (path === '/auth/logout')
      return ++logouts === 1 ? route.abort() : route.fulfill({ status: 204 });
    if (path === '/plans/2027') return ok(route, snapshot(1));
    return route.abort();
  });
  await page.goto('/dashboard');
  await expect(page.getByRole('alert')).toContainText('restore your session');
  await expect(page.locator('.workspace-loader')).toHaveCount(0);
  await page.getByText('Retry session').click();
  await expect(page.locator('.dashboard-page')).toBeVisible();
  await page.locator('.account-menu > button').click();
  await page.getByRole('button', { name: /Log out/ }).click();
  await expect(page.getByRole('alert')).toContainText('Server logout could not be confirmed');
  expect(await page.evaluate(() => sessionStorage.getItem('quarterpath.owner'))).toBeNull();
  await expect(page.locator('.dashboard-page')).toHaveCount(0);
  await page.getByText('Retry server logout').click();
  await expect.poll(() => logouts).toBe(2);
  await page.goto('/dashboard');
  await expect(page.locator('.auth-form')).toBeVisible();
  expect(refreshes).toBe(2);
});

test('expired refresh clears the owner and never exposes a previous plan', async ({
  context,
  page,
}) => {
  let calls = 0;
  await fixture(context, async (route) => {
    calls++;
    await fail(route, 401, 'Expired');
  });
  await page.goto('/dashboard');
  await expect(page.getByRole('alert')).toContainText('session expired');
  await expect(page.locator('.auth-form')).toBeVisible();
  await expect(page.getByText('Retry session')).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('quarterpath.owner'))).toBeNull();
  expect(calls).toBe(1);
});

for (const [routeName, open, field, submit] of [
  ['quarters', 'Edit quarter plan', 'theme', 'Save quarter plan'],
  ['quarters', 'Add goal', 'title', 'Save goal'],
  ['monthly', 'Edit milestone', 'milestone', 'Save milestone'],
  ['daily', 'Add task', 'title', 'Create task'],
  ['reviews', '', 'wins', 'Save review'],
] as const) {
  test(submit + ' keeps the open draft when a newer plan is loaded', async ({ context, page }) => {
    let version = 1,
      writes = 0;
    await fixture(context, async (route, path) => {
      if (path === '/auth/refresh') return ok(route, session);
      if (route.request().method() !== 'GET') {
        writes++;
        const body = route.request().postDataJSON();
        if (body.version === 1) {
          version = 2;
          return fail(route, 409, 'Conflict');
        }
        if (body.version !== 2) return fail(route, 400, 'Missing version');
        return ok(route, snapshot(++version));
      }
      if (path === '/plans/2027') return ok(route, snapshot(version));
      return ok(route, { version, items: [], offset: 0, total: 0 });
    });
    await page.goto('/dashboard/' + routeName);
    if (open)
      await page
        .getByRole('button', { name: new RegExp(open) })
        .first()
        .click();
    const editor = page.locator('[name="' + field + '"]');
    await editor.fill('Draft value');
    if (open === 'Add goal') await page.locator('[name=target]').fill('One chapter');
    const save = page.getByRole('button', { name: submit, exact: true });
    await save.click();
    if (open === 'Add task') {
      await expect(page.locator('dialog.planner-conflict')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('dialog.planner-conflict')).toHaveCount(0);
      await expect(editor).toHaveValue('Draft value');
      expect(writes).toBe(1);
      await save.click();
    }
    await page.getByRole('button', { name: 'Load latest plan' }).click();
    await expect(page.locator('dialog.planner-conflict')).toHaveCount(0);
    await expect(editor).toHaveValue('Draft value');
    expect(writes).toBe(open === 'Add task' ? 2 : 1);
    await save.click();
    await expect.poll(() => version).toBe(3);
    expect(writes).toBe(open === 'Add task' ? 3 : 2);
  });
}
