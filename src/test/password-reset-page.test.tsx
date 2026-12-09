import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PasswordResetPage from '@/pages/PasswordReset';

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  getUser: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth },
}));

describe('PasswordResetPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.getSession.mockResolvedValue({
      data: { session: { user: { email: 'member@example.com' } } },
      error: null,
    });
    auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-id', email: 'member@example.com' } },
      error: null,
    });
    auth.updateUser.mockResolvedValue({ error: null });
    auth.signOut.mockResolvedValue({ error: null });
  });

  it('updates the password for the verified recovery session', async () => {
    render(
      <MemoryRouter>
        <PasswordResetPage />
      </MemoryRouter>,
    );

    fireEvent.change(await screen.findByLabelText('New password'), {
      target: { value: 'new-password-123' },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'new-password-123' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Update password' }).closest('form')!);

    await waitFor(() => {
      expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-password-123' });
      expect(auth.signOut).toHaveBeenCalled();
    });
  });

  it('rejects reset links without an authenticated recovery session', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

    render(
      <MemoryRouter>
        <PasswordResetPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('invalid or expired');
  });
});
