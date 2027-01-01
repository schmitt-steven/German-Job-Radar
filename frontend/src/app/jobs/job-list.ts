import {
  Component,
  ChangeDetectionStrategy,
  inject,
  computed,
  linkedSignal,
  signal,
} from '@angular/core';
import { JobService } from './job-service';
import { injectJobView } from './job-view';
import { JobFilter, JobSorting, JobSummary } from './job-types';
import { Page } from '../page';
import {
  rxResource,
  takeUntilDestroyed,
  toObservable,
  toSignal,
} from '@angular/core/rxjs-interop';
import { debounce, filter, map, of, pairwise, timer } from 'rxjs';
import { finishedRun } from '../status/finished-run';
import { StatusService } from '../status/status-service';
import { JobView } from '../status/status-types';
import { EmptyState } from './empty-state';
import { JobCard } from './job-card';
import { JobToolbar } from './job-toolbar';
import { ListScrollBar } from './list-scroll-bar';
import { JobChanges } from './job-changes';
import { SelectedJob } from './selected-job';
import { injectYearsExperience } from './years-experience';

export const QUERY_DEBOUNCE_MS = 300;

const TITLES: Record<JobView, string> = {
  ALL: 'Alle Jobs',
  NEW: 'Neueste Treffer',
  UNSEEN: 'Ungesehen',
  HEARTED: 'Gemerkt',
  APPLIED: 'Beworben',
  OFFERED: 'Zusage',
  REJECTED: 'Absage',
  EXCLUDED: 'Ausgeschlossen',
  OFFLINE: 'Nicht mehr online',
  SORTED_OUT: 'Von KI aussortiert',
};

@Component({
  selector: 'main[app-job-list]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyState, JobCard, JobToolbar, ListScrollBar],
  template: `
    <div class="heading">
      <h1>{{ title() }}</h1>
      @if (jobs.isLoading()) {
        <span
          class="loading spinner spinner-delayed"
          role="img"
          aria-label="Jobs werden geladen"
        ></span>
      }
    </div>
    <app-job-toolbar
      [view]="currentView()"
      [(query)]="query"
      [(company)]="company"
      [(location)]="location"
      [(sort)]="sort"
    />

    @if (jobs.error() && pageNumber() === 0) {
      <p>Jobs konnten nicht geladen werden.</p>
    } @else if (loaded(); as loaded) {
      @if (loaded.jobs.length === 0) {
        @if (isNoNewJobsTextShown()) {
          <app-empty-state
            icon="radar"
            headline="Noch keine neuen Jobs"
            text="Neue Treffer der nächsten Suche erscheinen hier."
          />
        } @else {
          <app-empty-state icon="filter" headline="Kein Signal" text="Nichts passt zu diesen Filtern." />
        }
      } @else {
        <app-list-scroll-bar
          [list]="list"
          [loadedCount]="rows().length"
          [totalCount]="loaded.hasMore ? loaded.total : rows().length"
          [openJobIndex]="openJobIndex()"
        />
        <ul #list [attr.aria-busy]="jobs.isLoading()">
          @for (job of rows(); track job.id) {
            <li
              app-job-card
              [job]="job"
              [isOfflineBadgeShown]="isOfflineBadgeShown()"
              [isSelected]="job.id === selectedJob.id()"
              [yearsExperience]="yearsExperience()"
              [hasSaveFailed]="job.id === changes.failedId() && job.id !== selectedJob.id()"
              (selected)="void selectedJob.select(job)"
              (reactionToggled)="changes.toggleReaction(job, $event)"
            ></li>
          }
        </ul>
      }
      @if (loaded.hasMore) {
        <div class="more">
          @if (jobs.error()) {
            <p role="alert">Weitere Jobs konnten nicht geladen werden.</p>
          }
          <button class="btn-soft" type="button" [disabled]="jobs.isLoading()" (click)="loadMore()">
            Mehr laden
          </button>
          <p>{{ loaded.jobs.length }} von {{ loaded.total }} Jobs</p>
        </div>
      }
    }
  `,
  styles: `
    .heading {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-3);
    }

    @media (min-width: 1220px) {
      .heading {
        padding-top: var(--column-padding);
      }

      /* Fades the cards out at the bottom edge, except at the end of the list. Takes no space, like the scroll bar. */
      :host::after {
        content: '';
        flex: none;
        position: sticky;
        /* Reaches into the list's bottom padding. */
        bottom: calc(-1 * var(--space-8));
        z-index: 2;
        height: var(--space-10);
        margin: calc(-1 * var(--space-10) - var(--space-4)) calc(-1 * var(--tab-reach)) 0
          calc(-1 * var(--column-padding));
        background: linear-gradient(rgba(18, 17, 15, 0), var(--bg-page));
        opacity: 0;
        pointer-events: none;
        animation: fade-out linear both;
        animation-timeline: scroll();
        animation-range: calc(100% - 64px) 100%;
      }
    }

    @keyframes fade-out {
      from {
        opacity: 0.7;
      }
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
  `,
})
export class JobList {
  private readonly jobService = inject(JobService);
  protected readonly selectedJob = inject(SelectedJob);
  protected readonly changes = inject(JobChanges);

