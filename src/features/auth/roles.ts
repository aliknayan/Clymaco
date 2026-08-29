export const ROLES = [
  'PLATFORM_ADMIN',
  'CONSULTANT',
  'CLIENT_ADMIN',
  'CLIENT_USER',
  'BUYER_READONLY',
] as const;

export type Role = (typeof ROLES)[number];

/**
 * Roles held inside the Clymaco org. These are the only roles that may act for
 * a client org they are not themselves a member of.
 */
const STAFF_ROLES = new Set<Role>(['PLATFORM_ADMIN', 'CONSULTANT']);

export function isStaffRole(role: Role): boolean {
  return STAFF_ROLES.has(role);
}

export function isPlatformAdmin(role: Role): boolean {
  return role === 'PLATFORM_ADMIN';
}

/** Roles that may write client data. BUYER_READONLY never writes. */
const WRITER_ROLES = new Set<Role>(['PLATFORM_ADMIN', 'CONSULTANT', 'CLIENT_ADMIN', 'CLIENT_USER']);

export function canWrite(role: Role): boolean {
  return WRITER_ROLES.has(role);
}

export function hasRole(role: Role, allowed: readonly Role[]): boolean {
  return allowed.includes(role);
}
