import { JobStatus } from './job-types';

/** The stepper's lines in drawing order, from "Nicht beworben" out to the two outcomes. */
export type StatusLine = 'start' | 'shared' | 'offered' | 'rejected';

export const STATUS_LINES: readonly StatusLine[] = ['start', 'shared', 'offered', 'rejected'];

export interface LineTiming {
  delayMs: number;
  durationMs: number;
}

/** How fast a line is drawn. One speed for all, so a chain reads as one stroke. */
const PX_PER_MS = 0.5;

/** Whether the line is filled at the status. */
export function isLineReached(line: StatusLine, status: JobStatus): boolean {
  switch (line) {
    case 'start':
      return status !== 'NOT_APPLIED';
    case 'shared':
      return status === 'OFFERED' || status === 'REJECTED';
    case 'offered':
      return status === 'OFFERED';
    case 'rejected':
      return status === 'REJECTED';
  }
}

/**
 * When each line starts and how long it takes, for a change from one status to the next.
 * Lines that empty go first, from the outside in, then lines that fill, from the inside out.
 * Each one waits for the one before, so Zusage → Absage retracts one branch and then draws the other.
 */
export function planLineTimings(
  previous: JobStatus | undefined,
  next: JobStatus,
  lengthsPx: Record<StatusLine, number>,
): Record<StatusLine, LineTiming> {
  const timings = Object.fromEntries(
    STATUS_LINES.map((line) => [line, { delayMs: 0, durationMs: 0 }]),
  ) as Record<StatusLine, LineTiming>;
  if (previous === undefined || previous === next) {
    return timings;
  }

  const emptying = [...STATUS_LINES]
    .reverse()
    .filter((line) => isLineReached(line, previous) && !isLineReached(line, next));
  const filling = STATUS_LINES.filter(
    (line) => !isLineReached(line, previous) && isLineReached(line, next),
  );

  let startMs = 0;
  for (const line of [...emptying, ...filling]) {
    const durationMs = lengthsPx[line] / PX_PER_MS;
    timings[line] = { delayMs: startMs, durationMs };
    startMs += durationMs;
  }
  return timings;
}
