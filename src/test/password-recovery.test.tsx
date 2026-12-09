import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PasswordRecoveryDialog } from '@/components/PasswordRecoveryDialog';

const auth = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth },
}));

describe('PasswordRecoveryDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
  });

  it('sends a reset link to the registered email and redirects to the reset page', async () => {
    const onOpenChange = vi.fn();
    render(
      <PasswordRecoveryDialog
        open
        initialEmail="Member@Example.com "
        onOpenChange={onOpenChange}
      />,
    );

    fireEvent.submit(screen.getByRole('button', { name: 'Send reset link' }).closest('form')!);
    await waitFor(() => {
      expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('member@example.com', {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});
