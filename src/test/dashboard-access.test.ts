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


  it('grants the viewer-requester email view and request access case-insensitively', () => {
    expect(getDashboardRole(REQUESTS_VIEWER_REQUESTER_EMAIL.toUpperCase())).toBe('viewer-requester');
  });


  it('keeps the viewer-requester in the requester area', () => {
    expect(isRequesterRole('viewer-requester')).toBe(true);
    expect(isRequesterRole('requester')).toBe(true);
    expect(isRequesterRole('viewer')).toBe(false);
    expect(isRequesterRole('admin')).toBe(false);
  });

  it('only grants admin to the configured admin email', () => {
    expect(getDashboardRole('requester@example.com')).not.toBe('admin');
    expect(getDashboardRole(` ${ADMIN_EMAIL.toUpperCase()} `)).toBe('admin');
  });

  it('sends other accounts to the requester area', () => {
    expect(getDashboardRole('requester@example.com')).toBe('requester');
  });
});
