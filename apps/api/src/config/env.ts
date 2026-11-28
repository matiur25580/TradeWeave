import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/tradeweave'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug']).default('info'),
  AUTH_ACCESS_TOKEN_SECRET: z.string().min(32).default('tradeweave-development-secret-change-before-production'),
  AUTH_ACCESS_TOKEN_TTL: z.string().default('15m'),
  AUTH_REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(30),
}).superRefine((value, context) => {
  if (value.NODE_ENV === 'production' && (value.AUTH_ACCESS_TOKEN_SECRET === 'tradeweave-development-secret-change-before-production' || value.AUTH_ACCESS_TOKEN_SECRET.startsWith('replace-this-'))) {
    context.addIssue({ code: 'custom', path: ['AUTH_ACCESS_TOKEN_SECRET'], message: 'A unique AUTH_ACCESS_TOKEN_SECRET is required in production.' });
  }
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', z.treeifyError(parsed.error));
  process.exit(1);
}
export const env = parsed.data;
