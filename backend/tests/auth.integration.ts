import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { app } from '../src/app.js';
import { sequelize } from '../src/config/database.js';
import { User } from '../src/models/index.js';

test('account registration, refresh rotation, ownership and logout', async () => {
  const email = `${randomUUID()}@example.invalid`;
  let userId = '';
  try {
    const registered = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Test Planner', email, password: 'GoodPassword123!' });
    assert.equal(registered.status, 201);
    userId = registered.body.data.user.id as string;
    assert.ok(registered.body.data.accessToken);
    const firstCookie = registered.headers['set-cookie'];
    assert.ok(firstCookie);
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${registered.body.data.accessToken}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.email, email);
    assert.equal((await request(app).get('/api/v1/auth/me')).status, 401);
    const requests = await Promise.all(
      [1, 2].map(() => request(app).post('/api/v1/auth/refresh').set('Cookie', firstCookie)),
    );
    assert.deepEqual(requests.map((result) => result.status).sort(), [200, 401]);
    const refreshed = requests.find((result) => result.status === 200)!;
    assert.equal(refreshed.status, 200);
    assert.equal(
      (await request(app).post('/api/v1/auth/refresh').set('Cookie', firstCookie)).status,
      401,
    );
    const signedOut = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', refreshed.headers['set-cookie']);
    assert.equal(signedOut.status, 200);
    assert.equal(
      (
        await request(app)
          .post('/api/v1/auth/refresh')
          .set('Cookie', refreshed.headers['set-cookie'])
      ).status,
      401,
    );
  } finally {
    if (userId) await User.destroy({ where: { id: userId } });
    await sequelize.close();
  }
});
