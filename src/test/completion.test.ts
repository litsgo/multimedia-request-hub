import { describe, expect, it } from 'vitest';
import { getCompletionTiming } from '@/lib/completion';

describe('getCompletionTiming', () => {
  const deadline = '2026-12-20T00:00:00';

  it('returns null when no completion time was recorded', () => {
    expect(getCompletionTiming(null, deadline)).toBeNull();
  });

  it('counts completion before or on the deadline day as on time', () => {
    expect(getCompletionTiming('2026-12-18T09:00:00', deadline)).toEqual({ onTime: true, label: 'On time' });
    expect(getCompletionTiming('2026-12-20T23:30:00', deadline)).toEqual({ onTime: true, label: 'On time' });
  });

  it('reports how many days late a request was completed', () => {
    expect(getCompletionTiming('2026-12-21T08:00:00', deadline)).toEqual({ onTime: false, label: '1 day late' });
    expect(getCompletionTiming('2026-12-23T16:00:00', deadline)).toEqual({ onTime: false, label: '3 days late' });
  });
});
