import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { Icon } from '../icons/icon';
import { runningRunText } from '../shell/status-line';
import { StatusService } from '../status/status-service';
import { Run, SourceResult } from '../status/status-types';
import {
  formatDuration,
  formatElapsed,
  formatRunHeading,
  runSearchParts,
  isFailedWithoutResults,
  sourceName,
} from './run-format';
import { RunJob, RunService } from './run-service';
import { RunJobGroup } from './run-job-group';
import { RunTags } from './run-tags';

/** Up to this many new jobs their group starts open. */
const OPEN_NEW_JOBS_UP_TO = 10;

interface JobGroup {
  kind: 'new' | 'gone';
  label: string;
  jobs: RunJob[];
  isInitiallyOpen: boolean;
}

/** The selected run in the details panel: finished with its results, or the minimal running state. */
@Component({
  selector: 'app-run-details',
  imports: [Icon, RunJobGroup, RunTags],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <div class="title-row">
        <h2>{{ heading() }}</h2>
        <app-run-tags [run]="run()" />
      </div>
      <p class="number">Suchlauf {{ run().id }}</p>
    </header>

    @if (search(); as search) {
      <section aria-labelledby="run-search">
        <h3 id="run-search">Suche</h3>
        <p class="plain">
          @for (part of search; track $index) {
            @if (!$first) {
              <span class="dot" aria-hidden="true">·</span>
            }
            {{ part }}
          }
        </p>
      </section>
    }

    @if (run().overallStatus === 'RUNNING') {
      <section class="running" aria-label="Fortschritt">
        <p class="plain">Läuft seit {{ elapsed() }}</p>
        <p class="muted" role="status">{{ runningText() }}</p>
        <button
          type="button"
          class="btn-soft cancel"
          [disabled]="isCanceling()"
          (click)="cancel()"
        >
          <app-icon name="stop-filled-alt" />
          {{ isCanceling() ? 'Wird abgebrochen…' : 'Abbrechen' }}
        </button>
      </section>
    } @else {
      <section aria-labelledby="run-duration">
        <h3 id="run-duration">Dauer</h3>
        <p class="plain">{{ duration() }}</p>
      </section>

      <section aria-labelledby="run-result" [attr.aria-busy]="jobs.isLoading()">
        <h3 id="run-result">Ergebnis</h3>
        @if (run().overallStatus === 'CANCELED') {
          <p class="note">Abgebrochen, es wurde nichts gespeichert.</p>
        } @else if (isFailedWithoutResults()) {
          <p class="note">
            Die Suche ist unerwartet abgebrochen, es wurde nichts gespeichert. Details im Log.
          </p>
        } @else if (jobs.error()) {
          <p role="alert">
            Jobs konnten nicht geladen werden <span class="dot">·</span>
            <button class="link" type="button" (click)="jobs.reload()">Erneut versuchen</button>
          </p>
        } @else if (jobs.hasValue()) {
          @if (groups().length > 0) {
            <div class="groups">
              @for (group of groups(); track run().id + group.kind) {
                <app-run-job-group
                  [label]="group.label"
                  [jobs]="group.jobs"
                  [isInitiallyOpen]="group.isInitiallyOpen"
                />
              }
            </div>
          } @else {
            <p class="plain">Keine Änderungen</p>
          }
          @if (run().isInitialSearch) {
            <p class="note">Erste Suche: die gefundenen Jobs zählen nicht als neu.</p>
          }
        } @else {
          <p class="loading" role="status">
            <span class="spinner spinner-delayed" aria-hidden="true"></span>
          </p>
        }
      </section>

      @if (run().sourceResults.length > 0) {
        <section aria-labelledby="run-sources">
          <h3 id="run-sources">Quellen</h3>
          <ul class="rows">
            @for (result of run().sourceResults; track result.sourceConfigId) {
              <li>
                <span class="name">{{ sourceName(result) }}</span>
                @if (result.error; as error) {
                  <span class="value failed">Fehlgeschlagen</span>
                  <span class="error">
                    <code>{{ error }}</code>
                    <button
                      type="button"
                      class="icon-btn copy"
                      [attr.aria-label]="copiedId() === result.sourceConfigId ? 'Kopiert' : 'Fehlertext kopieren'"
                      [title]="copiedId() === result.sourceConfigId ? 'Kopiert' : 'Fehlertext kopieren'"
                      (click)="copy(result)"
                    >
                      <app-icon name="copy" [size]="16" />
                    </button>
                  </span>
                } @else {
                  <span class="value">{{ checkedText(result) }}</span>
                }
              </li>
            }
          </ul>
          @if (run().overallStatus === 'FAILED') {
            <p class="note">Keine Quelle hat geantwortet.</p>
          }
        </section>
      }
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-8);
    }

    header {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    .title-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
    }

    .number {
      font-size: var(--text-sm);
      color: var(--text-dim);
    }

    h2 {
      font-size: var(--text-4xl);
      line-height: 1.15;
      letter-spacing: -0.01em;
    }

    section {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    h3 {
      font-size: var(--text-2xl);
      line-height: 1.2;
    }

    p {
      margin: 0;
    }

    /* The values read like the posting's text. */
    .plain {
      font-size: var(--text-md);
      color: var(--text-secondary);
    }

    .muted {
      color: var(--text-dim);
    }

    .note {
      font-size: var(--text-sm);
      color: var(--text-dim);
    }

    .running {
      gap: var(--space-1);
    }

    .cancel {
      align-self: flex-start;
      display: flex;
      align-items: center;
      gap: var(--space-2);
      height: 36px;
      margin-top: var(--space-4);
      padding: 0 var(--space-4) 0 var(--space-3);
      border-radius: var(--radius-button);
    }

    .groups {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    .rows {
      margin: 0;
      padding: 0;
      list-style: none;
      border-top: 1px solid var(--line);
    }

    .rows li {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-1) var(--space-3);
      padding: var(--space-2) 0;
      border-bottom: 1px solid var(--line);
    }

    .name {
      color: var(--text-secondary-alt);
    }

    .value {
      margin-left: auto;
      color: var(--text-muted);
    }

    .value.failed {
      color: var(--red-text);
    }

    .error {
      flex-basis: 100%;
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    code {
      min-width: 0;
      overflow-wrap: anywhere;
      font-size: var(--text-sm);
      color: var(--text-dim);
    }

    .copy {
      flex: none;
    }

    .dot {
      padding-inline: var(--space-2);
    }

    .link {
      padding: 0;
      border: 0;
      background: none;
      text-decoration: underline;
      cursor: pointer;
    }

    .loading {
      min-height: 20px;
    }
  `,
})
export class RunDetails {
  private readonly runService = inject(RunService);
  private readonly statusService = inject(StatusService);

  readonly run = input.required<Run>();

  /** The clock for "Läuft seit", ticking only while the run is running. */
  private readonly now = signal(Date.now());
  protected readonly isCanceling = signal(false);
  protected readonly copiedId = signal<number | null>(null);

  protected readonly heading = computed(() =>
    formatRunHeading(new Date(this.run().startedAt), new Date()),
  );
  protected readonly search = computed(() => runSearchParts(this.run()));
  protected readonly runningText = computed(() => runningRunText(this.run()));
  protected readonly elapsed = computed(() =>
    formatElapsed(this.now() - new Date(this.run().startedAt).getTime()),
  );
  protected readonly duration = computed(() => {
    const run = this.run();
    const end = run.finishedAt ? new Date(run.finishedAt).getTime() : this.now();
    return formatDuration(end - new Date(run.startedAt).getTime());
  });
  protected readonly isFailedWithoutResults = computed(() => isFailedWithoutResults(this.run()));

  private readonly runKey = computed(() => ({ id: this.run().id, status: this.run().overallStatus }), {
    equal: (a, b) => a.id === b.id && a.status === b.status,
  });

  /** Loaded again when the run ends, since nothing is saved before. Not on every poll of a running run. */
  protected readonly jobs = rxResource({
    params: () => this.runKey(),
    stream: ({ params }) =>
      params.status === 'RUNNING' || params.status === 'CANCELED'
        ? of({ newJobs: [], sortedOutJobs: [], goneJobs: [] })
        : this.runService.getRunJobs(params.id),
  });

  protected readonly groups = computed<JobGroup[]>(() => {
    if (!this.jobs.hasValue()) {
      return [];
    }
    const { newJobs, goneJobs } = this.jobs.value();
    const run = this.run();
    const groups: JobGroup[] = [];
    if (newJobs.length > 0) {
      groups.push({
        kind: 'new',
        label: newJobsLabel(newJobs.length, run.isInitialSearch),
        jobs: newJobs,
        isInitiallyOpen: newJobs.length <= OPEN_NEW_JOBS_UP_TO,
      });
    }
    if (goneJobs.length > 0) {
      groups.push({
        kind: 'gone',
        label: goneJobs.length === 1 ? 'Job ist nicht mehr online' : 'Jobs sind nicht mehr online',
        jobs: goneJobs,
        isInitiallyOpen: false,
      });
    }
    return groups;
  });

  constructor() {
    effect((onCleanup) => {
      if (this.run().overallStatus !== 'RUNNING') {
        return;
      }
      this.now.set(Date.now());
      const timer = setInterval(() => this.now.set(Date.now()), 1000);
      onCleanup(() => clearInterval(timer));
    });
    // A new run selected starts without a cancel in flight.
    effect(() => {
      this.run().id;
      this.isCanceling.set(false);
    });
  }

  protected sourceName(result: SourceResult): string {
    return sourceName(result);
  }

  protected checkedText(result: SourceResult): string {
    return `${result.rawCount} ${result.rawCount === 1 ? 'Job' : 'Jobs'} geprüft`;
  }

  protected cancel(): void {
    this.isCanceling.set(true);
    this.runService.cancel(this.run().id).subscribe({
      next: () => this.statusService.refresh(),
      error: () => {
        this.isCanceling.set(false);
        this.statusService.refresh();
      },
    });
  }

  protected copy(result: SourceResult): void {
    if (!result.error) {
      return;
    }
    void navigator.clipboard?.writeText(result.error).then(() => {
      this.copiedId.set(result.sourceConfigId);
      setTimeout(() => this.copiedId.set(null), 2000);
    });
  }
}

/** The count leads in the header, so the label is the rest of the sentence. */
function newJobsLabel(count: number, isInitialSearch: boolean): string {
  if (isInitialSearch) {
    return count === 1 ? 'Job gefunden' : 'Jobs gefunden';
  }
  return count === 1 ? 'neuer Job gefunden' : 'neue Jobs gefunden';
}
