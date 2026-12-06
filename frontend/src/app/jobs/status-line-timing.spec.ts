import { describe, expect, it } from 'vitest';
import { planLineTimings } from './status-line-timing';

// At 0.5 px per ms: start 100 ms, shared 80 ms, each branch 20 ms
const LENGTHS = { start: 50, shared: 40, offered: 10, rejected: 10 };

describe('planLineTimings', () => {
  it('draws nothing without a previous status, so a job shows its state at once', () => {
    const timings = planLineTimings(undefined, 'OFFERED', LENGTHS);

    expect(Object.values(timings).every((t) => t.delayMs === 0 && t.durationMs === 0)).toBe(true);
  });

  it('chains the lines from the inside out when they fill', () => {
    const timings = planLineTimings('NOT_APPLIED', 'OFFERED', LENGTHS);

    expect(timings.start).toEqual({ delayMs: 0, durationMs: 100 });
    expect(timings.shared).toEqual({ delayMs: 100, durationMs: 80 });
    expect(timings.offered).toEqual({ delayMs: 180, durationMs: 20 });
    expect(timings.rejected).toEqual({ delayMs: 0, durationMs: 0 });
  });

  it('starts at the first line that changes', () => {
    const timings = planLineTimings('APPLIED', 'REJECTED', LENGTHS);

    expect(timings.start).toEqual({ delayMs: 0, durationMs: 0 });
    expect(timings.shared).toEqual({ delayMs: 0, durationMs: 80 });
    expect(timings.rejected).toEqual({ delayMs: 80, durationMs: 20 });
  });

  it('empties from the outside in', () => {
    const timings = planLineTimings('OFFERED', 'NOT_APPLIED', LENGTHS);

    expect(timings.offered).toEqual({ delayMs: 0, durationMs: 20 });
    expect(timings.shared).toEqual({ delayMs: 20, durationMs: 80 });
    expect(timings.start).toEqual({ delayMs: 100, durationMs: 100 });
  });

  it('retracts one branch before it draws the other', () => {
    const timings = planLineTimings('OFFERED', 'REJECTED', LENGTHS);

    expect(timings.offered).toEqual({ delayMs: 0, durationMs: 20 });
    expect(timings.rejected).toEqual({ delayMs: 20, durationMs: 20 });
    expect(timings.shared).toEqual({ delayMs: 0, durationMs: 0 });
  });
});
