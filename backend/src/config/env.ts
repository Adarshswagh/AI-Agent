import dotenv from 'dotenv';
import { z } from 'zod';

// Load .env file
dotenv.config();

const envSchema = z
  .object({
    PORT: z.string().default('5000').transform((val) => parseInt(val, 10)),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    FRONTEND_URL: z.string().default('http://localhost:5173'),
    DATABASE_URL: z.string().default('postgresql://postgres@localhost:5432/webpilot_db?schema=public'),
    JWT_SECRET: z.string().default('webpilot_dev_access_secret_key_not_for_prod'),
    JWT_REFRESH_SECRET: z.string().default('webpilot_dev_refresh_secret_key_not_for_prod'),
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
    CREDENTIALS_ENCRYPTION_KEY: z.string().default('webpilot_dev_credentials_encryption_key_32b'),
    WHATSAPP_VERIFY_TOKEN: z.string().default('webpilot_whatsapp_verify_2026'),
    WHATSAPP_APP_SECRET: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (!process.env.JWT_SECRET || data.JWT_SECRET.includes('not_for_prod') || data.JWT_SECRET.length < 16) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET must be explicitly configured (>= 16 chars) in production.',
        });
      }
      if (
        !process.env.JWT_REFRESH_SECRET ||
        data.JWT_REFRESH_SECRET.includes('not_for_prod') ||
        data.JWT_REFRESH_SECRET.length < 16
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_REFRESH_SECRET must be explicitly configured (>= 16 chars) in production.',
        });
      }
    }
  });

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('Invalid environment variables:', _env.error.format());
  throw new Error('Invalid environment configuration');
}

export const env = _env.data;
