import { useState } from 'react';
import { addMonths, format } from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

function toDate(month: string): Date {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber - 1, 1);
}

interface MonthPickerProps {
  /** Selected month as 'yyyy-MM'. */
  value: string;
  onChange: (month: string) => void;
  /** Optional request counts per 'yyyy-MM', shown on each month. */
  counts?: Record<string, number>;
  id?: string;
  className?: string;
}

// Branded replacement for <input type="month">: step with arrows, or open a
// 12-month grid that shows how many requests each month has.
export function MonthPicker({ value, onChange, counts, id, className }: MonthPickerProps) {
  const selected = toDate(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(selected.getFullYear());
  const currentMonth = format(new Date(), 'yyyy-MM');
  const selectedCount = counts?.[value];

  const step = (amount: number) => onChange(format(addMonths(selected, amount), 'yyyy-MM'));
  const pick = (month: string) => {
    onChange(month);
    setOpen(false);
  };

  return (
    <div className={cn('inline-flex items-center rounded-lg border border-input bg-background shadow-sm', className)}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-r-none text-primary"
        onClick={() => step(-1)}
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>

      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setViewYear(selected.getFullYear());
        }}
      >
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="ghost"
            className="h-9 min-w-[10.5rem] justify-center gap-2 rounded-none border-x border-input px-3 font-semibold"
          >
            <CalendarDays className="h-4 w-4 text-primary" />
            {format(selected, 'MMMM yyyy')}
            {selectedCount !== undefined ? (
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
                {selectedCount}
              </span>
            ) : null}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-3" align="center">
          <div className="mb-3 flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewYear((year) => year - 1)}
              aria-label="Previous year"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-display text-base font-bold text-primary">{viewYear}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewYear((year) => year + 1)}
              aria-label="Next year"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 12 }, (_, index) => {
              const month = format(new Date(viewYear, index, 1), 'yyyy-MM');
              const count = counts?.[month] ?? 0;
              const isSelected = month === value;
              const isCurrent = month === currentMonth;
              return (
                <button
                  key={month}
                  type="button"
                  onClick={() => pick(month)}
                  aria-pressed={isSelected}
                  aria-label={`${format(new Date(viewYear, index, 1), 'MMMM yyyy')}${counts ? `, ${count} requests` : ''}`}
                  className={cn(
                    'flex flex-col items-center rounded-lg border px-1 py-2 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : isCurrent
                        ? 'border-accent bg-accent/15 text-foreground'
                        : 'border-border bg-card text-foreground',
                    counts && count === 0 && !isSelected && 'text-muted-foreground',
                  )}
                >
                  {format(new Date(viewYear, index, 1), 'MMM')}
                  {counts ? (
                    <span
                      className={cn(
                        'mt-0.5 text-[11px] font-semibold',
                        isSelected ? 'text-accent' : count > 0 ? 'text-primary' : 'text-muted-foreground/70',
                      )}
                    >
                      {count > 0 ? `${count} req` : '—'}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex justify-end border-t pt-3">
            <Button type="button" variant="secondary" size="sm" onClick={() => pick(currentMonth)}>
              This month
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-l-none text-primary"
        onClick={() => step(1)}
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
