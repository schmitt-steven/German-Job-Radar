import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { EMPTY, catchError, filter, map, switchMap } from 'rxjs';
import { StatusService } from '../status/status-service';
import { Run } from '../status/status-types';
import { RunService } from './run-service';
import { formatRunTime } from './run-time';

const RUN_COUNT = 10;

interface RunRow {
  id: number;
  time: string;
  outcome: string;
  isFailed: boolean;
}

@Component({
  selector: 'section[app-recent-runs]',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-labelledby': 'recent-runs-label', '[hidden]': 'rows().length === 0' },
  template: `
    <h2 id="recent-runs-label" class="group-label">Suchläufe</h2>
    <ol>
      @for (row of rows(); track row.id) {
        <li>
          <a
            class="run"
            [routerLink]="['/runs', row.id]"
            routerLinkActive
            [routerLinkActiveOptions]="{ exact: true }"
            ariaCurrentWhenActive="page"
          >
            <span class="time">{{ row.time }}</span>
            <span class="outcome" [class.failed]="row.isFailed">{{ row.outcome }}</span>
          </a>
        </li>
      }
    </ol>
    <a class="all" routerLink="/runs">Alle Suchläufe</a>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    :host([hidden]) {
      display: none;
    }

    ol {
      display: flex;
      flex-direction: column;
      gap: 1px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    a {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      height: 36px;
      padding: 0 var(--space-3) 0 var(--space-6);
      border-radius: 0 var(--radius-control) var(--radius-control) 0;
      text-decoration: none;
      transition: background 0.15s;
    }

    a:hover {
      background: rgba(255, 255, 255, 0.035);
    }

    .time {
      display: inline-block;
      flex: 1;
      font-weight: 500;
      color: var(--text-secondary);
    }

    /* The formatter writes "heute" for the status line, here it starts the row. */
    .time::first-letter {
      text-transform: uppercase;
    }

    .outcome {
      font-size: var(--text-sm);
      color: var(--text-muted);
      white-space: nowrap;
    }

    .outcome.failed {
      color: var(--red-text);
    }

    .run[aria-current] {
      background:
        linear-gradient(to top, rgba(255, 255, 255, 0.02), rgba(255, 255, 255, 0) 65%),
        rgba(255, 255, 255, 0.06);
    }

    .run[aria-current] .time {
      color: var(--text-strong);
    }

    .all {
      font-size: var(--text-sm);
      color: var(--text-dim);
    }

    .all:hover {
      color: var(--text-secondary);
    }
  `,
})
export class RecentRuns {
  private readonly statusService = inject(StatusService);
  private readonly runService = inject(RunService);

  private readonly latestRun = computed(() => this.statusService.status()?.search.run ?? null);
  /** Undefined until the first status, so the history loads once and again for every new run. */
  private readonly latestRunId = computed(() =>
    this.statusService.status() ? (this.latestRun()?.id ?? null) : undefined,
  );

  private readonly history = toSignal(
    toObservable(this.latestRunId).pipe(
      filter((id) => id !== undefined),
      switchMap(() =>
        this.runService.getPage(0, RUN_COUNT).pipe(
          map((page) => page.content),
          // Keeps the last list while the backend is unreachable.
          catchError(() => EMPTY),
        ),
      ),
    ),
    { initialValue: [] },
  );

  readonly rows = computed(() => {
    // The status has the latest run fresh on every poll, the history only from when it loaded.
    const latest = this.latestRun();
    const older = this.history().filter((run) => run.id !== latest?.id);
    const runs = (latest ? [latest, ...older] : older).slice(0, RUN_COUNT);
    const now = new Date();
    return runs.map((run) => toRow(run, now));
  });
}

function toRow(run: Run, now: Date): RunRow {
  return {
    id: run.id,
    time: formatRunTime(new Date(run.startedAt), now),
    outcome: outcomeOf(run),
    isFailed: run.overallStatus === 'FAILED',
  };
}

function outcomeOf(run: Run): string {
  switch (run.overallStatus) {
    case 'RUNNING':
      return 'läuft…';
    case 'FAILED':
      return 'fehlgeschlagen';
    case 'CANCELED':
      return 'abgebrochen';
    case 'SUCCESS':
    case 'PARTIAL':
      return `+${run.newJobCount} ${run.newJobCount === 1 ? 'Job' : 'Jobs'}`;
  }
}
