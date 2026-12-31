import { app } from './app.js';
import { connectDatabase, sequelize } from './config/database.js';
import { env } from './config/env.js';
import type { Server } from 'node:http';

let server: Server | undefined;

async function start() {
  try {
    await connectDatabase();
    server = app.listen(env.PORT, () =>
      console.log(`QuarterPath API listening on port ${env.PORT}`),
    );
  } catch (error) {
    console.error('Unable to start QuarterPath API', error);
    process.exit(1);
  }
}

async function shutdown(signal: string) {
  console.log(`${signal} received; shutting down`);
  if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
  await sequelize.close();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();
