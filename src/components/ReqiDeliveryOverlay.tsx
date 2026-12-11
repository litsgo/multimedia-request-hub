import { createPortal } from 'react-dom';
import { Check, CheckCircle2, FileText, Loader2, Mail } from 'lucide-react';
import type { CompletionProgress } from '@/hooks/useRequests';
import { cn } from '@/lib/utils';
import { RequestMascot } from './RequestMascot';
import { ReqiConfetti } from './ReqiConfetti';

interface ReqiDeliveryOverlayProps {
  state: 'sending' | 'delivered';
  recipientEmail?: string | null;
  taskId?: string | null;
  progress?: CompletionProgress | null;
  fileCount?: number;
}

const SENDING_LINES = [
  'Packing your files carefully...',
  'Wrapping them with a bow...',
  'Almost there, hang tight!',
];

// Full-screen Reqi animation shown while the Complete button uploads and emails the
// outputs ("sending"), then a short celebration once they are delivered. Rendered into
// document.body so it is never clipped by an animated parent or hidden behind a dialog.
export function ReqiDeliveryOverlay({ state, recipientEmail, taskId, progress, fileCount }: ReqiDeliveryOverlayProps) {
  const delivered = state === 'delivered';
  const total = progress?.fileCount ?? fileCount ?? 1;
  // Photo/Documentation requests are completed without uploading anything.
  const noFiles = total === 0;
  const emailing = progress?.phase === 'emailing';
  const uploadedCount = progress?.phase === 'uploading' ? progress.fileIndex : emailing ? total : 0;
  // Uploads fill the bar to 85%; emailing takes it to 95%, and delivery to 100%.
  const percent = delivered ? 100 : emailing ? 95 : Math.round(5 + (uploadedCount / Math.max(total, 1)) * 80);
  const line = SENDING_LINES[Math.min(SENDING_LINES.length - 1, Math.floor((percent / 100) * SENDING_LINES.length))];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm animate-fade-in"
      role="status"
      aria-live="polite"
    >
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border-t-4 border-t-primary bg-card p-6 text-center shadow-xl">
        {delivered ? <ReqiConfetti /> : null}

        <div className="relative mx-auto w-40">
          <RequestMascot hideBubble mood={delivered ? 'celebrate' : 'working'} />
          {delivered ? (
            <CheckCircle2 className="delivery-pop absolute -right-4 top-4 h-12 w-12 rounded-full bg-card text-primary" />
          ) : emailing || noFiles ? (
            <Mail className="delivery-envelope absolute right-0 top-1/3 h-9 w-9 rounded-md bg-accent p-1.5 text-accent-foreground shadow-md" />
          ) : (
            <FileText className="delivery-file absolute -left-2 top-1/3 h-9 w-9 rounded-md bg-primary p-1.5 text-primary-foreground shadow-md" />
          )}
        </div>

        {delivered ? (
          <div className="delivery-pop mt-4">
            <p className="font-display text-xl font-bold text-primary">Delivered!</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {taskId ? `${taskId} is complete. ` : ''}
              {noFiles ? 'Reqi let ' : `Reqi sent ${total > 1 ? `${total} files` : 'the output'} to `}
              <span className="font-semibold text-foreground">{recipientEmail ?? 'the requester'}</span>
              {noFiles ? ' know.' : '.'}
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <p className="font-display text-lg font-bold text-primary">
              {noFiles ? 'Reqi is wrapping up the task' : emailing ? 'Reqi is emailing the requester' : 'Reqi is uploading the output'}
              <span className="delivery-dot inline-block">.</span>
              <span className="delivery-dot inline-block" style={{ animationDelay: '0.2s' }}>.</span>
              <span className="delivery-dot inline-block" style={{ animationDelay: '0.4s' }}>.</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{line}</p>

            <div
              className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-label="Delivery progress"
            >
              <div
                className="delivery-progress h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width] duration-700 ease-out"
                style={{ width: `${percent}%` }}
              />
            </div>

            <ul className="mt-4 space-y-1.5 text-left text-sm">
              {noFiles ? null : (
                <li className="flex items-center gap-2">
                  <StepIcon done={emailing} active={!emailing} />
                  <span className={cn('min-w-0 flex-1 truncate', !emailing && 'font-medium text-foreground')}>
                    {progress?.phase === 'uploading'
                      ? `Uploading file ${progress.fileIndex + 1} of ${total}: ${progress.fileName}`
                      : `Uploaded ${total > 1 ? `${total} files` : 'the file'}`}
                  </span>
                </li>
              )}
              <li className="flex items-center gap-2">
                <StepIcon done={false} active={emailing || noFiles} />
                <span className={cn('min-w-0 flex-1 truncate', emailing || noFiles ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                  {noFiles ? 'Marking complete and emailing' : 'Emailing'} {recipientEmail ?? 'the requester'}
                </span>
              </li>
            </ul>
            {noFiles ? null : (
              <p className="mt-3 text-xs text-muted-foreground">Large files can take a while. Please keep this page open.</p>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function StepIcon({ done, active }: { done: boolean; active: boolean }) {
  if (done) {
    return <Check className="h-4 w-4 shrink-0 rounded-full bg-primary p-0.5 text-primary-foreground" />;
  }
  if (active) {
    return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />;
  }
  return <span className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/30" />;
}
