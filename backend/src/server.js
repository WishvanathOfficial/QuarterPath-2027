import { app } from './app.js';
import { connectDatabase, sequelize } from './config/database.js';
import { env } from './config/env.js';

let server;

async function start() {
  try {
    await connectDatabase();
    server = app.listen(env.PORT, () => console.log(`QuarterPath API listening on port ${env.PORT}`));
  } catch (error) {
    console.error('Unable to start QuarterPath API', error);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  if (server) await new Promise((resolve) => server.close(resolve));
  await sequelize.close();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();
