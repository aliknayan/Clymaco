import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeTestDb, type TestDb } from '@/test/db';
import { audit } from './audit';
import { auditLog, memberships, orgs, users } from './schema';

let harness: TestDb;

beforeAll(async () => {
  harness = await makeTestDb();
  await harness.db.insert(orgs).values({ id: 'org-a', name: 'Alpha Exports', type: 'client' });
  await harness.db.insert(users).values({ id: 'user-a', email: 'admin@alpha.example' });
  await harness.db
    .insert(memberships)
    .values({ userId: 'user-a', orgId: 'org-a', role: 'CLIENT_ADMIN' });
});

afterAll(async () => {
  await harness.close();
});

describe('audit', () => {
  it('records the actor, the org, the action and both states', async () => {
    await audit(
      {
        actor: { userId: 'user-a', orgId: 'org-a' },
        action: 'product.updated',
        objectType: 'product',
        objectId: 'prod-1',
        before: { name: 'Cotton shirt' },
        after: { name: 'Cotton shirt, mens' },
        ip: '203.0.113.7',
      },
      harness.db,
    );

    const rows = await harness.db.select().from(auditLog);
    expect(rows).toHaveLength(1);
    const row = rows[0];
    expect(row?.actorUserId).toBe('user-a');
    expect(row?.actorOrgId).toBe('org-a');
    expect(row?.action).toBe('product.updated');
    expect(row?.objectType).toBe('product');
    expect(row?.objectId).toBe('prod-1');
    expect(row?.before).toEqual({ name: 'Cotton shirt' });
    expect(row?.after).toEqual({ name: 'Cotton shirt, mens' });
    expect(row?.ip).toBe('203.0.113.7');
    expect(row?.at).toBeInstanceOf(Date);
  });

  it('accepts an absent before state, for a creation', async () => {
    await audit(
      {
        actor: { userId: 'user-a', orgId: 'org-a' },
        action: 'product.created',
        objectType: 'product',
        objectId: 'prod-2',
        after: { name: 'Linen scarf' },
      },
      harness.db,
    );

    const rows = await harness.db.select().from(auditLog);
    const created = rows.find((row) => row.objectId === 'prod-2');
    expect(created?.before).toBeNull();
    expect(created?.ip).toBeNull();
  });
});
