import { CheckCircle2, FileText, Palette, Send } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const STATIONS: { label: string; caption: string; icon: LucideIcon; delay: string }[] = [
  { label: 'Request', caption: 'Submit your brief', icon: FileText, delay: '0.6s' },
  { label: 'Create', caption: 'We design & edit', icon: Palette, delay: '2.6s' },
  { label: 'Deliver', caption: 'Output to your inbox', icon: Send, delay: '4.9s' },
];

// Looping illustration of the request workflow: a request card moves from
// Request to Create to Deliver, and each station lights up as it arrives.
export function RequestFlowAnimation() {
  return (
    <div className="w-full" role="img" aria-label="Request, create, deliver: how multimedia requests flow">
      <div className="relative mx-auto flex max-w-sm items-start justify-between px-2">
        {/* Track between the first and last station */}
        <div className="absolute left-[16.66%] right-[16.66%] top-7 h-0.5">
          <div className="request-flow-track h-full w-full" />
          <div className="request-flow-card absolute top-1/2 flex h-7 w-6 items-center justify-center rounded-[4px] border border-primary/30 bg-card shadow-md">
            <div className="space-y-0.5">
              <div className="h-0.5 w-3 rounded bg-primary" />
              <div className="h-0.5 w-3 rounded bg-primary/50" />
              <div className="h-0.5 w-2 rounded bg-accent" />
            </div>
          </div>
        </div>

        {STATIONS.map(({ label, caption, icon: Icon, delay }, index) => (
          <div key={label} className="relative z-10 flex w-1/3 flex-col items-center text-center">
            <div
              className="request-flow-station relative flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-card"
              style={{ animationDelay: delay }}
            >
              <Icon className="h-6 w-6" />
              {index === STATIONS.length - 1 ? (
                <CheckCircle2 className="request-flow-check absolute -right-1.5 -top-1.5 h-5 w-5 rounded-full bg-card text-primary" />
              ) : null}
            </div>
            <p className="mt-2 text-sm font-semibold text-foreground">{label}</p>
            <p className="text-xs text-muted-foreground">{caption}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
