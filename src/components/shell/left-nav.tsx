import Link from 'next/link';
import type { Role } from '@/features/auth/roles';
import { visibleGroups } from './nav-items';

export function LeftNav({ role }: { role: Role }) {
  const groups = visibleGroups(role);
  return (
    <nav aria-label="Sections" className="border-rule bg-paper w-56 shrink-0 border-r">
      <div className="sticky top-0 px-3 py-4">
        {groups.map((group) => (
          <div key={group.heading} className="mb-5">
            <p className="label px-2 pb-1.5">{group.heading}</p>
            <ul>
              {group.items.map((item) =>
                item.status === 'live' ? (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      className="hover:bg-paper-sunken block px-2 py-1 font-sans text-[13px]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ) : (
                  <li
                    key={item.key}
                    className="text-ink-faint flex items-baseline justify-between px-2 py-1 font-sans text-[13px]"
                    title={`Not built yet, ${item.hint}`}
                  >
                    <span>{item.label}</span>
                    <span className="mono text-[10px]">{item.hint}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
