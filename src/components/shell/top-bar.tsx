import Link from 'next/link';

/**
 * Top bar. The org switcher and the signed-in user land here in phase 2,
 * where identity exists. Until then the right-hand slot carries the build
 * environment so it is never ambiguous which database you are looking at.
 */
export function TopBar({ env }: { env: string }) {
  return (
    <header className="border-rule bg-house-deep text-ink-inverse border-b">
      <div className="flex h-12 items-center justify-between gap-6 px-4">
        <div className="flex items-baseline gap-3">
          <Link href="/" className="font-sans text-[14px] font-semibold tracking-[0.02em]">
            Clymaco
          </Link>
          <span className="mono text-[11px] opacity-70">EPR PORTAL</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="mono text-[11px] opacity-70">ENV {env.toUpperCase()}</span>
          <span className="mono text-[11px] opacity-70">SIGN IN, PHASE 2</span>
        </div>
      </div>
    </header>
  );
}
