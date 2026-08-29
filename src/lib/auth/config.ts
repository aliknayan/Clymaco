import { DrizzleAdapter } from '@auth/drizzle-adapter';
import NextAuth, { type NextAuthConfig } from 'next-auth';
import type { Provider } from 'next-auth/providers';
import Google from 'next-auth/providers/google';
import Resend from 'next-auth/providers/resend';
import { accounts, sessions, users, verificationTokens } from '@/features/auth/schema';
import { getDb } from '@/lib/db';

const DEFAULT_FROM = 'Clymaco Portal <portal@clymaco.com>';

/**
 * Development fallback for the magic link. With no Resend key configured the
 * link is printed to the server console instead of being sent, so the real
 * database session flow can be exercised locally without an email vendor.
 * It refuses to run outside development.
 */
function logVerificationRequest({ identifier, url }: { identifier: string; url: string }) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('RESEND_API_KEY is required to send sign in links in production');
  }
  console.info(`\n[auth] sign in link for ${identifier}\n${url}\n`);
}

function providers(): Provider[] {
  const list: Provider[] = [];
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? DEFAULT_FROM;

  list.push(
    apiKey
      ? Resend({ apiKey, from })
      : Resend({ apiKey: 'unset', from, sendVerificationRequest: logVerificationRequest }),
  );

  if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
    list.push(
      Google({
        clientId: process.env.AUTH_GOOGLE_ID,
        clientSecret: process.env.AUTH_GOOGLE_SECRET,
        allowDangerousEmailAccountLinking: false,
      }),
    );
  }

  return list;
}

/**
 * Built per request so the database client, and therefore DATABASE_URL, is
 * never needed at build time.
 */
export function authConfig(): NextAuthConfig {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error(
      'AUTH_SECRET is not set. Generate one with: openssl rand -base64 32, see .env.example',
    );
  }

  return {
    secret,
    adapter: DrizzleAdapter(getDb(), {
      usersTable: users,
      accountsTable: accounts,
      sessionsTable: sessions,
      verificationTokensTable: verificationTokens,
    }),
    // Database sessions, not JWT: a revoked membership must take effect on the
    // next request, and a stale token would keep granting access.
    session: { strategy: 'database', maxAge: 60 * 60 * 24 * 14 },
    providers: providers(),
    pages: { signIn: '/signin', verifyRequest: '/signin/sent', error: '/signin' },
    trustHost: true,
    callbacks: {
      session({ session, user }) {
        // Rebuilt rather than spread: the adapter session carries the raw
        // session token, and that has no business being sent to the client.
        return {
          expires: session.expires,
          user: { ...session.user, id: user.id },
        };
      },
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
