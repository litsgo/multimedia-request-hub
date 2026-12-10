import { describe, expect, it } from 'vitest';
import {
  ADMIN_EMAIL,
  getDashboardRole,
  isRequesterRole,
  REQUESTS_VIEWER_EMAIL,
  REQUESTS_VIEWER_REQUESTER_EMAIL,
} from '@/lib/dashboard-access';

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

  it('grants the viewer-requester email view and request access case-insensitively', () => {
    expect(getDashboardRole(REQUESTS_VIEWER_REQUESTER_EMAIL.toUpperCase())).toBe('viewer-requester');
  });

  it('does not elevate the viewer-requester account if its metadata claims admin', () => {
    expect(getDashboardRole(REQUESTS_VIEWER_REQUESTER_EMAIL, 'admin')).toBe('viewer-requester');
  });

  it('keeps the viewer-requester in the requester area', () => {
    expect(isRequesterRole('viewer-requester')).toBe(true);
    expect(isRequesterRole('requester')).toBe(true);
    expect(isRequesterRole('viewer')).toBe(false);
    expect(isRequesterRole('admin')).toBe(false);
  });

  it('sends other accounts to the requester area', () => {
    expect(getDashboardRole('requester@example.com')).toBe('requester');
  });
});
