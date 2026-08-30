import { sql } from 'drizzle-orm';
import { db } from '@/lib/db';

export type HealthResult = {
  ok: boolean;
  checks: {
    database: { ok: boolean; latencyMs: number | null; error?: string };
  };
  at: string;
};

/**
 * Verifies the process can reach Postgres. Kept free of app logic so it can
 * be used by the health route, by tests and by a deploy smoke check.
 */
export async function runHealthCheck(): Promise<HealthResult> {
  const startedAt = Date.now();
  try {
    await db.execute(sql`select 1`);
    return {
      ok: true,
      checks: { database: { ok: true, latencyMs: Date.now() - startedAt } },
      at: new Date().toISOString(),
    };
  } catch (error: unknown) {
    return {
      ok: false,
      checks: {
        database: {
          ok: false,
          latencyMs: null,
          error: error instanceof Error ? error.message : 'unknown database error',
        },
      },
      at: new Date().toISOString(),
    };
  }
}
