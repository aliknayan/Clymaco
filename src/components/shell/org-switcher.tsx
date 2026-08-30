'use client';

import { useTransition } from 'react';
import { switchOrgAction } from '@/features/auth/actions';
import type { OrgSummary } from '@/features/auth/context';

/**
 * Clymaco staff only. Client users never see this: their org is fixed by their
 * membership, and the server refuses a switch regardless of what is submitted.
 */
export function OrgSwitcher({
  active,
  available,
}: {
  active: OrgSummary;
  available: OrgSummary[];
}) {
  const [pending, startTransition] = useTransition();

  return (
    <label className="flex items-center gap-2">
      <span className="mono text-[11px] opacity-70">ACTING FOR</span>
      <select
        aria-label="Active organisation"
        value={active.id}
        disabled={pending}
        onChange={(event) => {
          const orgId = event.target.value;
          startTransition(async () => {
            await switchOrgAction({ orgId });
          });
        }}
        className="border-rule-inverse bg-transparent px-2 py-0.5 font-mono text-[12px] text-inherit outline-none"
      >
        {available.map((org) => (
          <option key={org.id} value={org.id} className="text-ink bg-paper">
            {org.name}
          </option>
        ))}
      </select>
    </label>
  );
}
