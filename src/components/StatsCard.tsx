import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
  /** Delay before the card slides in, so a row of cards appears one after another. */
  delayMs?: number;
}

// Counts a number up from 0 when it first appears, and from the previous number when it changes;
// other values show as-is.
function useCountUp(value: string | number, durationMs = 900): string | number {
  const [display, setDisplay] = useState(value);
  const previous = useRef(0);

  useEffect(() => {
    if (typeof value !== 'number' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(value);
      return;
    }

    let frame = 0;
    const from = previous.current;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    previous.current = value;
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs]);

  return display;
}

export function StatsCard({ title, value, subtitle, icon: Icon, trend, className, delayMs = 0 }: StatsCardProps) {
  const displayValue = useCountUp(value);

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-xl border border-border bg-card p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover animate-fade-in',
        className
      )}
      style={{ animationDelay: `${delayMs}ms`, animationFillMode: 'both' }}
    >
      <div className="absolute inset-y-0 left-0 w-1 bg-primary" aria-hidden="true" />
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="text-3xl font-bold font-display tracking-tight text-foreground">{displayValue}</p>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
          {trend && (
            <p className={cn(
              'text-sm font-medium',
              trend.isPositive ? 'text-status-completed' : 'text-status-cancelled'
            )}>
              {trend.isPositive ? '+' : ''}{trend.value}% from last period
            </p>
          )}
        </div>
        <div className="rounded-lg bg-accent p-3 shadow-sm transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
          <Icon className="h-6 w-6 text-accent-foreground" />
        </div>
      </div>
    </div>
  );
}
