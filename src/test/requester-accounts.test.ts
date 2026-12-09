import { describe, expect, it } from 'vitest';
import type { User } from '@supabase/supabase-js';
import {
  syncRequesterAccountFromUser,
  type RequesterAccountDetails,
} from '@/lib/requester-accounts';

const completeUser: Pick<User, 'email' | 'user_metadata'> = {
  email: 'new.requester@example.com',
  user_metadata: {
    employee_id: '2025-322',
    full_name: 'Ada Lovelace',
    branch: 'HO',
  },
};

describe('syncRequesterAccountFromUser', () => {
  it('saves complete Google requester details to the employee list', async () => {
    const savedAccounts: RequesterAccountDetails[] = [];

    const synced = await syncRequesterAccountFromUser(completeUser, async (details) => {
      savedAccounts.push(details);
    });

    expect(synced).toBe(true);
    expect(savedAccounts).toEqual([{
      employee_id: '2025-322',
      full_name: 'Ada Lovelace',
      branch: 'HO',
      email: 'new.requester@example.com',
    }]);
  });

  it('does not save an account until requester details are available', async () => {
    let saveCalled = false;
    const synced = await syncRequesterAccountFromUser(
      { email: 'new.requester@example.com', user_metadata: {} },
      async () => {
        saveCalled = true;
      },
    );

    expect(synced).toBe(false);
    expect(saveCalled).toBe(false);
  });

  it('surfaces failures saving account details', async () => {
    await expect(
      syncRequesterAccountFromUser(completeUser, async () => {
        throw new Error('Database unavailable');
      }),
    ).rejects.toThrow('Database unavailable');
  });
});
