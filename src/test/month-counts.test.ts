import { describe, expect, it } from 'vitest';
import { countByMonth } from '@/lib/month-counts';

describe('countByMonth', () => {
  it('counts dates per yyyy-MM month', () => {
    expect(
      countByMonth(['2026-11-03T10:00:00', '2026-11-28T09:00:00', '2026-12-01T08:00:00', new Date(2026, 11, 15)]),
    ).toEqual({ '2026-11': 2, '2026-12': 2 });
  });

  it('returns an empty object for no dates', () => {
    expect(countByMonth([])).toEqual({});
  });
});
