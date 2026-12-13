import type { ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { RequestMascot } from './RequestMascot';

interface ReqiConfirmDialogProps {
  /** Optional button that opens the dialog; omit it and use open/onOpenChange instead. */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  bubble: string;
  title: ReactNode;
  description: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  pendingLabel?: string;
  pending?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
  /** Runs when the cancel button is clicked, before the dialog closes. */
  onCancel?: () => void;
  /** Extra content shown under the description, such as a form field. */
  children?: ReactNode;
}

// Reqi asks before something happens (logging out, deleting...). The confirm button does not
// close the dialog by itself, so the caller can keep it open while the action is pending.
export function ReqiConfirmDialog({
  trigger,
  open,
  onOpenChange,
  bubble,
  title,
  description,
  cancelLabel,
  confirmLabel,
  pendingLabel,
  pending = false,
  destructive = false,
  onConfirm,
  onCancel,
  children,
}: ReqiConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      <AlertDialogContent
        className={cn('max-w-md overflow-hidden border-t-4', destructive ? 'border-t-destructive' : 'border-t-primary')}
      >
        <AlertDialogHeader className="items-center text-center sm:text-center">
          <RequestMascot
            className="mb-2"
            svgClassName="w-24"
            bubbleSide="right"
            mood={pending ? 'working' : 'idle'}
            message={bubble}
          />
          <AlertDialogTitle className={cn('font-display text-xl', destructive ? 'text-destructive' : 'text-primary')}>
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter className="sm:justify-center">
          <AlertDialogCancel disabled={pending} onClick={onCancel}>{cancelLabel}</AlertDialogCancel>
          <Button variant={destructive ? 'destructive' : 'default'} onClick={onConfirm} disabled={pending}>
            {pending && pendingLabel ? pendingLabel : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
