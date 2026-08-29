/**
 * @cross-org The audit log is filtered by the org the actor was acting for,
 * which is a column on the log rather than a tenant scope, so it is read with
 * the raw client and an explicit predicate.
 */
import { desc, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { auditLog, users } from './schema';

export type AuditEntryRow = {
  id: string;
  action: string;
  objectType: string;
  objectId: string;
  actorEmail: string | null;
  at: Date;
};

export async function recentAuditEntries(orgId: string, limit = 100): Promise<AuditEntryRow[]> {
  return db
    .select({
      id: auditLog.id,
      action: auditLog.action,
      objectType: auditLog.objectType,
      objectId: auditLog.objectId,
      actorEmail: users.email,
      at: auditLog.at,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorUserId))
    .where(eq(auditLog.actorOrgId, orgId))
    .orderBy(desc(auditLog.at))
    .limit(limit);
}
