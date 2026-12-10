import { cn } from '@/lib/utils';

interface RequestMascotProps {
  className?: string;
  /** Size of the drawing itself; the bubble sizes to its text. */
  svgClassName?: string;
  message?: string;
  /** "top" for large placements (login), "right" for compact banners. */
  bubbleSide?: 'top' | 'right';
  /** idle: gentle bob; working: busy writing; celebrate: jumping with both arms going; oops: head shake. */
  mood?: 'idle' | 'working' | 'celebrate' | 'oops';
  /** Hide the speech bubble (e.g. when the surrounding UI already shows the message). */
  hideBubble?: boolean;
}

// "Reqi", the request-form mascot: a clipboard document with a checklist body,
// a pencil in one hand, waving with the other. Colors come from the brand tokens.
export function RequestMascot({
  className,
  svgClassName = 'w-full',
  message = "Got a request? I'm on it!",
  bubbleSide = 'top',
  mood = 'idle',
  hideBubble = false,
}: RequestMascotProps) {
  const bubbleOnRight = bubbleSide === 'right';

  return (
    <figure
      className={cn('relative flex min-w-0 max-w-full items-center', bubbleOnRight ? 'flex-row-reverse gap-3' : 'flex-col', className)}
      aria-label={`Reqi the request mascot says: ${message}`}
    >
      <div
        hidden={hideBubble}
        className={cn(
          'mascot-bubble relative rounded-2xl border-2 border-primary bg-card px-4 py-2 text-sm font-semibold text-primary shadow-card',
          bubbleOnRight ? 'min-w-0 break-words text-left' : 'mb-3 text-center',
        )}
      >
        {message}
        <span
          className={cn(
            'absolute h-3.5 w-3.5 rotate-45 border-primary bg-card',
            bubbleOnRight
              ? '-left-2 top-1/2 -translate-y-1/2 border-b-2 border-l-2'
              : '-bottom-2 left-1/2 -translate-x-1/2 border-b-2 border-r-2',
          )}
          aria-hidden="true"
        />
      </div>

      <svg viewBox="0 0 200 250" className={cn('mascot-body h-auto shrink-0', mood !== 'idle' && `mascot-${mood}`, svgClassName)} aria-hidden="true">
        {/* Ground shadow (shrinks as Reqi bobs up) */}
        <ellipse className="mascot-shadow" cx="100" cy="238" rx="46" ry="7" fill="hsl(var(--primary) / 0.18)" />

        <g className="mascot-bob">
          {/* Legs */}
          <rect x="72" y="200" width="16" height="26" rx="8" fill="hsl(var(--primary))" />
          <rect x="112" y="200" width="16" height="26" rx="8" fill="hsl(var(--primary))" />
          <ellipse cx="78" cy="227" rx="13" ry="6" fill="hsl(var(--brand-green-dark))" />
          <ellipse cx="122" cy="227" rx="13" ry="6" fill="hsl(var(--brand-green-dark))" />

          {/* Left arm holding a pencil */}
          <g className="mascot-pencil-arm">
            <path d="M44 130 Q22 142 26 168" stroke="hsl(var(--primary))" strokeWidth="9" strokeLinecap="round" fill="none" />
            <g transform="translate(14 150) rotate(-35)">
              <rect x="0" y="0" width="10" height="34" rx="2" fill="hsl(var(--brand-yellow))" stroke="hsl(var(--brand-green-dark))" strokeWidth="2" />
              <path d="M0 34 L5 44 L10 34 Z" fill="#f5d9a8" stroke="hsl(var(--brand-green-dark))" strokeWidth="2" strokeLinejoin="round" />
              <rect x="0" y="-6" width="10" height="7" rx="2" fill="#f28b9b" stroke="hsl(var(--brand-green-dark))" strokeWidth="2" />
            </g>
            <circle cx="26" cy="168" r="8" fill="hsl(var(--primary))" />
          </g>

          {/* Right arm waving */}
          <g className="mascot-wave-arm">
            <path d="M156 124 Q178 108 176 84" stroke="hsl(var(--primary))" strokeWidth="9" strokeLinecap="round" fill="none" />
            <circle cx="176" cy="80" r="9" fill="hsl(var(--primary))" />
          </g>

          {/* Document body with a folded yellow corner */}
          <path
            d="M48 52 H134 L156 74 V196 Q156 206 146 206 H58 Q48 206 48 196 Z"
            fill="#ffffff"
            stroke="hsl(var(--primary))"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <path d="M134 52 V74 H156 Z" fill="hsl(var(--brand-yellow))" stroke="hsl(var(--primary))" strokeWidth="6" strokeLinejoin="round" />

          {/* Clipboard clip */}
          <rect x="76" y="40" width="48" height="22" rx="8" fill="hsl(var(--primary))" />
          <rect x="90" y="34" width="20" height="12" rx="6" fill="none" stroke="hsl(var(--primary))" strokeWidth="5" />

          {/* Face */}
          <g className="mascot-eyes">
            <ellipse cx="82" cy="96" rx="6.5" ry="8" fill="hsl(var(--brand-green-dark))" />
            <ellipse cx="120" cy="96" rx="6.5" ry="8" fill="hsl(var(--brand-green-dark))" />
            <circle cx="84.5" cy="93" r="2.2" fill="#ffffff" />
            <circle cx="122.5" cy="93" r="2.2" fill="#ffffff" />
          </g>
          <circle cx="70" cy="110" r="6" fill="hsl(var(--brand-yellow) / 0.7)" />
          <circle cx="132" cy="110" r="6" fill="hsl(var(--brand-yellow) / 0.7)" />
          <path d="M88 110 Q101 122 114 110" stroke="hsl(var(--brand-green-dark))" strokeWidth="4.5" strokeLinecap="round" fill="none" />

          {/* Checklist on the body: two items checked, one in progress */}
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="64" y="134" width="12" height="12" rx="3" fill="hsl(var(--primary))" />
            <path d="M67 140 L70 143 L74 137" stroke="#ffffff" strokeWidth="2.5" fill="none" />
            <path d="M84 140 H138" stroke="hsl(var(--primary) / 0.55)" strokeWidth="5" />

            <rect x="64" y="154" width="12" height="12" rx="3" fill="hsl(var(--primary))" />
            <path d="M67 160 L70 163 L74 157" stroke="#ffffff" strokeWidth="2.5" fill="none" />
            <path d="M84 160 H128" stroke="hsl(var(--primary) / 0.55)" strokeWidth="5" />

            <rect x="64" y="174" width="12" height="12" rx="3" fill="none" stroke="hsl(var(--brand-yellow))" strokeWidth="3" />
            <path className="mascot-writing" d="M84 180 H134" stroke="hsl(var(--brand-yellow))" strokeWidth="5" />
          </g>
        </g>

        {/* Sparkles */}
        <g className="mascot-sparkle" fill="hsl(var(--brand-yellow))">
          <path d="M178 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
          <path d="M22 70 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />
        </g>
      </svg>
    </figure>
  );
}
