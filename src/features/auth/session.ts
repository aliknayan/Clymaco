/**
 * @cross-org Builds the scope itself, so it necessarily reads membership
 * before any scope exists.
 */
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { tenantDb, type TenantDb } from '@/lib/db/tenant';
import { loadActiveContext, type ActiveContext } from './context';
import { ForbiddenError } from './errors';
import { hasRole, type Role } from './roles';

export const ACTIVE_ORG_COOKIE = 'clymaco.active_org';

/**
 * The one place the request learns who it is acting as. Everything downstream
 * takes an ActiveContext, never a raw user id, so no call site has to remember
 * to check membership again.
 *
 * Returns null when there is no signed in user. Throws only for genuine
 * failures, never to signal "not signed in".
 */
export async function getSession(): Promise<ActiveContext | null> {
  const { auth } = await import('@/lib/auth');
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.email) return null;

  const jar = await cookies();
  const requestedOrgId = jar.get(ACTIVE_ORG_COOKIE)?.value ?? null;

  try {
    return await loadActiveContext(db, { userId: user.id, email: user.email, requestedOrgId });
  } catch (error: unknown) {
    // A cookie pointing at an org the user has since lost access to must not
    // lock them out. Fall back to their own org, and let the switcher reset it.
    if (error instanceof ForbiddenError && requestedOrgId) {
      return loadActiveContext(db, { userId: user.id, email: user.email, requestedOrgId: null });
    }
    throw error;
  }
}

/** For pages and actions that require any signed in user. */
export async function requireSession(): Promise<ActiveContext> {
  const context = await getSession();
  if (!context) redirect('/signin');
  return context;
}

/**
 * For Server Actions and route handlers. Throws, so the caller decides what to
 * return to the client.
 */
export async function requireRole(allowed: readonly Role[]): Promise<ActiveContext> {
  const context = await requireSession();
  if (!hasRole(context.role, allowed)) throw new ForbiddenError();
  return context;
}

/**
 * For pages. Sends the user to a plain refusal rather than a server error, and
 * says nothing about whether the thing they asked for exists.
 */
export async function requireRolePage(allowed: readonly Role[]): Promise<ActiveContext> {
  const context = await requireSession();
  if (!hasRole(context.role, allowed)) redirect('/forbidden');
  return context;
}

/** The scoped database handle for the current request. */
export async function requireTenantDb(): Promise<{ context: ActiveContext; scoped: TenantDb }> {
  const context = await requireSession();
  return {
    context,
    scoped: tenantDb({ orgId: context.org.id, userId: context.userId }),
  };
}
