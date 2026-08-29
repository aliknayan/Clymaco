import { eq, sql } from 'drizzle-orm';
import { pgTable, text } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeTestDb, type TestDb } from '@/test/db';
import { tenantDb } from '@/lib/db/tenant';
import { loadActiveContext, membershipRole } from './context';
import { ForbiddenError } from './errors';
import { memberships, orgs, users } from './schema';

/**
 * A stand in for any future tenant table. Phase 2 ships no client data of its
 * own, and the scoping rule has to be proved before phase 6 writes any. It is
 * created by raw DDL in the test rather than added to the schema barrel.
 */
const tenantWidget = pgTable('tenant_widget', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  label: text('label').notNull(),
});

let harness: TestDb;

const CLYMACO = 'org-clymaco';
const ORG_A = 'org-a';
const ORG_B = 'org-b';

const CLIENT_ADMIN_A = 'user-client-admin-a';
const CLIENT_USER_A = 'user-client-user-a';
const CONSULTANT = 'user-consultant';

beforeAll(async () => {
  harness = await makeTestDb();
  const { db } = harness;

  await db.insert(orgs).values([
    { id: CLYMACO, name: 'Clymaco Sustainability Services LLP', type: 'clymaco' },
    { id: ORG_A, name: 'Alpha Exports', type: 'client' },
    { id: ORG_B, name: 'Bravo Textiles', type: 'client' },
  ]);

  await db.insert(users).values([
    { id: CLIENT_ADMIN_A, email: 'admin@alpha.example' },
    { id: CLIENT_USER_A, email: 'user@alpha.example' },
    { id: CONSULTANT, email: 'consultant@clymaco.example' },
  ]);

  await db.insert(memberships).values([
    { userId: CLIENT_ADMIN_A, orgId: ORG_A, role: 'CLIENT_ADMIN' },
    { userId: CLIENT_USER_A, orgId: ORG_A, role: 'CLIENT_USER' },
    { userId: CONSULTANT, orgId: CLYMACO, role: 'CONSULTANT' },
  ]);

  await db.execute(
    sql`create table tenant_widget (id text primary key, org_id text not null, label text not null)`,
  );
  await db.execute(
    sql`insert into tenant_widget (id, org_id, label) values
      ('w-a1', ${ORG_A}, 'alpha one'),
      ('w-a2', ${ORG_A}, 'alpha two'),
      ('w-b1', ${ORG_B}, 'bravo one')`,
  );
});

afterAll(async () => {
  await harness.close();
});

describe('a client admin of org A', () => {
  it('resolves to org A when no org is requested', async () => {
    const context = await loadActiveContext(harness.db, {
      userId: CLIENT_ADMIN_A,
      email: 'admin@alpha.example',
    });
    expect(context.org.id).toBe(ORG_A);
    expect(context.role).toBe('CLIENT_ADMIN');
    expect(context.actingAsStaff).toBe(false);
    expect(context.available.map((org) => org.id)).toEqual([ORG_A]);
  });

  it('is refused when it asks to act for org B', async () => {
    await expect(
      loadActiveContext(harness.db, {
        userId: CLIENT_ADMIN_A,
        email: 'admin@alpha.example',
        requestedOrgId: ORG_B,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('is refused when it asks to act for the Clymaco org', async () => {
    await expect(
      loadActiveContext(harness.db, {
        userId: CLIENT_ADMIN_A,
        email: 'admin@alpha.example',
        requestedOrgId: CLYMACO,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('is refused when it asks to act for an org that does not exist', async () => {
    await expect(
      loadActiveContext(harness.db, {
        userId: CLIENT_ADMIN_A,
        email: 'admin@alpha.example',
        requestedOrgId: 'org-does-not-exist',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('holds no membership role in org B', async () => {
    expect(await membershipRole(harness.db, CLIENT_ADMIN_A, ORG_B)).toBeNull();
    expect(await membershipRole(harness.db, CLIENT_ADMIN_A, ORG_A)).toBe('CLIENT_ADMIN');
  });
});

describe('a user with no membership', () => {
  it('cannot resolve any context', async () => {
    await expect(
      loadActiveContext(harness.db, { userId: 'user-nobody', email: 'nobody@example.com' }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('a Clymaco consultant', () => {
  it('starts in the Clymaco org', async () => {
    const context = await loadActiveContext(harness.db, {
      userId: CONSULTANT,
      email: 'consultant@clymaco.example',
    });
    expect(context.org.id).toBe(CLYMACO);
    expect(context.actingAsStaff).toBe(false);
    expect(context.available.map((org) => org.id).sort()).toEqual([CLYMACO, ORG_A, ORG_B].sort());
  });

  it('may act for a client org, and is recorded as acting as staff', async () => {
    const context = await loadActiveContext(harness.db, {
      userId: CONSULTANT,
      email: 'consultant@clymaco.example',
      requestedOrgId: ORG_B,
    });
    expect(context.org.id).toBe(ORG_B);
    expect(context.actingAsStaff).toBe(true);
    expect(context.role).toBe('CONSULTANT');
  });
});

describe('the scoped database handle', () => {
  it('reads only the rows of the org it is scoped to', async () => {
    const scoped = tenantDb({ orgId: ORG_A, userId: CLIENT_ADMIN_A }, harness.db);
    const rows = await scoped.select(tenantWidget);
    expect(rows.map((row) => row.id).sort()).toEqual(['w-a1', 'w-a2']);
    expect(rows.every((row) => row.orgId === ORG_A)).toBe(true);
  });

  it('cannot read another org row even when asked for it by primary key', async () => {
    const scoped = tenantDb({ orgId: ORG_A, userId: CLIENT_ADMIN_A }, harness.db);
    expect(await scoped.selectOne(tenantWidget, eq(tenantWidget.id, 'w-b1'))).toBeNull();
    expect(await scoped.selectOne(tenantWidget, eq(tenantWidget.id, 'w-a1'))).not.toBeNull();
  });

  it('cannot update another org row', async () => {
    const scoped = tenantDb({ orgId: ORG_A, userId: CLIENT_ADMIN_A }, harness.db);
    const updated = await scoped.update(
      tenantWidget,
      { label: 'overwritten' },
      eq(tenantWidget.id, 'w-b1'),
    );
    expect(updated).toEqual([]);

    const asB = tenantDb({ orgId: ORG_B, userId: CONSULTANT }, harness.db);
    const bravo = await asB.selectOne(tenantWidget, eq(tenantWidget.id, 'w-b1'));
    expect(bravo?.label).toBe('bravo one');
  });

  it('cannot delete another org row', async () => {
    const scoped = tenantDb({ orgId: ORG_A, userId: CLIENT_ADMIN_A }, harness.db);
    expect(await scoped.delete(tenantWidget, eq(tenantWidget.id, 'w-b1'))).toEqual([]);

    const asB = tenantDb({ orgId: ORG_B, userId: CONSULTANT }, harness.db);
    expect(await asB.select(tenantWidget)).toHaveLength(1);
  });

  it('stamps the scope org on every insert, so a row cannot be planted elsewhere', async () => {
    const scoped = tenantDb({ orgId: ORG_A, userId: CLIENT_ADMIN_A }, harness.db);
    const inserted = await scoped.insert(tenantWidget, { id: 'w-a3', label: 'alpha three' });
    expect(inserted[0]?.orgId).toBe(ORG_A);

    const asB = tenantDb({ orgId: ORG_B, userId: CONSULTANT }, harness.db);
    expect((await asB.select(tenantWidget)).map((row) => row.id)).toEqual(['w-b1']);
  });
});
