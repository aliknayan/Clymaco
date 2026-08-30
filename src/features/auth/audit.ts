/**
 * @cross-org The audit log is written for whichever org the actor is acting
 * for, which is carried on the entry rather than by a query scope.
 */
import { db as defaultDb, type Db } from '@/lib/db';
import { auditLog } from './schema';

export type AuditActor = { userId: string; orgId: string };

export type AuditEntry = {
  actor: AuditActor;
  /** Verb in the past tense, dot namespaced. For example `product.updated`. */
  action: string;
  objectType: string;
  objectId: string;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
};

/**
 * Writes one audit row. Called from every mutation, per CLAUDE.md rule 6.
 *
 * It takes the database handle so it can join the caller's transaction: an
 * audit row that survives a rolled back mutation is a lie about what happened.
 */
export async function audit(entry: AuditEntry, database: Db = defaultDb): Promise<void> {
  await database.insert(auditLog).values({
    actorUserId: entry.actor.userId,
    actorOrgId: entry.actor.orgId,
    action: entry.action,
    objectType: entry.objectType,
    objectId: entry.objectId,
    before: entry.before ?? null,
    after: entry.after ?? null,
    ip: entry.ip ?? null,
  });
}
