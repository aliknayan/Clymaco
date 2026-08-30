import type { ActiveContext } from '@/features/auth/context';
import { LeftNav } from './left-nav';
import { TopBar } from './top-bar';

export function AppShell({
  env,
  context,
  children,
}: {
  env: string;
  context: ActiveContext;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar env={env} context={context} />
      <div className="flex flex-1">
        <LeftNav role={context.role} />
        <main className="min-w-0 flex-1 px-6 py-6">{children}</main>
      </div>
      <footer className="border-rule text-ink-faint border-t px-6 py-3">
        <p className="mono text-[11px]">
          CLYMACO SUSTAINABILITY SERVICES LLP / EPR PORTAL / ADVISORY, NOT LEGAL ADVICE
        </p>
      </footer>
    </div>
  );
}
