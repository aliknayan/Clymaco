import { LeftNav } from './left-nav';
import { TopBar } from './top-bar';

export function AppShell({ env, children }: { env: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar env={env} />
      <div className="flex flex-1">
        <LeftNav />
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