  protected readonly yearsExperience = injectYearsExperience();

  readonly currentView = injectJobView();
  readonly title = computed(() => TITLES[this.currentView()]);

  readonly query = signal<string | null>(null);
  readonly company = signal<string | null>(null);
  readonly location = signal<string | null>(null);
  readonly sort = signal<JobSorting>('RELEVANCE');

  readonly isOfflineBadgeShown = computed(() =>
    ['HEARTED', 'APPLIED', 'OFFERED', 'REJECTED'].includes(this.currentView()),
  );

  /** The query once typing paused, so not every keystroke loads the jobs. A cleared one applies at once. */
  private readonly debouncedQuery = toSignal(
    toObservable(this.query).pipe(
      debounce((query) => (query ? timer(QUERY_DEBOUNCE_MS) : of(null))),
    ),
    { initialValue: null },
  );

  private readonly filter = computed<JobFilter>(() => ({
    view: this.currentView(),
    query: this.debouncedQuery(),
    company: this.company(),
    location: this.location(),
    source: [],
    sort: this.sort(),
  }));

  /** Only without filters, otherwise the filters are why the list is empty. */
  readonly isNoNewJobsTextShown = computed(() => {
    const filter = this.filter();
    return filter.view === 'NEW' && !filter.query && !filter.company && !filter.location;
  });

  /** Back to the first page whenever the filter changes. */
  readonly pageNumber = linkedSignal({ source: this.filter, computation: () => 0 });

  readonly jobs = rxResource({
    params: () => ({ filter: this.filter(), page: this.pageNumber() }),
    stream: ({ params }) => this.jobService.getJobs(params.filter, params.page),
  });

  /** The jobs of all loaded pages. Stays while the next page or filter loads, so the list doesn't flash empty. */
  readonly loaded = linkedSignal<Page<JobSummary> | undefined, LoadedJobs | undefined>({
    // value() throws in the error state, hasValue() guards it.
    source: () => (this.jobs.hasValue() ? this.jobs.value() : undefined),
    computation: (page, previous) => {
      if (!page) {
        return previous?.value;
      }
      const shownJobs = page.page.number === 0 ? [] : (previous?.value?.jobs ?? []);
      // The order can shift between pages, so a job may come again.
      const shownIds = new Set(shownJobs.map((job) => job.id));
      return {
        jobs: [...shownJobs, ...page.content.filter((job) => !shownIds.has(job.id))],
        total: page.page.totalElements,
        hasMore: page.page.number + 1 < page.page.totalPages,
      };
    },
  });

  /** The loaded jobs with the changes saved since they were loaded. */
  protected readonly rows = computed(
    () => this.loaded()?.jobs.map((job) => this.changes.apply(job)) ?? [],
  );

  /** -1 if the open job isn't among the loaded ones. */
  protected readonly openJobIndex = computed(() =>
    this.rows().findIndex((job) => job.id === this.selectedJob.id()),
  );

  constructor() {
    // The list was empty before the initial search, so its jobs show at once, without "Anzeigen".
    toObservable(inject(StatusService).status)
      .pipe(
        pairwise(),
        map(([previous, current]) => finishedRun(previous, current)),
        filter((run) => !!run?.isInitialSearch && run.newJobCount > 0),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.reload());
  }

  /** Loads the first page again with the current filter. */
  private reload(): void {
    this.pageNumber.set(0);
    this.jobs.reload();
  }

  loadMore(): void {
    if (this.jobs.error()) {
      this.jobs.reload();
    } else {
      this.pageNumber.update((number) => number + 1);
    }
  }
}

interface LoadedJobs {
  jobs: JobSummary[];
  total: number;
  hasMore: boolean;
}
