import { and, eq, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { db as defaultDb, type Db } from '@/lib/db';

/**
 * A table that holds client data. Every such table carries org_id, and every
 * read or write of one goes through TenantDb below.
 */
export type TenantTable = PgTable & { orgId: PgColumn };

export type TenantScope = { orgId: string; userId: string };

/** Insert payload with org_id removed, because the scope supplies it. */
export type TenantInsert<T extends TenantTable> = Omit<T['$inferInsert'], 'orgId'>;

/**
 * The only sanctioned way to touch client data.
 *
 * The org predicate is added here, not by the caller, and the insert type omits
 * orgId so it cannot be supplied, or forgotten, at the call site. There is no
 * escape hatch on this class. Code that needs a genuinely cross-org read (the
 * rule table, the material taxonomy, the audit reader) uses the raw client and
 * carries a comment saying why.
 *
 * The casts below are contained here on purpose: Drizzle's builder generics do
 * not survive a table type as loose as TenantTable, so the type safety is
 * asserted once, in one file, and the public signatures above stay exact.
 */
export class TenantDb {
  constructor(
    readonly scope: TenantScope,
    private readonly database: Db = defaultDb,
  ) {}

  private predicate(table: TenantTable, where?: SQL): SQL {
    const scoped = eq(table.orgId, this.scope.orgId);
    // and() returns undefined only for an empty condition list, which cannot
    // happen here because the org predicate is always present.
    return (where ? and(scoped, where) : scoped) as SQL;
  }

  async select<T extends TenantTable>(table: T, where?: SQL): Promise<T['$inferSelect'][]> {
    const rows = await this.database
      .select()
      .from(table as PgTable)
      .where(this.predicate(table, where));
    return rows as T['$inferSelect'][];
  }

  async selectOne<T extends TenantTable>(table: T, where?: SQL): Promise<T['$inferSelect'] | null> {
    const rows = await this.database
      .select()
      .from(table as PgTable)
      .where(this.predicate(table, where))
      .limit(1);
    return (rows[0] ?? null) as T['$inferSelect'] | null;
  }

  async insert<T extends TenantTable>(
    table: T,
    values: TenantInsert<T> | TenantInsert<T>[],
  ): Promise<T['$inferSelect'][]> {
    const rows = (Array.isArray(values) ? values : [values]).map((value) => ({
      ...value,
      orgId: this.scope.orgId,
    }));
    const inserted = await this.database
      .insert(table as PgTable)
      .values(rows as PgTable['$inferInsert'][])
      .returning();
    return inserted as T['$inferSelect'][];
  }

  async update<T extends TenantTable>(
    table: T,
    values: Partial<TenantInsert<T>>,
    where?: SQL,
  ): Promise<T['$inferSelect'][]> {
    const updated = await this.database
      .update(table as PgTable)
      .set(values as PgTable['$inferInsert'])
      .where(this.predicate(table, where))
      .returning();
    return updated as T['$inferSelect'][];
  }

  async delete<T extends TenantTable>(table: T, where?: SQL): Promise<T['$inferSelect'][]> {
    const deleted = await this.database
      .delete(table as PgTable)
      .where(this.predicate(table, where))
      .returning();
    return deleted as T['$inferSelect'][];
  }
}

export function tenantDb(scope: TenantScope, database?: Db): TenantDb {
  return new TenantDb(scope, database);
}
