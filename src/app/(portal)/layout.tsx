import { AppShell } from '@/components/shell/app-shell';
import { requireSession } from '@/features/auth/session';

/**
 * Every screen under this layout requires a signed in user with a resolved
 * active org. The guard lives here rather than in middleware so it runs with
 * the database session, which is what actually determines access.
 */
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const context = await requireSession();
  return (
    <AppShell env={process.env.APP_ENV ?? 'development'} context={context}>
      {children}
    </AppShell>
  );
}
