'use server';

/**
 * @cross-org Switching org is the one action that must look outside the
 * current scope, and it re-checks membership in the database before it does.
 */
import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db';
import { audit } from './audit';
import { loadActiveContext } from './context';
import { ForbiddenError } from './errors';
import { ACTIVE_ORG_COOKIE, getSession } from './session';

const switchOrgInput = z.object({ orgId: z.string().min(1).max(64) });

export type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * Switches the org the current user is acting for.
 *
 * The membership check is done by loadActiveContext against the database, not
 * against the submitted value, so a forged org id fails the same way whether
 * the org exists or not.
 */
export async function switchOrgAction(input: { orgId: string }): Promise<ActionResult> {
  const parsed = switchOrgInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Invalid request' };

  const current = await getSession();
  if (!current) return { ok: false, error: 'Not signed in' };

  try {
    const next = await loadActiveContext(db, {
      userId: current.userId,
      email: current.email,
      requestedOrgId: parsed.data.orgId,
    });

    const jar = await cookies();
    jar.set(ACTIVE_ORG_COOKIE, next.org.id, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });

    const requestHeaders = await headers();
    await audit({
      actor: { userId: current.userId, orgId: next.org.id },
      action: 'session.org_switched',
      objectType: 'org',
      objectId: next.org.id,
      before: { orgId: current.org.id },
      after: { orgId: next.org.id },
      ip: requestHeaders.get('x-forwarded-for'),
    });

    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (error: unknown) {
    if (error instanceof ForbiddenError) return { ok: false, error: 'Not permitted' };
    throw error;
  }
}

export async function signOutAction(): Promise<void> {
  const { signOut } = await import('@/lib/auth');
  await signOut({ redirectTo: '/signin' });
}

const signInInput = z.object({ email: z.string().email().max(320) });

export async function sendSignInLinkAction(formData: FormData): Promise<void> {
  const parsed = signInInput.safeParse({ email: formData.get('email') });
  if (!parsed.success) return;
  const { signIn } = await import('@/lib/auth');
  await signIn('resend', { email: parsed.data.email, redirectTo: '/' });
}

export async function signInWithGoogleAction(): Promise<void> {
  const { signIn } = await import('@/lib/auth');
  await signIn('google', { redirectTo: '/' });
}
