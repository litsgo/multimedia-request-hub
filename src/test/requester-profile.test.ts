import type { User } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { formatEmployeeId, isValidEmployeeId, requiresGoogleRequesterProfile } from '@/lib/requester-profile';

describe('formatEmployeeId', () => {
  it('inserts the dash after the first four digits', () => {
    expect(formatEmployeeId('2025322')).toBe('2025-322');
    expect(formatEmployeeId('20253')).toBe('2025-3');
  });

  it('leaves the first four digits without a dash', () => {
    expect(formatEmployeeId('2025')).toBe('2025');
    expect(formatEmployeeId('20')).toBe('20');
  });

  it('keeps an already formatted ID and strips non-digits', () => {
    expect(formatEmployeeId('2025-322')).toBe('2025-322');
    expect(formatEmployeeId(' 2025 / 322a ')).toBe('2025-322');
  });

  it('limits the ID to seven digits', () => {
    expect(formatEmployeeId('202532299')).toBe('2025-322');
  });

  it('produces IDs that pass validation', () => {
    expect(isValidEmployeeId(formatEmployeeId('2025322'))).toBe(true);
  });
});

const makeUser = (
  provider: string,
  user_metadata: User['user_metadata'],
): Pick<User, 'app_metadata' | 'user_metadata' | 'identities'> => ({
  app_metadata: { provider },
  user_metadata,
  identities: [],
});

describe('requiresGoogleRequesterProfile', () => {
  it('requires missing requester details including employee ID for Google users', () => {
    const user = makeUser('google', { full_name: 'Ada Lovelace' });

    expect(requiresGoogleRequesterProfile(user)).toBe(true);
  });

  it('allows Google users with all requester details', () => {
    const user = makeUser('google', {
      employee_id: '2025-322',
      full_name: 'Ada Lovelace',
      branch: 'HO',
      position: 'Designer',
    });

    expect(requiresGoogleRequesterProfile(user)).toBe(false);
  });

  it('asks existing Google users to add a missing employee ID', () => {
    const user = makeUser('google', {
      full_name: 'Ada Lovelace',
      branch: 'HO',
      position: 'Designer',
    });

    expect(requiresGoogleRequesterProfile(user)).toBe(true);
  });

  it('does not require profile completion for other providers', () => {
    const user = makeUser('email', {});

    expect(requiresGoogleRequesterProfile(user)).toBe(false);
  });
});

describe('isValidEmployeeId', () => {
  it('accepts employee IDs in YYYY-BBB format only', () => {
    expect(isValidEmployeeId('2025-322')).toBe(true);
    expect(isValidEmployeeId('2025-32')).toBe(false);
    expect(isValidEmployeeId('25-322')).toBe(false);
  });
});
