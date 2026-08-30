import { z } from 'zod';

/**
 * Server environment. Validated once, at first import, so a missing variable
 * fails loudly at boot rather than silently at the first query.
 *
 * Variables belonging to phases not yet built are optional here and are
 * promoted to required when the phase that needs them lands.
 */
const serverSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required, see .env.example'),
  DATABASE_URL_UNPOOLED: z.string().optional(),
  APP_ENV: z.enum(['development', 'preview', 'production']).default('development'),

  AUTH_SECRET: z.string().optional(),
  AUTH_URL: z.string().url().optional(),
  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),

  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),

  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_ENDPOINT: z.string().optional(),

  SENTRY_DSN: z.string().optional(),
  CRON_SECRET: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | null = null;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

/** Public base URL, safe to read on the client. */
export const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
