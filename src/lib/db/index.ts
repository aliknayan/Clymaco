import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { serverEnv } from '@/lib/env';
import * as schema from './schema';

/**
 * Widened to the dialect neutral Drizzle handle so the same helpers run
 * against postgres-js in the application and against PGlite in tests.
 */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

type Globals = typeof globalThis & {
  __clymacoSql?: ReturnType<typeof postgres>;
  __clymacoDb?: Db;
};

const globals = globalThis as Globals;

/**
 * The connection is opened on first use, never at import time, so a build or
 * a unit test that never touches the database does not need DATABASE_URL.
 * The client is cached on globalThis to survive hot reloads in development.
 */
export function getDb(): Db {
  if (!globals.__clymacoDb) {
    globals.__clymacoSql ??= postgres(serverEnv().DATABASE_URL, {
      max: process.env.NODE_ENV === 'production' ? 5 : 2,
      prepare: false,
    });
    globals.__clymacoDb = drizzle(globals.__clymacoSql, { schema });
  }
  return globals.__clymacoDb;
}

/** Convenience handle. Resolves to the lazily created client on first access. */
export const db: Db = new Proxy({} as Db, {
  get(_target, property) {
    const instance = getDb();
    const value = (instance as unknown as Record<string | symbol, unknown>)[property];
    // `constructor` is forwarded unbound: Drizzle's is() checks the static
    // entityKind on it, and a bound function does not carry statics.
    if (typeof value === 'function' && property !== 'constructor') return value.bind(instance);
    return value;
  },
});

export { schema };
