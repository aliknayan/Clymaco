import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { Db } from '@/lib/db';
import * as schema from '@/lib/db/schema';

export type TestDb = { db: Db; client: PGlite; close: () => Promise<void> };

/**
 * An in process Postgres for tests, built from the checked in migrations so
 * the tests run against the same DDL the application deploys. No external
 * service, no fixtures loaded out of band.
 */
export async function makeTestDb(): Promise<TestDb> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: 'drizzle' });
  return { db: db as unknown as Db, client, close: () => client.close() };
}
