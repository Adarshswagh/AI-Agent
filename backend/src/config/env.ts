import dotenv from 'dotenv';
import { z } from 'zod';

// Load .env file
dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('5000').transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().default('postgresql://postgres@localhost:5432/webpilot_db?schema=public'),
  JWT_SECRET: z.string().default('webpilot_jwt_access_secret_key_prod_safe_2026'),
  JWT_REFRESH_SECRET: z.string().default('webpilot_jwt_refresh_secret_key_prod_safe_2026'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.string().default('6379').transform((val) => parseInt(val, 10)),
  REDIS_PASSWORD: z.string().optional().default(''),
  USE_IN_MEMORY_REDIS: z
    .string()
    .optional()
    .default('true')
    .transform((val) => val === 'true'),
  AI_SERVICE_URL: z.string().default('http://127.0.0.1:8000'),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('Invalid environment variables:', _env.error.format());
  throw new Error('Invalid environment configuration');
}

export const env = _env.data;
