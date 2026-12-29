import { Sequelize } from 'sequelize';
import { env } from './env.js';

const isLoopbackDatabase = ['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST.toLowerCase());

export const sequelize = new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
  host: env.DB_HOST,
  port: env.DB_PORT,
  dialect: 'mysql',
  dialectOptions: isLoopbackDatabase ? { allowPublicKeyRetrieval: true } : {},
  logging: env.DB_LOGGING === 'true' ? console.log : false,
  define: { underscored: true, timestamps: true },
  pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
});

export async function connectDatabase() {
  await sequelize.authenticate();
}
