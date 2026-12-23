import { UrlMatchResult, UrlSegment } from '@angular/router';

/** `/runs` and `/runs/:id` in one route, so selecting the newest run at /runs keeps the page. */
export function runsMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments[0]?.path !== 'runs' || segments.length > 2) {
    return null;
  }
  return {
    consumed: segments,
    posParams: segments.length === 2 ? { id: segments[1] } : {},
  };
}
