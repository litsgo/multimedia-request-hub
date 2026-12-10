import { createPortal } from 'react-dom';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RequestMascot } from './RequestMascot';
import { ReqiConfetti } from './ReqiConfetti';

interface ReqiSuccessOverlayProps {
  title: string;
  message: React.ReactNode;
  onClose: () => void;
}

// Full-screen celebration with Reqi, confetti and a check mark. Rendered into <body> so it
// stays full screen even when opened from inside a dialog (dialogs use CSS transforms).
export function ReqiSuccessOverlay({ title, message, onClose }: ReqiSuccessOverlayProps) {
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm animate-fade-in"
      role="status"
      aria-live="polite"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border-t-4 border-t-primary bg-card p-6 text-center shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <ReqiConfetti />

        <div className="relative mx-auto w-40">
          <RequestMascot hideBubble mood="celebrate" message={title} />
          <CheckCircle2 className="delivery-pop absolute -right-4 top-4 h-12 w-12 rounded-full bg-card text-primary" />
        </div>

        <div className="delivery-pop relative mt-4">
          <p className="font-display text-xl font-bold text-primary">{title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{message}</p>
          <Button className="mt-4" onClick={onClose}>
            Got it!
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
