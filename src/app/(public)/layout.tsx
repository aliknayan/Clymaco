import Link from 'next/link';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-rule bg-house-deep text-ink-inverse border-b">
        <div className="mx-auto flex h-12 max-w-[640px] items-center gap-3 px-4">
          <Link href="/check" className="font-sans text-[14px] font-semibold tracking-[0.02em]">
            Clymaco
          </Link>
          <span className="mono text-[11px] opacity-70">SUSTAINABILITY SERVICES LLP</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-6 sm:py-10">{children}</main>
      <footer className="border-rule text-ink-faint border-t">
        <div className="mx-auto max-w-[640px] px-4 py-4">
          <p className="mono text-[11px]">
            CLYMACO SUSTAINABILITY SERVICES LLP / A FIRST CHECK, NOT LEGAL ADVICE
          </p>
        </div>
      </footer>
    </div>
  );
}
