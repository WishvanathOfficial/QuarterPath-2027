import 'dotenv/config';

const shared = {
  username: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'quarterpath',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  dialect: 'mysql' as const,
  dialectOptions: ['localhost', '127.0.0.1', '::1'].includes(
    String(process.env.DB_HOST || '127.0.0.1').toLowerCase(),
  )
    ? { allowPublicKeyRetrieval: true }
    : {},
  migrationStorageTableName: 'sequelize_meta',
};

export = {
  development: shared,
  test: { ...shared, database: `${shared.database}_test` },
  production: shared,
};
