import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Page } from '../page';
import { StatusService } from '../status/status-service';
import { Run, Status } from '../status/status-types';
import { RunJob, RunJobs } from './run-service';
import { RunsPage } from './runs-page';
import { runsMatcher } from './runs-matcher';

@Component({ template: '' })
class Blank {}

function run(id: number, overrides: Partial<Run> = {}): Run {
  return {
    id,
    startedAt: '2026-10-16T08:30:00Z',
    finishedAt: '2026-10-16T08:31:12Z',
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

function running(id: number): Run {
  return run(id, {
    overallStatus: 'RUNNING',
    finishedAt: null,
    phase: 'FETCHING',
    sourceCount: 6,
    finishedSourceCount: 3,
    sourceResults: [],
  });
}

function status(latestRun: Run | null): Status {
  return {
    search: { blockedReason: null, run: latestRun },
    counts: {
      ALL: 0, NEW: 0, UNSEEN: 0, APPLIED: 0, OFFERED: 0, REJECTED: 0,
      EXCLUDED: 0, HEARTED: 0, OFFLINE: 0, SORTED_OUT: 0,
    },
  };
}

function page(runs: Run[], totalElements = runs.length): Page<Run> {
  return {
    content: runs,
    page: { size: 20, number: 0, totalElements, totalPages: Math.ceil(totalElements / 20) },
  };
}

function job(jobId: number, title: string): RunJob {
  return { jobId, title, company: 'Acme GmbH' };
}

function runJobs(overrides: Partial<RunJobs> = {}): RunJobs {
  return { newJobs: [], sortedOutJobs: [], goneJobs: [], ...overrides };
}

describe('RunsPage', () => {
  const current = signal<Status | null>(null);
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    current.set(status(run(3)));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { matcher: runsMatcher, component: RunsPage },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: StatusService, useValue: { status: current.asReadonly(), refresh: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  function element(): HTMLElement {
    return harness.routeNativeElement!;
  }

  // whenStable() would wait for the requests the test answers only later.
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  }

  async function navigate(url: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url);
    await settle();
  }

  /** Opens the url and answers the list, the run and its jobs. */
  async function open(url: string, runs: Run[], jobs: RunJobs = runJobs(), total = runs.length): Promise<void> {
    await navigate(url);
    http.expectOne(`/api/runs?page=0&size=20`).flush(page(runs, total));
    await settle();
    const id = Number(TestBed.inject(Router).url.split('/')[2]);
    const selected = runs.find((candidate) => candidate.id === id)!;
    http.match(`/api/runs/${id}`).forEach((request) => request.flush(selected));
    await settle();
    http.match(`/api/runs/${id}/jobs`).forEach((request) => request.flush(jobs));
    await settle();
  }

  function cards(): string[] {
    return [...element().querySelectorAll('li[app-run-card]')].map((card) =>
      card.textContent!.replace(/\s+/g, ' ').trim(),
    );
  }

  it('lists the runs as cards with their tags and what they changed', async () => {
    const latest = run(3, { overallStatus: 'PARTIAL', newJobCount: 6, goneJobCount: 3 });
    current.set(status(latest));
    await open('/runs/3', [
      latest,
      run(2, { overallStatus: 'CANCELED', sourceResults: [] }),
      run(1, { isInitialSearch: true, newJobCount: 230 }),
    ]);

    expect(cards()[0]).toMatch(/Teilweise \+6 neue Jobs\s*·\s*3 nicht mehr online$/);
    expect(cards()[1]).toMatch(/Abgebrochen Nichts gespeichert$/);
    expect(cards()[2]).toMatch(/Erste Suche Erfolgreich 230 Jobs gefunden$/);
    expect(element().querySelector('li.selected')).toBe(element().querySelector('li[app-run-card]'));
  });

  it('selects the newest run at /runs', async () => {
    current.set(status(run(5)));
    await open('/runs', [run(5), run(4)]);
    await settle();

    expect(TestBed.inject(Router).url).toBe('/runs/5');
    expect(element().querySelector('h2')?.textContent).toMatch(/^Freitag, 16\. Okt\./);
  });

  it('shows the empty state without runs', async () => {
    current.set(status(null));
    await navigate('/runs');
    http.expectOne('/api/runs?page=0&size=20').flush(page([]));
    await settle();

    expect(element().textContent).toContain('Noch keine Suchläufe');
    expect(element().textContent).toContain('Starte oben eine Suche.');
  });

  it('loads more runs', async () => {
    await open('/runs/3', [run(3)], runJobs(), 25);

    (element().querySelector('.more button') as HTMLButtonElement).click();
    await settle();
    http.expectOne('/api/runs?page=0&size=40').flush(page([run(3), run(2)], 25));
    await settle();

    expect(cards().length).toBe(2);
    expect(element().querySelector('.more p')?.textContent).toBe('2 von 25 Suchläufen');
  });

  it('shows the search, the duration, the sources and the job groups', async () => {
    const newJobs = [job(412, 'Java-Entwickler'), job(413, 'Backend-Entwickler')];
    current.set(status(run(3, { newJobCount: 2, goneJobCount: 1 })));
    await open('/runs/3', [run(3, { newJobCount: 2, goneJobCount: 1 })], runJobs({ newJobs, goneJobs: [job(97, 'Alt')] }));

    const text = element().textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Software-Entwickler · 50667 Köln · 25 km');
    expect(text).toContain('1 Min. 12 Sek.');
    expect(element().querySelector('header .number')?.textContent).toBe('Suchlauf 3');
    expect(text).toMatch(/Arbeitsagentur\s*85 Jobs geprüft/);
    expect(text).toContain('2 neue Jobs gefunden');
    expect(text).toContain('1 Job ist nicht mehr online');

    // The new jobs start open, the gone ones closed.
    const headers = [...element().querySelectorAll('app-run-job-group button')];
    expect(headers.map((header) => header.getAttribute('aria-expanded'))).toEqual(['true', 'false']);
    const links = [...element().querySelectorAll('app-run-job-group a')];
    expect(links.map((link) => [...link.children].map((part) => part.textContent).join(' | '))).toEqual([
      '1. | Java-Entwickler | Acme GmbH',
      '2. | Backend-Entwickler | Acme GmbH',
    ]);
    expect(links[0].getAttribute('href')).toBe('/?job=412');

    (headers[1] as HTMLButtonElement).click();
    await settle();
    expect(element().querySelectorAll('app-run-job-group a').length).toBe(3);
  });

  it('keeps a group of more than 10 new jobs closed and says when nothing changed', async () => {
    const newJobs = Array.from({ length: 11 }, (_, index) => job(index + 1, `Job ${index + 1}`));
    current.set(status(run(3, { newJobCount: 11 })));
    await open('/runs/3', [run(3, { newJobCount: 11 }), run(2)], runJobs({ newJobs }));
    expect(element().querySelector('app-run-job-group button')?.getAttribute('aria-expanded')).toBe('false');

    await navigate('/runs/2');
    http.expectOne('/api/runs/2').flush(run(2));
    await settle();
    http.expectOne('/api/runs/2/jobs').flush(runJobs());
    await settle();
    expect(element().querySelector('section[aria-labelledby="run-result"]')?.textContent).toContain('Keine Änderungen');
  });

  it('notes that a canceled run saved nothing', async () => {
    const canceled = run(3, { overallStatus: 'CANCELED', sourceResults: [] });
    current.set(status(canceled));
    await open('/runs/3', [canceled]);
    expect(element().textContent).toContain('Abgebrochen, es wurde nichts gespeichert.');
    expect(element().textContent).not.toContain('Quellen');
  });

  it('shows a failed source with its error and the note that no source answered', async () => {
    const failed = run(4, {
      overallStatus: 'FAILED',
      sourceResults: [
        { sourceConfigId: 1, sourceType: 'ARBEITSAGENTUR', companySlug: null, rawCount: 0, error: 'HTTP 503' },
      ],
    });
    current.set(status(failed));
    await open('/runs/4', [failed]);

    const text = element().textContent!;
    expect(text).toContain('Fehlgeschlagen');
    expect(text).toContain('HTTP 503');
    expect(text).toContain('Keine Quelle hat geantwortet.');
    expect(element().querySelector('button[aria-label="Fehlertext kopieren"]')).not.toBeNull();
  });

  it('shows a running run minimally and switches to its result when it ends', async () => {
    current.set(status(running(4)));
    await open('/runs/4', [running(4), run(3)]);

    const text = element().textContent!;
    expect(text).toContain('Läuft seit');
    expect(text).toContain('Suche läuft… 3/6 Quellen');
    expect(element().querySelector('button.cancel')?.textContent).toContain('Abbrechen');
    expect(text).not.toContain('Dauer');
    expect(cards()[0]).toMatch(/Läuft Suche läuft… 3\/6 Quellen$/);

    current.set(status(run(4, { newJobCount: 1 })));
    await settle();
    http.expectOne('/api/runs?page=0&size=20').flush(page([run(4, { newJobCount: 1 }), run(3)]));
    http.match('/api/runs/4').forEach((request) => request.flush(run(4, { newJobCount: 1 })));
    await settle();
    http.expectOne('/api/runs/4/jobs').flush(runJobs({ newJobs: [job(412, 'Java-Entwickler')] }));
    await settle();

    expect(element().textContent).toContain('Dauer');
    expect(element().textContent).toContain('1 neuer Job gefunden');
  });
});
