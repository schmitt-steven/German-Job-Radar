import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Params, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { JOB_VIEW_PARAM } from './job-view';
import { JobSummary } from './job-types';

/** The query parameter on the jobs page that holds the selected job. */
export const JOB_PARAM = 'job';

/**
 * The job open in the details panel, kept in the URL as `?job=412`. It stays when the sidebar view changes,
 * and other pages can open a job by linking to it.
 */
@Injectable({ providedIn: 'root' })
export class SelectedJob {
  private readonly router = inject(Router);
  private readonly listSummary = signal<JobSummary | null>(null);

  /** The query params of the jobs page as last shown, so a link back keeps its view. */
  private readonly jobsPageParams = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.currentJobsPageParams()),
      filter((params) => params !== null),
    ),
    { initialValue: this.currentJobsPageParams() ?? {} },
  );

  readonly id = computed(() => toJobId(this.jobsPageParams()[JOB_PARAM]));

  /** The list's data of the job, enough for the panel's header before the details arrive. Null when opened by link. */
  readonly summary = computed(() => {
    const summary = this.listSummary();
    return summary && summary.id === this.id() ? summary : null;
  });

  /** Resolves once the URL holds the job. */
  select(summary: JobSummary): Promise<boolean> {
    this.listSummary.set(summary);
    // Replaces the entry, so the back button doesn't step through every job looked at.
    return this.router.navigate(['/'], {
      queryParams: { [JOB_PARAM]: summary.id },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Query params for a link to the jobs page in this view, with the selected job kept. */
  viewParams(viewParams: Params | null): Params {
    const id = this.id();
    return { ...viewParams, ...(id === null ? {} : { [JOB_PARAM]: id }) };
  }

  /** Query params for a link that opens the job in the jobs page's last view. */
  jobParams(jobId: number): Params {
    const view = this.jobsPageParams()[JOB_VIEW_PARAM];
    return { ...(view ? { [JOB_VIEW_PARAM]: view } : {}), [JOB_PARAM]: jobId };
  }

  /** The params while the jobs page (the root) is shown, null on other pages. */
  private currentJobsPageParams(): Params | null {
    const url = this.router.parseUrl(this.router.url);
    return url.root.hasChildren() ? null : url.queryParams;
  }
}

function toJobId(value: unknown): number | null {
  const id = typeof value === 'string' ? Number(value) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}
