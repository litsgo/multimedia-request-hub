import { differenceInCalendarDays } from 'date-fns';

export interface CompletionTiming {
  onTime: boolean;
  /** e.g. "On time", "1 day late", "3 days late" */
  label: string;
}

// Compares when a request was completed with its target completion date (any time on the
// deadline day counts as on time). Returns null when no completion time was recorded.
export function getCompletionTiming(completedAt: string | null, deadline: string): CompletionTiming | null {
  if (!completedAt) return null;
  const daysLate = differenceInCalendarDays(new Date(completedAt), new Date(deadline));
  if (daysLate <= 0) return { onTime: true, label: 'On time' };
  return { onTime: false, label: `${daysLate} day${daysLate === 1 ? '' : 's'} late` };
}
