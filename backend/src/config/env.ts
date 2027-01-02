import 'dotenv/config';
import { z } from 'zod';

const duration = z
  .string()
  .regex(/^[1-9]\d{0,5}[smhd]$/)
  .transform((value) => {
    const unit = value.slice(-1) as 's' | 'm' | 'h' | 'd';
    return Number(value.slice(0, -1)) * { s: 1, m: 60, h: 3600, d: 86400 }[unit];
  });
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5001),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
    DB_HOST: z.string().default('127.0.0.1'),
    DB_PORT: z.coerce.number().int().positive().default(3306),
    DB_NAME: z.string().min(1).default('quarterpath'),
    DB_USER: z.string().min(1).default('root'),
    DB_PASSWORD: z.string().default(''),
    DB_LOGGING: z.enum(['true', 'false']).default('false'),
    JWT_ACCESS_SECRET: z.string().min(32).default('development-only-access-secret-000000'),
    JWT_REFRESH_SECRET: z.string().min(32).default('development-only-refresh-secret-00000'),
    JWT_ACCESS_TTL: duration.prefault('15m'),
    JWT_REFRESH_TTL: duration.prefault('7d'),
  })
  .refine(
    (config) =>
      config.NODE_ENV !== 'production' ||
      (config.CLIENT_ORIGIN.startsWith('https://') &&
        config.JWT_ACCESS_SECRET !== config.JWT_REFRESH_SECRET &&
        [config.JWT_ACCESS_SECRET, config.JWT_REFRESH_SECRET].every(
          (key) => !key.startsWith('development-only-') && !key.startsWith('replace-with-'),
        )),
    'Set an HTTPS client origin and distinct deployment secrets.',
  );

const result = schema.safeParse(process.env);
if (!result.success) {
  console.error('Invalid environment configuration', result.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = result.data;
