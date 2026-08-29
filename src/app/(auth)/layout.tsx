export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-rule bg-house-deep text-ink-inverse border-b">
        <div className="flex h-12 items-center gap-3 px-4">
          <span className="font-sans text-[14px] font-semibold tracking-[0.02em]">Clymaco</span>
          <span className="mono text-[11px] opacity-70">EPR PORTAL</span>
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-6 py-16">
        <div className="w-full max-w-[420px]">{children}</div>
      </main>
      <footer className="border-rule text-ink-faint border-t px-6 py-3">
        <p className="mono text-[11px]">
          CLYMACO SUSTAINABILITY SERVICES LLP / ACCESS IS BY INVITATION
        </p>
      </footer>
    </div>
  );
}
