import { CheckCircle2, Mail } from 'lucide-react';
import { RequestMascot } from './RequestMascot';

interface ReqiDeliveryOverlayProps {
  state: 'sending' | 'delivered';
  recipientEmail?: string | null;
  taskId?: string | null;
}

// Fixed confetti layout (left %, delay s, color, size) so renders are stable.
const CONFETTI = Array.from({ length: 24 }, (_, index) => ({
  left: (index * 41) % 100,
  delay: (index % 8) * 0.12,
  color: ['#006633', '#ffd800', '#ffffff', '#33a36b'][index % 4],
  size: 6 + (index % 3) * 3,
  round: index % 3 === 0,
}));

// Full-screen Reqi animation shown while the Complete button uploads and emails the
// output ("sending"), then a short celebration once it is delivered.
export function ReqiDeliveryOverlay({ state, recipientEmail, taskId }: ReqiDeliveryOverlayProps) {
  const delivered = state === 'delivered';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm animate-fade-in"
      role="status"
      aria-live="polite"
    >
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border-t-4 border-t-primary bg-card p-6 text-center shadow-xl">
        {delivered ? (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {CONFETTI.map((piece, index) => (
              <span
                key={index}
                className="delivery-confetti absolute top-0 border border-primary/10"
                style={{
                  left: `${piece.left}%`,
                  width: piece.size,
                  height: piece.round ? piece.size : piece.size * 1.6,
                  borderRadius: piece.round ? '9999px' : '2px',
                  backgroundColor: piece.color,
                  animationDelay: `${piece.delay}s`,
                }}
              />
            ))}
          </div>
        ) : null}

        <div className="relative mx-auto w-40">
          <RequestMascot hideBubble mood={delivered ? 'celebrate' : 'working'} />
          {delivered ? (
            <CheckCircle2 className="delivery-pop absolute -right-4 top-4 h-12 w-12 rounded-full bg-card text-primary" />
          ) : (
            <Mail className="delivery-envelope absolute right-0 top-1/3 h-9 w-9 rounded-md bg-accent p-1.5 text-accent-foreground shadow-md" />
          )}
        </div>

        {delivered ? (
          <div className="delivery-pop mt-4">
            <p className="font-display text-xl font-bold text-primary">Delivered!</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {taskId ? `${taskId} is complete. ` : ''}Reqi sent the output to{' '}
              <span className="font-semibold text-foreground">{recipientEmail ?? 'the requester'}</span>.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <p className="font-display text-lg font-bold text-primary">
              Reqi is delivering the output
              <span className="delivery-dot inline-block">.</span>
              <span className="delivery-dot inline-block" style={{ animationDelay: '0.2s' }}>.</span>
              <span className="delivery-dot inline-block" style={{ animationDelay: '0.4s' }}>.</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Uploading the file and emailing {recipientEmail ?? 'the requester'}. Large files can take a while.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
