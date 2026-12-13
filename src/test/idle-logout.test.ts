import { describe, expect, it } from 'vitest';
import { IDLE_LOGOUT_MS, IDLE_WARNING_MS, getIdleState } from '@/lib/idle-logout';

describe('getIdleState', () => {
  const start = Date.parse('2026-12-13T08:00:00Z');

  it('stays active for most of the 5 hours', () => {
    expect(IDLE_LOGOUT_MS).toBe(5 * 60 * 60 * 1000);
    expect(getIdleState(start, start)).toBe('active');
    expect(getIdleState(start, start + IDLE_LOGOUT_MS - IDLE_WARNING_MS - 1)).toBe('active');
  });

  it('warns in the last 5 minutes', () => {
    expect(getIdleState(start, start + IDLE_LOGOUT_MS - IDLE_WARNING_MS)).toBe('warning');
    expect(getIdleState(start, start + IDLE_LOGOUT_MS - 1)).toBe('warning');
  });

  it('signs out after 5 hours, including after the computer was asleep', () => {
    expect(getIdleState(start, start + IDLE_LOGOUT_MS)).toBe('expired');
    expect(getIdleState(start, start + 2 * IDLE_LOGOUT_MS)).toBe('expired');
  });
});
