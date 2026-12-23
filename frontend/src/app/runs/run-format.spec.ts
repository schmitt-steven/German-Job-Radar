import { Run } from '../status/status-types';
import {
  formatDuration,
  formatElapsed,
  formatRunHeading,
  runSearchParts,
  runChanges,
  runTags,
  sourceName,
} from './run-format';

function run(overrides: Partial<Run> = {}): Run {
  return {
    id: 7,
    startedAt: '2026-10-17T08:30:00Z',
    finishedAt: '2026-10-17T08:31:12Z',
    overallStatus: 'SUCCESS',
    phase: null,
    remainingCount: null,
    newJobCount: 0,
    goneJobCount: 0,
    isInitialSearch: false,
    sourceCount: 1,
    searchTerms: ['Software-Entwickler'],
    locationPlz: '50667',
    locationName: 'Köln',
    searchRadius: 25,
    finishedSourceCount: 1,
    failedSourceCount: 0,
    checkedJobCount: 85,
    sourceResults: [
      { sourceConfigId: 1, sourceType: 'ARBEITSAGENTUR', companySlug: null, rawCount: 85, error: null },
    ],
    ...overrides,
  };
}

describe('run format', () => {
  it('describes what a run changed, leaving out zeros', () => {
    expect(runChanges(run({ newJobCount: 6, goneJobCount: 3 }))).toEqual(['+6 neue Jobs', '3 nicht mehr online']);
    expect(runChanges(run({ newJobCount: 1 }))).toEqual(['+1 neuer Job']);
    expect(runChanges(run({ goneJobCount: 1 }))).toEqual(['1 nicht mehr online']);
    expect(runChanges(run())).toEqual(['Keine Änderungen']);
  });

  it('counts the jobs of an initial search as found, not as new', () => {
    expect(runChanges(run({ isInitialSearch: true, newJobCount: 230 }))).toEqual(['230 Jobs gefunden']);
  });

  it('describes canceled and failed runs', () => {
    expect(runChanges(run({ overallStatus: 'CANCELED', sourceResults: [] }))).toEqual(['Nichts gespeichert']);
    expect(runChanges(run({ overallStatus: 'FAILED' }))).toEqual(['Keine Quelle erreichbar']);
    expect(runChanges(run({ overallStatus: 'FAILED', sourceResults: [] }))).toEqual(['Unerwarteter Fehler']);
  });

  it('tags the status, and an initial search before it', () => {
    expect(runTags(run({ overallStatus: 'PARTIAL' }))).toEqual([{ label: 'Teilweise', kind: 'warn' }]);
    expect(runTags(run({ overallStatus: 'RUNNING', isInitialSearch: true }))).toEqual([
      { label: 'Erste Suche', kind: 'neutral' },
      { label: 'Läuft', kind: 'live' },
    ]);
  });

  it('writes the heading with the weekday, and the year only for another year', () => {
    const time = new Date(2026, 9, 16, 8, 30);
    expect(formatRunHeading(time, new Date(2026, 11, 20))).toBe('Freitag, 16. Okt., 08:30');
    expect(formatRunHeading(time, new Date(2027, 0, 2))).toBe('Freitag, 16. Okt. 2026, 08:30');
  });

  it('gives the duration in minutes and seconds, also past an hour', () => {
    expect(formatDuration(12_000)).toBe('12 Sek.');
    expect(formatDuration(72_000)).toBe('1 Min. 12 Sek.');
    expect(formatDuration(3_725_000)).toBe('62 Min. 5 Sek.');
  });

  it('counts the running time like a clock', () => {
    expect(formatElapsed(42_400)).toBe('0:42');
    expect(formatElapsed(725_000)).toBe('12:05');
  });

  it('splits the search into its parts, none for an old run', () => {
    expect(runSearchParts(run())).toEqual(['Software-Entwickler', '50667 Köln', '25 km']);
    expect(runSearchParts(run({ searchTerms: null, locationPlz: null, locationName: null, searchRadius: null }))).toBeNull();
  });

  it('names a career feed with its company', () => {
    expect(sourceName({ sourceConfigId: 1, sourceType: 'ARBEITSAGENTUR', companySlug: null, rawCount: 0, error: null })).toBe('Arbeitsagentur');
    expect(sourceName({ sourceConfigId: 4, sourceType: 'ARBEITSAGENTUR', companySlug: 'acme', rawCount: 0, error: null })).toBe('Arbeitsagentur · acme');
  });
});
