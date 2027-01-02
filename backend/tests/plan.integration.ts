import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { app } from '../src/app.js';
import { sequelize } from '../src/config/database.js';
import { User, Plan, MonthlyMilestone, Quarter } from '../src/models/index.js';

test('owned annual snapshots, quarter replacements and independent month writes', async () => {
  const ids: string[] = [];
  async function register() {
    const credentials = {
      email: randomUUID() + '@example.invalid',
      password: 'PlannerTest123!',
      name: 'Planner',
    };
    const {
      body: { data },
    } = await request(app).post('/api/v1/auth/register').send(credentials).expect(201);
    ids.push(data.user.id);
    const login = await request(app).post('/api/v1/auth/login').send(credentials).expect(200);
    return 'Bearer ' + login.body.data.accessToken;
  }
  const path = '/api/v1/plans/2027';
  try {
    const a = await register(),
      b = await register();
    const read = (token = a) => request(app).get(path).set('Authorization', token).expect(200);
    const put = (url: string, data: object, token = a) =>
      request(app)
        .put(path + url)
        .set('Authorization', token)
        .send(data);
    const vision = (version: number) =>
      request(app)
        .patch(path + '/vision')
        .set('Authorization', a)
        .send({ version, vision: '  Keep going  ' });
    await request(app).get(path).expect(401);
    const [first, second] = await Promise.all([read(), read()]);
    assert.deepEqual(first.body, second.body);
    assert.equal(await Plan.count({ where: { userId: ids[0] } }), 1);
    assert.equal(first.body.data.version, 1);
    assert.deepEqual(first.body.data.quarters, []);
    for (const url of [path + '?owner=x', path.replace('2027', '2028')])
      await request(app).get(url).set('Authorization', a).expect(400);
    const q = '/quarters/2',
      m = q + '/milestones/';
    const fields = { version: 2, theme: 'Spring', focus: 'Reading', months: ['A', '', 'C'] };
    await put('/quarters/5', fields).expect(400);
    await put(q, { ...fields, months: ['A'] }).expect(400);
    await put(q, { ...fields, userId: ids[1] }).expect(400);
    await put(q, { ...fields, theme: 'x'.repeat(121) }).expect(400);
    await put(m + 4, { version: 1, text: '' }).expect(400);
    await put(m + 1, { version: '1', text: '' }).expect(400);
    assert.equal((await vision(1).expect(200)).body.data.vision, 'Keep going');
    const saved = (await put(q, fields).expect(200)).body.data.quarters[0];
    assert.deepEqual(saved.months, fields.months);
    const slots = () =>
      MonthlyMilestone.findAll({
        where: { quarterId: saved.id },
        order: [['monthIndex', 'ASC']],
      }).then((rows) => rows.map((row) => row.get('id')));
    const original = await slots();
    assert.equal(original.length, 3);
    await put(m + 2, { version: 3, text: 'B' }).expect(200);
    const replaced = (await read()).body.data.quarters[0];
    assert.deepEqual(replaced, { ...saved, months: ['A', 'B', 'C'] });
    const results = await Promise.all([vision(4), put(m + 3, { version: 4, text: 'changed' })]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(results.find((r) => r.status === 409)?.body.error.code, 'VERSION_CONFLICT');
    assert.equal((await read()).body.data.version, 5);
    await put(q, { ...fields, version: 5, months: ['', '', ''] }).expect(200);
    assert.deepEqual(await slots(), original);
    assert.equal(await Quarter.count({ where: { planId: first.body.data.id } }), 1);
    const other = (await read(b)).body.data;
    assert.notEqual(other.id, first.body.data.id);
    assert.equal(other.vision, '');
    assert.deepEqual(other.quarters, []);
    const own = await put(m + 3, { version: 1, text: 'Other' }, b).expect(200);
    assert.deepEqual(own.body.data.quarters[0].months, ['', '', 'Other']);
    assert.deepEqual((await read()).body.data.quarters[0].months, ['', '', '']);
    const post = (url: string, body: object, token = a) =>
      request(app)
        .post(path + url)
        .set('Authorization', token)
        .send(body);
    const goal = (
      await post(q + '/goals', {
        version: 6,
        title: 'Study',
        lifeArea: 'Learning',
        target: 'Book',
      }).expect(200)
    ).body.data.goals[0];
    const task = {
      title: 'Read',
      scheduledDate: '2027-06-30',
      category: 'Learning',
      goalId: goal.id,
      status: 'completed',
      priority: 'medium',
      completedOn: '2027-07-02',
      notes: '',
    };
    await post('/tasks', { version: 2, ...task }, b).expect(400);
    await post('/tasks', { version: 7, ...task, scheduledDate: '2027-07-01' }).expect(400);
    const created = (await post('/tasks', { version: 7, ...task }).expect(200)).body.data.tasks[0];
    await request(app)
      .delete(path + '/tasks/' + created.id)
      .set('Authorization', b)
      .send({ version: 2 })
      .expect(404);
    const get = (url: string) =>
      request(app)
        .get(path + url)
        .set('Authorization', a)
        .expect(200);
    assert.equal(
      (await get('/tasks?from=2027-07-01&to=2027-07-31&by=completedOn')).body.data.total,
      1,
    );
    const q2Report = (await get('/reports?period=Q2&asOf=2027-06-30')).body.data;
    assert.equal(q2Report.rate, 100);
    assert.equal(q2Report.due.completed, 1);
    assert.equal(q2Report.overdue, 0);
    assert.equal(q2Report.goals[0].completed, 1);
    assert.equal(q2Report.months[2].completedInMonth, 0);
    const third = (await get('/reports?period=Q3')).body.data;
    assert.equal(third.total, 0);
    assert.equal(third.months[0].completedInMonth, 1);
    assert.deepEqual((await get('/dashboard')).body.data.quarters[1], q2Report.due);
    assert.equal((await get(q + '/goals?limit=1')).body.data.items[0].id, goal.id);
    assert.deepEqual((await get(q + '/goals?limit=1&offset=1')).body.data.items, []);
    const otherGoals = await request(app)
      .get(path + q + '/goals')
      .set('Authorization', b)
      .expect(200);
    assert.equal(otherGoals.body.data.total, 0);
    const otherCsv = await request(app)
      .get(path + '/export.csv')
      .set('Authorization', b)
      .expect(200);
    assert.doesNotMatch(otherCsv.text, /"Read"/);
    const csv = await get('/export.csv?period=Q2&version=8');
    assert.match(csv.headers['content-type'], /^text\/csv/);
    assert.match(csv.text, /"Read","2027-06-30","Q2","Study"/);
    assert.doesNotMatch((await get('/export.csv?period=Q3')).text, /"Read"/);
    await request(app)
      .get(path + '/export.csv?version=7')
      .set('Authorization', a)
      .expect(409);
    await request(app)
      .get(path + '/export.csv?version=0')
      .set('Authorization', a)
      .expect(400);
    const review = { selectedDate: '2027-01-01', wins: 'Read', challenges: '', nextSteps: '' };
    await put('/reviews/weekly', { ...review, version: 8 }).expect(200);
    await put('/reviews/weekly', { ...review, version: 9, selectedDate: '2027-01-03' }).expect(200);
    const history = (await get('/reviews')).body.data;
    assert.equal(history.total, 1);
    assert.equal(history.items[0].periodKey, 'weekly:2026-12-28');
    const backup = (await get('/export.json')).body.data;
    await request(app)
      .delete(path + q + '/goals/' + goal.id)
      .set('Authorization', a)
      .send({ version: 10 })
      .expect(200);
    assert.equal((await read()).body.data.tasks[0].goalId, null);
    await request(app)
      .delete(path + '/tasks/' + created.id)
      .set('Authorization', a)
      .send({ version: 11 })
      .expect(200);
    const { receipt } = (await post('/import/preview', { version: 12, backup }).expect(200)).body
      .data;
    await post('/import', {
      version: 12,
      receipt,
      backup: { ...backup, vision: 'Changed' },
    }).expect(400);
    const restored = (await post('/import', { version: 12, receipt, backup }).expect(200)).body
      .data;
    assert.equal(restored.goals[0].id, restored.tasks[0].goalId);
    assert.notEqual(restored.goals[0].id, goal.id);
    assert.equal(
      (await post('/import', { version: 12, receipt, backup }).expect(200)).body.data.version,
      13,
    );
    assert.deepEqual((await read(b)).body.data.tasks, []);
    const range = '/tasks?from=2027-06-30&to=2027-06-30';
    const another = (
      await post('/tasks', {
        ...task,
        goalId: restored.goals[0].id,
        version: 13,
        title: 'Second',
      }).expect(200)
    ).body.data;
    const firstPage = (await get(range + '&limit=1&status=completed')).body.data;
    const nextPage = (await get(range + '&limit=1&offset=1')).body.data;
    assert.equal(firstPage.total, 2);
    assert.equal(firstPage.version, 14);
    assert.deepEqual([...firstPage.items, ...nextPage.items], another.tasks);
    assert.equal((await get(range + '&by=completedOn')).body.data.total, 0);
    assert.equal((await get(range + '&status=planned')).body.data.total, 0);
    const filtered = '/reviews?from=2027-01-03&to=2027-01-03&type=weekly';
    assert.deepEqual((await get(filtered)).body.data.items, another.reviews);
    assert.equal((await get('/reviews?to=2027-01-02')).body.data.total, 0);
    assert.deepEqual((await get(filtered + '&offset=1')).body.data.items, []);
    for (const url of [range, filtered]) {
      const other = await request(app)
        .get(path + url)
        .set('Authorization', b)
        .expect(200);
      assert.equal(other.body.data.total, 0);
    }
  } finally {
    await User.destroy({ where: { id: ids } });
    await sequelize.close();
  }
});
