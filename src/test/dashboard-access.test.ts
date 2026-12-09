import { describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, getDashboardRole, REQUESTS_VIEWER_EMAIL } from '@/lib/dashboard-access';

describe('getDashboardRole', () => {
  it('grants the configured viewer email viewer access case-insensitively', () => {
    expect(getDashboardRole(REQUESTS_VIEWER_EMAIL.toUpperCase())).toBe('viewer');
  });

  it('keeps the configured admin email as an admin', () => {
    expect(getDashboardRole(ADMIN_EMAIL)).toBe('admin');
  });

  it('does not elevate the viewer account if its metadata claims admin', () => {
    expect(getDashboardRole(REQUESTS_VIEWER_EMAIL, 'admin')).toBe('viewer');
  });

  it('sends other accounts to the requester area', () => {
    expect(getDashboardRole('requester@example.com')).toBe('requester');
  });
});
