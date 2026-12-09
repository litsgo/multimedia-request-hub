import type { User } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { requiresGoogleRequesterProfile } from '@/lib/requester-profile';

const makeUser = (
  provider: string,
  user_metadata: User['user_metadata'],
): Pick<User, 'app_metadata' | 'user_metadata' | 'identities'> => ({
  app_metadata: { provider },
  user_metadata,
  identities: [],
});

describe('requiresGoogleRequesterProfile', () => {
  it('requires missing requester details for Google users', () => {
    const user = makeUser('google', { full_name: 'Ada Lovelace' });

    expect(requiresGoogleRequesterProfile(user)).toBe(true);
  });

  it('allows Google users with all requester details', () => {
    const user = makeUser('google', {
      full_name: 'Ada Lovelace',
      branch: 'HO',
      position: 'Designer',
    });

    expect(requiresGoogleRequesterProfile(user)).toBe(false);
  });

  it('does not require profile completion for other providers', () => {
    const user = makeUser('email', {});

    expect(requiresGoogleRequesterProfile(user)).toBe(false);
  });
});
