import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map, of } from 'rxjs';
import { EmptyState } from '../jobs/empty-state';
import { Page } from '../page';
import { StatusService } from '../status/status-service';
import { Run } from '../status/status-types';
import { RunCard } from './run-card';
import { RunDetails } from './run-details';
import { RunService } from './run-service';

const PAGE_SIZE = 20;

/** Every run in the middle column, the selected one in the details panel. Routes /runs and /runs/:id. */
@Component({
  selector: 'app-runs-page',
  imports: [EmptyState, RunCard, RunDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="list no-scrollbar">
      <div class="heading">
        <h1>Suchläufe</h1>
        @if (runsPage.isLoading()) {
          <span class="spinner spinner-delayed" role="img" aria-label="Suchläufe werden geladen"></span>
        }
      </div>
      @if (runsPage.error() && !loaded()) {
        <p>Suchläufe konnten nicht geladen werden.</p>
      } @else if (loaded(); as loaded) {
        @if (rows().length === 0) {
          <app-empty-state icon="search" headline="Noch keine Suchläufe" text="Starte oben eine Suche." />
        } @else {
          <ul>
            @for (run of rows(); track run.id) {
              <li app-run-card [run]="run" [isSelected]="run.id === selectedId()"></li>
            }
          </ul>
          @if (loaded.page.totalPages > 1) {
            <div class="more">
              @if (runsPage.error()) {
                <p role="alert">Weitere Suchläufe konnten nicht geladen werden.</p>
              }
              <button class="btn-soft" type="button" [disabled]="runsPage.isLoading()" (click)="loadMore()">
                Mehr laden
              </button>
              <p>{{ loaded.content.length }} von {{ loaded.page.totalElements }} Suchläufen</p>
            </div>
          }
        }
      }
    </main>
    <section class="details pinned-column no-scrollbar" aria-label="Details">
      @if (selectedRun(); as run) {
        <app-run-details [run]="run" />
      } @else if (selected.error()) {
        <app-empty-state icon="search" headline="Suchlauf nicht gefunden" text="Wähle einen Suchlauf aus der Liste." />
      }
    </section>
  `,
  styles: `
    :host {
      display: contents;
    }

    .list {
      flex: 999 1 var(--list-column-basis);
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
      padding: var(--column-padding) var(--column-padding) var(--space-8);
    }

    @media (min-width: 1220px) {
      .list {
        overflow-y: auto;
        overscroll-behavior: none;
        margin-right: calc(-1 * var(--columns-gap) - 1px);
        padding-right: calc(var(--column-padding) + var(--columns-gap) + 1px);
      }
    }

    .heading {
      display: flex;
      align-items: baseline;
      gap: var(--space-3);
    }

    h1 {
      font-size: var(--text-3xl);
      line-height: 1.15;
    }

    ul {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    p {
      margin: 0;
      color: var(--text-muted);
    }

    .more {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-2);
      margin-top: var(--space-2);
    }

    .more button {
      height: 40px;
      padding: 0 var(--space-5);
      border-radius: var(--radius-button);
      color: var(--text-secondary);
    }

    .more p {
      font-size: var(--text-sm);
      color: var(--text-dim);
    }

    .details {
      flex: 999 1 var(--details-column-basis);
      display: flex;
      flex-direction: column;
      padding: var(--panel-padding) var(--panel-padding) var(--space-10);
      border-radius: var(--radius-panel) 0 0 var(--radius-panel);
      background: var(--bg-details);
    }
  `,
})
export class RunsPage {
  private readonly runService = inject(RunService);
  private readonly statusService = inject(StatusService);
  private readonly router = inject(Router);

  protected readonly selectedId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => toRunId(params.get('id')))),
    { initialValue: null },
  );

  private readonly latestRun = computed(() => this.statusService.status()?.search.run ?? null);
  /** Changes when a run starts or ends, so the list loads again then. */
  private readonly latestRunKey = computed(() => {
    const latest = this.latestRun();
    return latest ? `${latest.id}:${latest.overallStatus}` : null;
  });

  /** "Mehr laden" grows the one page, so a reload after a run keeps every run shown. */
  private readonly pageCount = signal(1);

  protected readonly runsPage = rxResource({
    params: () => ({ size: this.pageCount() * PAGE_SIZE, latest: this.latestRunKey() }),
    stream: ({ params }) => this.runService.getPage(0, params.size),
  });

  /** The last loaded page, kept while the next one loads so the list doesn't flash empty. */
  protected readonly loaded = linkedSignal<Page<Run> | undefined, Page<Run> | undefined>({
    source: () => (this.runsPage.hasValue() ? this.runsPage.value() : undefined),
    computation: (page, previous) => page ?? previous?.value,
  });

  /** The runs with the latest one fresh from the status, which has its progress on every poll. */
  protected readonly rows = computed(() => {
    const runs = this.loaded()?.content ?? [];
    const latest = this.latestRun();
    if (!latest) {
      return runs;
    }
    return runs.some((run) => run.id === latest.id)
      ? runs.map((run) => (run.id === latest.id ? latest : run))
      : [latest, ...runs];
  });

  protected readonly selected = rxResource({
    params: () => ({ id: this.selectedId() ?? undefined, latest: this.latestRunKey() }),
    stream: ({ params }) => (params.id === undefined ? of(null) : this.runService.getRun(params.id)),
  });

  /** The latest run from the status, so a running one shows its step and switches to its result in place. */
  protected readonly selectedRun = computed(() => {
    const id = this.selectedId();
    if (id === null) {
      return null;
    }
    const latest = this.latestRun();
    if (latest?.id === id) {
      return latest;
    }
    const loaded = this.selected.hasValue() ? this.selected.value() : null;
    return loaded?.id === id ? loaded : (this.rows().find((run) => run.id === id) ?? null);
  });

  constructor() {
    // /runs selects the newest run, through the URL so the sidebar marks it too.
    effect(() => {
      const newest = this.rows()[0];
      if (this.selectedId() === null && newest) {
        void this.router.navigate(['/runs', newest.id], { replaceUrl: true });
      }
    });
  }

  protected loadMore(): void {
    if (this.runsPage.error()) {
      this.runsPage.reload();
    } else {
      this.pageCount.update((count) => count + 1);
    }
  }
}

function toRunId(value: string | null): number | null {
  const id = Number(value);
  return value !== null && Number.isInteger(id) && id > 0 ? id : null;
}
