import { describe, expect, it } from 'vitest';
import { canWrite, hasRole, isPlatformAdmin, isStaffRole, ROLES } from './roles';

describe('roles', () => {
  it('treats only Clymaco roles as staff', () => {
    expect(ROLES.filter(isStaffRole)).toEqual(['PLATFORM_ADMIN', 'CONSULTANT']);
  });

  it('recognises exactly one platform admin role', () => {
    expect(ROLES.filter(isPlatformAdmin)).toEqual(['PLATFORM_ADMIN']);
  });

  it('never lets a buyer write', () => {
    expect(canWrite('BUYER_READONLY')).toBe(false);
    expect(ROLES.filter(canWrite)).not.toContain('BUYER_READONLY');
  });

  it('checks membership of an allow list', () => {
    expect(hasRole('CONSULTANT', ['PLATFORM_ADMIN', 'CONSULTANT'])).toBe(true);
    expect(hasRole('CLIENT_USER', ['PLATFORM_ADMIN', 'CONSULTANT'])).toBe(false);
  });
});
