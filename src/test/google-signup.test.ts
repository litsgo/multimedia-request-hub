import { describe, expect, it } from 'vitest';
import { isExistingGoogleAccount } from '@/lib/google-signup';

describe('isExistingGoogleAccount', () => {
  it('detects an account created before the Google signup flow', () => {
    const signupStartedAt = Date.parse('2026-12-09T08:00:00.000Z');

    expect(isExistingGoogleAccount('2025-01-01T00:00:00.000Z', signupStartedAt)).toBe(true);
  });

  it('treats a new account created during Google signup as new', () => {
    const signupStartedAt = Date.parse('2026-12-09T08:00:00.000Z');

    expect(isExistingGoogleAccount('2026-12-09T08:00:01.000Z', signupStartedAt)).toBe(false);
  });

  it('does not classify an invalid timestamp as an existing account', () => {
    expect(isExistingGoogleAccount('invalid', Date.now())).toBe(false);
  });
});
