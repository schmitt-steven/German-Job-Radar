import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StatusService } from '../status/status-service';
import { Run } from '../status/status-types';
import { formatRunTime } from '../runs/run-time';

/** "Letzte Suche:" is muted, the value bright (or red), the detail muted again. */
interface StatusLineContent {
  isError: boolean;
  label: string | null;
  value: string | null;
  detail: string | null;
  /** The run the value opens in the runs view, for a failed or canceled one. */
  runId?: number;
}

@Component({
  selector: 'app-status-line',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status' },
  template: `
    @if (content(); as content) {
      @if (content.label) {
        <span>{{ content.label }}</span>
      }
      @if (content.value) {
        @if (content.runId !== undefined) {
          <a
            class="value"
            [class.error]="content.isError"
            [routerLink]="['/runs', content.runId]"
            >{{ content.value }}</a
          >
        } @else {
          <span class="value" [class.error]="content.isError">{{ content.value }}</span>
        }
      }
      @if (content.detail) {
        <span>{{ content.detail }}</span>
      }
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--space-1-5);
      min-width: 0;
      white-space: nowrap;
      font-size: var(--text-sm);
      color: var(--text-muted);
    }

    .value {
      color: var(--text);
    }

    .value.error {
      color: var(--red-text);
    }

    a.value {
      text-decoration: underline;
      text-decoration-color: var(--line-strong);
      text-underline-offset: 3px;
    }

    a.value:hover {
      text-decoration-color: currentColor;
    }
  `,
})
export class StatusLine {
  private readonly statusService = inject(StatusService);

  readonly content = computed<StatusLineContent | null>(() => {
    const status = this.statusService.status();
    if (!status) {
      return null;
    }
    const run = status.search.run;
    if (!run) {
      return { isError: false, label: 'Noch keine Suche', value: null, detail: null };
    }
    return describeRun(run, new Date());
  });
}

function describeRun(run: Run, now: Date): StatusLineContent {
  switch (run.overallStatus) {
    case 'RUNNING':
      if (run.phase === 'ANALYZING') {
        const detail = run.remainingCount === null ? null : `noch ${run.remainingCount}`;
        return { isError: false, label: null, value: 'Analysiere Jobs…', detail };
      }
      return {
        isError: false,
        label: null,
        value: 'Suche läuft…',
        detail: `${run.finishedSourceCount}/${run.sourceCount} Quellen`,
      };
    case 'FAILED':
      return { isError: true, label: null, value: 'Letzte Suche fehlgeschlagen', detail: null, runId: run.id };
    case 'CANCELED':
      return { isError: false, label: null, value: 'Letzte Suche abgebrochen', detail: null, runId: run.id };
    case 'SUCCESS':
    case 'PARTIAL': {
      const finishedAt = new Date(run.finishedAt ?? run.startedAt);
      return {
        isError: false,
        label: 'Letzte Suche:',
        value: formatRunTime(finishedAt, now),
        detail: failedSourcesText(run.failedSourceCount),
      };
    }
  }
}

/** The step of a running run in one line, "Suche läuft… 3/6 Quellen", as the status line shows it. */
export function runningRunText(run: Run): string {
  const content = describeRun(run, new Date());
  return [content.value, content.detail].filter((part) => part !== null).join(' ');
}

function failedSourcesText(count: number): string | null {
  if (count === 0) {
    return null;
  }
  return count === 1 ? '· 1 Quelle fehlgeschlagen' : `· ${count} Quellen fehlgeschlagen`;
}
