import { useCallback, useState } from 'react';
import { FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { RequestMascot } from './RequestMascot';
import { TermsAndConditions } from './TermsAndConditions';

interface TermsAgreementProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

// What Reqi says as the requester scrolls through the terms (progress is 0-100).
function reqiGuide(progress: number, hasReadAll: boolean): string {
  if (hasReadAll) return "All done! Click I Agree if you're okay with these terms.";
  if (progress < 5) return "Hi! I'm Reqi. Let's read how we protect your data together. Scroll down to begin.";
  if (progress < 35) return 'This part covers what information we collect and why we need it.';
  if (progress < 65) return 'Here is who can see your data and how we keep it safe.';
  return 'Almost there! These are your rights under the Data Privacy Act.';
}

// Consent checkbox for sign-up. The Terms and Conditions open in their own window with Reqi
// guiding the reader; the checkbox and the window's "I Agree" only unlock after scrolling to the end.
export function TermsAgreement({ checked, onCheckedChange }: TermsAgreementProps) {
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [hasReadAll, setHasReadAll] = useState(false);

  const measure = useCallback((box: HTMLDivElement | null) => {
    if (!box) return;
    const scrollable = box.scrollHeight - box.clientHeight;
    const ratio = scrollable <= 0 ? 1 : box.scrollTop / scrollable;
    setProgress(Math.min(100, Math.round(ratio * 100)));
    // A few pixels of slack: some browsers stop just short of the exact bottom.
    if (scrollable - box.scrollTop <= 8) setHasReadAll(true);
  }, []);

  const agree = () => {
    onCheckedChange(true);
    setOpen(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3">
        <Checkbox
          id="accept-terms"
          checked={checked}
          disabled={!hasReadAll}
          onCheckedChange={(value) => onCheckedChange(value === true)}
          aria-describedby="accept-terms-hint"
          className="mt-0.5"
        />
        <div className="space-y-1">
          <label
            htmlFor="accept-terms"
            className={cn('text-sm leading-snug', hasReadAll ? 'cursor-pointer' : 'cursor-not-allowed text-muted-foreground')}
          >
            I have read and agree to the Terms and Conditions, and I consent to the processing of my personal information
            under the Data Privacy Act of 2012.
          </label>
          <p id="accept-terms-hint" className="text-xs text-muted-foreground">
            {hasReadAll ? 'Thanks for reading the Terms and Conditions.' : 'Read the Terms and Conditions first to enable this checkbox.'}
          </p>
          <Button
            type="button"
            variant="link"
            className="h-auto gap-1.5 p-0 text-sm font-semibold text-primary"
            onClick={() => setOpen(true)}
          >
            <FileText className="h-4 w-4" />
            {hasReadAll ? 'View the Terms and Conditions' : 'Read the Terms and Conditions'}
          </Button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[92vh] w-[95vw] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b px-4 pb-3 pr-12 pt-5 sm:px-6">
            <DialogTitle className="font-display text-xl text-primary">Terms and Conditions</DialogTitle>
            <DialogDescription>Please read to the end. Reqi will guide you.</DialogDescription>
          </DialogHeader>

          <div className="shrink-0 border-b bg-primary/5 px-4 py-2 sm:px-6" aria-live="polite">
            <RequestMascot
              svgClassName="w-12"
              bubbleSide="right"
              mood={hasReadAll ? 'idle' : 'working'}
              message={reqiGuide(progress, hasReadAll)}
            />
          </div>

          <div
            ref={measure}
            onScroll={(event) => measure(event.currentTarget)}
            tabIndex={0}
            role="region"
            aria-label="Terms and Conditions and Privacy Notice. Scroll to the end to enable I Agree."
            className="min-h-0 flex-1 overflow-y-auto px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6"
          >
            <TermsAndConditions />
          </div>

          <div className="h-1 shrink-0 bg-muted" aria-hidden="true">
            <div
              className={cn('h-full transition-all duration-200', hasReadAll ? 'bg-primary' : 'bg-accent')}
              style={{ width: `${hasReadAll ? 100 : progress}%` }}
            />
          </div>

          <DialogFooter className="shrink-0 items-center gap-2 px-4 py-3 sm:justify-between sm:px-6">
            <span className={cn('text-xs font-semibold', hasReadAll ? 'text-primary' : 'text-muted-foreground')}>
              {hasReadAll ? 'Read ✓' : `${progress}% read`}
            </span>
            <div className="flex w-full gap-2 sm:w-auto">
              <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => setOpen(false)}>
                Close
              </Button>
              <Button type="button" className="flex-1 sm:flex-none" disabled={!hasReadAll} onClick={agree}>
                {hasReadAll ? 'I Agree' : 'Scroll to the end to agree'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
