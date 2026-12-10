import { Camera, Clapperboard, Heart, Image, Megaphone, Palette, PenTool, Share2, Video } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';

// Position, size and drift for each icon. Kept to the page edges so they never sit behind form text.
const ICONS: {
  icon: LucideIcon;
  className: string;
  tone: 'primary' | 'accent';
  float: { x: string; y: string; rotate: string; duration: string; delay: string };
}[] = [
  { icon: Megaphone, className: 'left-[4%] top-[10%] h-12 w-12', tone: 'primary', float: { x: '14px', y: '-20px', rotate: '-8deg', duration: '10s', delay: '0s' } },
  { icon: Camera, className: 'right-[6%] top-[14%] h-10 w-10', tone: 'accent', float: { x: '-12px', y: '16px', rotate: '6deg', duration: '8s', delay: '-2s' } },
  { icon: Video, className: 'left-[9%] top-[48%] h-9 w-9', tone: 'accent', float: { x: '10px', y: '18px', rotate: '5deg', duration: '9s', delay: '-4s' } },
  { icon: Image, className: 'right-[10%] top-[52%] h-11 w-11', tone: 'primary', float: { x: '-16px', y: '-14px', rotate: '-6deg', duration: '11s', delay: '-1s' } },
  { icon: Share2, className: 'left-[18%] bottom-[8%] h-8 w-8', tone: 'primary', float: { x: '12px', y: '-12px', rotate: '10deg', duration: '7s', delay: '-3s' } },
  { icon: Palette, className: 'right-[20%] bottom-[6%] h-10 w-10', tone: 'accent', float: { x: '-10px', y: '-18px', rotate: '-10deg', duration: '10s', delay: '-5s' } },
  { icon: Clapperboard, className: 'left-[28%] top-[4%] h-8 w-8', tone: 'accent', float: { x: '8px', y: '14px', rotate: '7deg', duration: '9s', delay: '-6s' } },
  { icon: PenTool, className: 'right-[28%] top-[6%] h-7 w-7', tone: 'primary', float: { x: '-8px', y: '12px', rotate: '-7deg', duration: '8s', delay: '-2.5s' } },
  { icon: Heart, className: 'right-[4%] bottom-[24%] h-7 w-7', tone: 'accent', float: { x: '-10px', y: '-10px', rotate: '12deg', duration: '6s', delay: '-1.5s' } },
];

// Slowly drifting marketing and media icons for the page background (decorative only).
export function MarketingBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {ICONS.map(({ icon: Icon, className, tone, float }, index) => (
        <div
          key={index}
          className={`marketing-float absolute hidden sm:block ${className}`}
          style={
            {
              '--float-x': float.x,
              '--float-y': float.y,
              '--float-rotate': float.rotate,
              '--float-duration': float.duration,
              '--float-delay': float.delay,
            } as CSSProperties
          }
        >
          <Icon
            className={
              tone === 'primary'
                ? 'h-full w-full text-primary/15 dark:text-primary/30'
                : 'h-full w-full text-accent/50 dark:text-accent/30'
            }
            strokeWidth={1.5}
          />
        </div>
      ))}
    </div>
  );
}
