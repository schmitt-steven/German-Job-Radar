import { Run, SourceResult } from '../status/status-types';
import { SOURCE_LABELS } from '../jobs/job-format';

export type RunTagKind = 'live' | 'ok' | 'warn' | 'fail' | 'neutral';

export interface RunTag {
  label: string;
  kind: RunTagKind;
}

const STATUS_TAGS: Record<Run['overallStatus'], RunTag> = {
  RUNNING: { label: 'Läuft', kind: 'live' },
  SUCCESS: { label: 'Erfolgreich', kind: 'ok' },
  PARTIAL: { label: 'Teilweise', kind: 'warn' },
  FAILED: { label: 'Fehlgeschlagen', kind: 'fail' },
  CANCELED: { label: 'Abgebrochen', kind: 'neutral' },
};

/** "Erste Suche" first for an initial search, then the status. */
export function runTags(run: Run): RunTag[] {
  const status = STATUS_TAGS[run.overallStatus];
  return run.isInitialSearch ? [{ label: 'Erste Suche', kind: 'neutral' }, status] : [status];
}

/** Whether the run failed in the save, so it has no source results. */
export function isFailedWithoutResults(run: Run): boolean {
  return run.overallStatus === 'FAILED' && run.sourceResults.length === 0;
}

/**
 * What a finished run changed, the parts of a card's second line. The running text comes from the
 * status line, so this is only for finished runs.
 */
export function runChanges(run: Run): string[] {
  switch (run.overallStatus) {
    case 'RUNNING':
      return [];
    case 'CANCELED':
      return ['Nichts gespeichert'];
    case 'FAILED':
      return [isFailedWithoutResults(run) ? 'Unerwarteter Fehler' : 'Keine Quelle erreichbar'];
    case 'SUCCESS':
    case 'PARTIAL': {
      const parts: string[] = [];
      if (run.isInitialSearch) {
        if (run.newJobCount > 0) {
          parts.push(`${run.newJobCount} ${run.newJobCount === 1 ? 'Job' : 'Jobs'} gefunden`);
        }
      } else if (run.newJobCount > 0) {
        parts.push(`+${run.newJobCount} ${run.newJobCount === 1 ? 'neuer Job' : 'neue Jobs'}`);
      }
      if (run.goneJobCount > 0) {
        parts.push(`${run.goneJobCount} nicht mehr online`);
      }
      return parts.length > 0 ? parts : ['Keine Änderungen'];
    }
  }
}

const headingDate = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});
const headingDateWithYear = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const clockFormat = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });

/** "Freitag, 17. Okt., 08:30", with the year when it isn't this year's. */
export function formatRunHeading(time: Date, now: Date): string {
  const date = time.getFullYear() === now.getFullYear() ? headingDate : headingDateWithYear;
  return `${date.format(time)}, ${clockFormat.format(time)}`;
}

/** "1 Min. 12 Sek.", "12 Sek.", also past an hour in minutes. */
export function formatDuration(milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes === 0 ? `${rest} Sek.` : `${minutes} Min. ${rest} Sek.`;
}

/** "0:42", "12:05", for the time a run has been going. */
export function formatElapsed(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** ["Software-Entwickler", "50667 Köln", "25 km"], null for runs from before the search was stored. */
export function runSearchParts(run: Run): string[] | null {
  if (!run.searchTerms || run.locationPlz === null || run.searchRadius === null) {
    return null;
  }
  return [run.searchTerms.join(', '), `${run.locationPlz} ${run.locationName ?? ''}`.trim(), `${run.searchRadius} km`];
}

/** "Arbeitsagentur", or "Personio · acme" for a career feed. */
export function sourceName(result: SourceResult): string {
  const label = SOURCE_LABELS[result.sourceType];
  return result.companySlug ? `${label} · ${result.companySlug}` : label;
}
