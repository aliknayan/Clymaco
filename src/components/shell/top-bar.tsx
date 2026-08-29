import Link from 'next/link';
import { signOutAction } from '@/features/auth/actions';
import type { ActiveContext } from '@/features/auth/context';
import { isStaffRole } from '@/features/auth/roles';
import { OrgSwitcher } from './org-switcher';

export function TopBar({ env, context }: { env: string; context: ActiveContext }) {
  return (
    <header className="border-rule bg-house-deep text-ink-inverse border-b">
      <div className="flex h-12 items-center justify-between gap-6 px-4">
        <div className="flex items-baseline gap-3">
          <Link href="/" className="font-sans text-[14px] font-semibold tracking-[0.02em]">
            Clymaco
          </Link>
          <span className="mono text-[11px] opacity-70">EPR PORTAL</span>
          <span className="mono text-[11px] opacity-70">ENV {env.toUpperCase()}</span>
        </div>

        <div className="flex items-center gap-5">
          {isStaffRole(context.role) ? (
            <OrgSwitcher active={context.org} available={context.available} />
          ) : (
            <span className="mono text-[11px] opacity-70">{context.org.name.toUpperCase()}</span>
          )}
          <span className="mono text-[11px] opacity-70">{context.role}</span>
          <form action={signOutAction}>
            <button type="submit" className="mono text-[11px] underline opacity-70">
              SIGN OUT
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
