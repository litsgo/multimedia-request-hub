import type { User } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { isValidEmployeeId, requiresGoogleRequesterProfile } from '@/lib/requester-profile';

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
