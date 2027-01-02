// Synthetic recovery rehearsal only. Never connect to an application database.
import assert from 'node:assert/strict';
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

process.umask(0o077);
const dir = mkdtempSync(join(tmpdir(), 'qp-'));
const servers: ChildProcess[] = [];
const database = 'recovery_test';
const env = {
  PATH: process.env.PATH,
  HOME: dir,
  NODE_ENV: 'test',
  DEV_SEED_PASSWORD: randomBytes(24).toString('hex'),
};
const run = (name: string, args: string[], input?: string | Buffer) =>
  execFileSync(name, args, { env, input, stdio: ['pipe', 'pipe', 'pipe'] });
const client = (socket: string) => [
  '--no-defaults',
  '--protocol=SOCKET',
  '--socket=' + socket,
  '-uroot',
];
const query = (socket: string, sql: string) =>
  run('mysql', [...client(socket), '-NB'], sql)
    .toString()
    .trim();

async function start(name: string) {
  const socket = join(dir, name + '.sock');
  const options = [
    '--no-defaults',
    '--datadir=' + join(dir, name),
    '--log-error=' + join(dir, name + '.log'),
  ];
  run('mysqld', [...options, '--initialize-insecure']);
  const server = spawn(
    'mysqld',
    [
      ...options,
      '--skip-networking',
      '--mysqlx=OFF',
      '--socket=' + socket,
      '--pid-file=' + join(dir, name + '.pid'),
    ],
    { env, stdio: 'ignore' },
  );
  servers.push(server);
  for (let attempt = 0; attempt < 120; attempt++) {
    if (server.exitCode !== null) break;
    try {
      query(socket, 'CREATE DATABASE recovery_test');
      return socket;
    } catch {
      await delay(100);
    }
  }
  throw new Error('Could not initialize isolated ' + name + ' server.');
}

function snapshot(socket: string) {
  const tables = query(socket, 'SHOW TABLES FROM recovery_test').split('\n');
  assert(tables.length > 1);
  const counts = tables.map((table) => [
    table,
    query(socket, 'SELECT COUNT(*) FROM recovery_test.' + table),
  ]);
  const linked = query(
    socket,
    `USE recovery_test;
    SELECT u.id,p.id,q.number,g.title,t.title,t.scheduled_date FROM users u
    JOIN plans p ON p.user_id=u.id JOIN quarters q ON q.plan_id=p.id
    JOIN goals g ON g.quarter_id=q.id JOIN tasks t ON t.goal_id=g.id AND t.plan_id=p.id`,
  );
  assert.match(linked, /Recovery goal\tRecovery task\t2027-01-12$/);
  return { counts, linked };
}

try {
  const source = await start('source');
  const config = join(dir, 'config.json');
  writeFileSync(
    config,
    JSON.stringify({
      test: {
        dialect: 'mysql',
        username: 'root',
        database,
        dialectOptions: { socketPath: source },
        migrationStorageTableName: 'sequelize_meta',
      },
    }),
  );
  for (const command of ['db:migrate', 'db:seed:all']) {
    run('sequelize-cli', [
      command,
      '--config',
      config,
      '--migrations-path',
      'dist/migrations',
      '--seeders-path',
      'dist/seeders',
    ]);
  }
  query(
    source,
    `USE recovery_test;
    SET @q=UUID(), @g=UUID(), @p=(SELECT id FROM plans);
    INSERT INTO quarters(id,plan_id,number,theme,focus,created_at,updated_at) VALUES (@q,@p,1,'Rehearsal','',NOW(),NOW());
    INSERT INTO goals(id,quarter_id,title,life_area,target,created_at,updated_at) VALUES (@g,@q,'Recovery goal','Personal','',NOW(),NOW());
    INSERT INTO tasks(id,plan_id,goal_id,title,scheduled_date,notes,created_at,updated_at) VALUES (UUID(),@p,@g,'Recovery task','2027-01-12','',NOW(),NOW());`,
  );
  const before = snapshot(source);
  const dump = run('mysqldump', [
    ...client(source),
    '--single-transaction',
    '--no-tablespaces',
    '--set-gtid-purged=OFF',
    database,
  ]);
  const key = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(dump), cipher.final()]);
  const file = join(dir, 'backup.enc');
  writeFileSync(file, Buffer.concat([iv, cipher.getAuthTag(), encrypted]));
  function decrypt(bytes: Buffer) {
    const reader = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
    reader.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([reader.update(bytes.subarray(28)), reader.final()]);
  }
  const corrupt = readFileSync(file);
  corrupt[28] ^= 1;
  assert.throws(() => decrypt(corrupt));
  const target = await start('target');
  assert.notEqual(query(source, 'SELECT @@server_uuid'), query(target, 'SELECT @@server_uuid'));
  run('mysql', [...client(target), database], decrypt(readFileSync(file)));
  assert.deepEqual(snapshot(target), before);
  console.log(
    'Recovery passed. Matched',
    before.counts.length,
    'table counts and the user-to-task chain. Corrupt backup rejected.',
  );
} finally {
  await Promise.all(
    servers.map(async (server) => {
      if (server.exitCode !== null || server.signalCode !== null) return;
      const stopped = once(server, 'exit');
      server.kill('SIGTERM');
      await stopped;
    }),
  );
  rmSync(dir, { recursive: true, force: true });
}
