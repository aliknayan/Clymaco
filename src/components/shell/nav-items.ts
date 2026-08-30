import type { Route } from 'next';
import type { Role } from '@/features/auth/roles';

/** A screen that exists today. */
export type LiveNavItem = { key: string; label: string; status: 'live'; href: Route };

/** A screen a later phase delivers. Rendered as a disabled row, never a link. */
export type PendingNavItem = { key: string; label: string; status: 'pending'; hint: string };

export type NavItem = LiveNavItem | PendingNavItem;

export type NavGroup = {
  heading: string;
  items: NavItem[];
  /** Omitted means every role sees the group. */
  roles?: readonly Role[];
};

/**
 * Left navigation. Pending items carry the phase that will deliver them, so
 * the shell shows the shape of the product without pretending screens exist.
 */
export function visibleGroups(role: Role): NavGroup[] {
  return navGroups.filter((group) => !group.roles || group.roles.includes(role));
}

export const navGroups: NavGroup[] = [
  {
    heading: 'Overview',
    items: [
      { key: 'dashboard', label: 'Dashboard', status: 'live', href: '/' },
      { key: 'calendar', label: 'Calendar', status: 'pending', hint: 'phase 10' },
    ],
  },
  {
    heading: 'Determination',
    items: [
      { key: 'check', label: 'Public check', status: 'live', href: '/check' },
      { key: 'diagnostics', label: 'Diagnostics', status: 'pending', hint: 'phase 5' },
      { key: 'register', label: 'Liability register', status: 'pending', hint: 'phase 5' },
      { key: 'documents', label: 'Documents', status: 'pending', hint: 'phase 5' },
    ],
  },
  {
    heading: 'Client data',
    items: [
      { key: 'products', label: 'Products', status: 'pending', hint: 'phase 6' },
      { key: 'packaging', label: 'Packaging', status: 'pending', hint: 'phase 6' },
      { key: 'shipments', label: 'Shipments', status: 'pending', hint: 'phase 8' },
      { key: 'data-packs', label: 'Data packs', status: 'pending', hint: 'phase 9' },
    ],
  },
  {
    heading: 'Administration',
    roles: ['PLATFORM_ADMIN', 'CONSULTANT'],
    items: [
      { key: 'rules', label: 'Rules', status: 'live', href: '/admin/rules' },
      { key: 'materials', label: 'Materials', status: 'pending', hint: 'phase 7' },
      { key: 'audit', label: 'Audit log', status: 'live', href: '/admin/audit' },
    ],
  },
];
