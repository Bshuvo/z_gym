// Reads and VALIDATES environment variables once, at startup.
// If something is missing the server stops immediately with a readable message
// (much better than a confusing crash later).
import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required (PostgreSQL connection string)'),
  CLIENT_ORIGIN: z
    .string()
    .url('CLIENT_ORIGIN must be a full URL such as http://localhost:5173')
    .transform((value) => value.replace(/\/$/, '')),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters (use a long random value)'),
  JWT_EXPIRES_IN_DAYS: z.coerce.number().int().positive().default(7),
  GYM_UTC_OFFSET_MINUTES: z.coerce.number().int().min(-720).max(840).default(0),
  INACTIVITY_DAYS: z.coerce.number().int().positive().default(14),
  EXPIRY_WARNING_DAYS: z.coerce.number().int().positive().default(7),
  ATTENDANCE_DROP_WINDOW_DAYS: z.coerce.number().int().positive().default(14),
  ATTENDANCE_DROP_PERCENT: z.coerce.number().int().min(1).max(100).default(50),
  ATTENDANCE_DROP_MIN_VISITS: z.coerce.number().int().positive().default(4),
  RETENTION_CRON: z.string().default('0 6 * * *'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('\nInvalid or missing environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  console.error('\nCopy server/.env.example to server/.env and fill in the values.\n');
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
