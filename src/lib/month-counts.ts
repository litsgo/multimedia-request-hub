import { format } from 'date-fns';

/** Counts items per month as { 'yyyy-MM': count }, e.g. requests by date requested. */
export function countByMonth(dates: (string | Date)[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const date of dates) {
    const key = format(new Date(date), 'yyyy-MM');
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
