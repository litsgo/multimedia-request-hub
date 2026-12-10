import { describe, expect, it, vi } from 'vitest';
import {
  DuplicateRequesterAuthUserError,
  findRequesterAuthUserId,
} from '../../supabase/functions/_shared/requester-auth';

describe('findRequesterAuthUserId', () => {
  it('matches email case-insensitively', async () => {
    const listUsers = vi.fn(async () => ({
      data: { users: [{ id: 'auth-user-id', email: 'requester@example.com' }] },
      error: null,
    }));

    await expect(
      findRequesterAuthUserId(listUsers, 'Requester@Example.com', '2025-322'),
    ).resolves.toBe('auth-user-id');
  });

  it('uses requester employee metadata when the email has changed', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `auth-user-${index}`,
      email: `user-${index}@example.com`,
      user_metadata: { employee_id: `2025-${String(index).padStart(3, '0')}` },
    }));
    const listUsers = vi.fn(async ({ page }: { page: number; perPage: number }) => ({
      data: {
        users: page === 1
          ? firstPage
          : [{ id: 'matching-auth-user', email: 'updated@example.com', user_metadata: { employee_id: '2025-322' } }],
      },
      error: null,
    }));

    await expect(
      findRequesterAuthUserId(listUsers, 'old@example.com', '2025-322'),
    ).resolves.toBe('matching-auth-user');
  });

  it('rejects ambiguous employee metadata matches', async () => {
    const listUsers = vi.fn(async () => ({
      data: {
        users: [
          { id: 'first', user_metadata: { employee_id: '2025-322' } },
          { id: 'second', user_metadata: { employee_id: '2025-322' } },
        ],
      },
      error: null,
    }));

    await expect(
      findRequesterAuthUserId(listUsers, null, '2025-322'),
    ).rejects.toBeInstanceOf(DuplicateRequesterAuthUserError);
  });
});
