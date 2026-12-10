import type { ReactNode } from 'react';
import { ReqiConfirmDialog } from './ReqiConfirmDialog';

type LogoutAudience = 'admin' | 'requester' | 'viewer';

const COPY: Record<LogoutAudience, { bubble: string; title: string; description: string; stay: string }> = {
  admin: {
    bubble: 'Clocking out, Admin?',
    title: 'Log out of the admin dashboard?',
    description:
      "Status updates and delivered outputs are already saved. Any new requests will be waiting here when you're back.",
    stay: 'Keep working',
  },
  requester: {
    bubble: 'Leaving so soon?',
    title: 'Are you sure you want to log out?',
    description:
      "Your submitted requests are safe with Reqi, and you'll get an email when your output is ready. Anything you haven't submitted yet will be lost.",
    stay: 'Stay with Reqi',
  },
  viewer: {
    bubble: 'Done reviewing?',
    title: 'Log out of the dashboard?',
    description: 'Nothing changes when you leave. Come back anytime to view the latest requests.',
    stay: 'Keep viewing',
  },
};

interface ReqiLogoutDialogProps {
  /** The Logout button; clicking it opens Reqi's question instead of logging out right away. */
  children: ReactNode;
  onConfirm: () => void;
  audience: LogoutAudience;
}

export function ReqiLogoutDialog({ children, onConfirm, audience }: ReqiLogoutDialogProps) {
  const copy = COPY[audience];

  return (
    <ReqiConfirmDialog
      trigger={children}
      bubble={copy.bubble}
      title={copy.title}
      description={copy.description}
      cancelLabel={copy.stay}
      confirmLabel="Yes, log out"
      onConfirm={onConfirm}
    />
  );
}
