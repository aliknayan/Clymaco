/**
 * @cross-org Membership resolution reads org and membership, which are the
 * tables that decide scope and therefore cannot themselves be scoped.
 */
import { and, eq } from 'drizzle-orm';
import type { Db } from '@/lib/db';
import { ForbiddenError } from './errors';
import { isStaffRole, type Role } from './roles';
import { memberships, orgs } from './schema';

export type OrgSummary = { id: string; name: string; type: 'clymaco' | 'client' };

/**
 * Everything a request needs to answer "who is this, which org are they acting
 * for, and with what role". Built once per request and passed down. Nothing
 * below this layer reads cookies or the session table again.
 */
export type ActiveContext = {
  userId: string;
  email: string;
  /** The org whose data this request may touch. */
  org: OrgSummary;
  /** The role the actor holds. For staff this is their Clymaco role. */
  role: Role;
  /** True when the actor is Clymaco staff acting for a client org. */
  actingAsStaff: boolean;
  /** Orgs the actor may switch to. */
  available: OrgSummary[];
};

function toSummary(row: { id: string; name: string; type: 'clymaco' | 'client' }): OrgSummary {
  return { id: row.id, name: row.name, type: row.type };
}

/**
 * Resolves the org a request acts for.
 *
 * Client users may only ever act for an org they are a member of. Clymaco staff
 * may act for any client org, which is the whole point of the consultancy, but
 * they must ask for it explicitly and the choice is recorded in the context so
 * every audit row carries the client org rather than Clymaco's.
 *
 * Throws ForbiddenError rather than falling back to a default org, because a
 * silent fallback is how one client's data ends up on another client's screen.
 */
export async function loadActiveContext(
  db: Db,
  params: { userId: string; email: string; requestedOrgId?: string | null },
): Promise<ActiveContext> {
  const rows = await db
    .select({
      orgId: memberships.orgId,
      role: memberships.role,
      name: orgs.name,
      type: orgs.type,
    })
    .from(memberships)
    .innerJoin(orgs, eq(orgs.id, memberships.orgId))
    .where(eq(memberships.userId, params.userId));

  const first = rows[0];
  if (!first) throw new ForbiddenError('No org membership');

  const homeRole = first.role;
  const staff = isStaffRole(homeRole);

  const own: OrgSummary[] = rows.map((row) =>
    toSummary({ id: row.orgId, name: row.name, type: row.type }),
  );

  if (!staff) {
    const requested = params.requestedOrgId;
    const target = requested ? own.find((org) => org.id === requested) : own[0];
    if (!target) throw new ForbiddenError();
    const membership = rows.find((row) => row.orgId === target.id);
    if (!membership) throw new ForbiddenError();
    return {
      userId: params.userId,
      email: params.email,
      org: target,
      role: membership.role,
      actingAsStaff: false,
      available: own,
    };
  }

  // Staff: every client org is available, plus their own Clymaco org.
  const clientOrgs = await db
    .select({ id: orgs.id, name: orgs.name, type: orgs.type })
    .from(orgs)
    .where(eq(orgs.type, 'client'));

  const available = [...own, ...clientOrgs.map(toSummary)].filter(
    (org, index, all) => all.findIndex((candidate) => candidate.id === org.id) === index,
  );

  const requested = params.requestedOrgId;
  const target = requested ? available.find((org) => org.id === requested) : own[0];
  if (!target) throw new ForbiddenError();

  return {
    userId: params.userId,
    email: params.email,
    org: target,
    role: homeRole,
    actingAsStaff: target.type === 'client',
    available,
  };
}

/** Membership lookup used by tests and by anything outside the request path. */
export async function membershipRole(db: Db, userId: string, orgId: string): Promise<Role | null> {
  const rows = await db
    .select({ role: memberships.role })
    .from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.orgId, orgId)))
    .limit(1);
  return rows[0]?.role ?? null;
}
