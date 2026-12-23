import { ChangeDetectionStrategy, Component, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icons/icon';
import { SelectedJob } from '../jobs/selected-job';
import { RunJob } from './run-service';

let nextGroupId = 0;

/** A group of a run's jobs that folds open and shut, its open list scrolls on its own. */
@Component({
  selector: 'app-run-job-group',
  imports: [Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="header"
      [attr.aria-expanded]="isOpen()"
      [attr.aria-controls]="listId"
      (click)="isOpen.set(!isOpen())"
    >
      <span class="name"
        ><span class="count">{{ jobs().length }}</span> {{ label() }}</span
      >
      <app-icon class="chevron" name="chevron-down" [size]="16" />
    </button>
    @if (isOpen()) {
      <ol class="jobs" [id]="listId" tabindex="-1">
        @for (job of jobs(); track job.jobId; let index = $index) {
          <li>
            <a routerLink="/" [queryParams]="selectedJob.jobParams(job.jobId)">
              <span class="number">{{ index + 1 }}.</span>
              <span class="title">{{ job.title }}</span>
              @if (job.company) {
                <span class="company" [title]="job.company">{{ job.company }}</span>
              }
            </a>
          </li>
        }
      </ol>
    }
  `,
  styles: `
    :host {
      display: block;
      border-radius: var(--radius-card);
      background: rgba(255, 255, 255, 0.025);
    }

    .header {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      width: 100%;
      padding: var(--space-3) var(--space-4);
      border: 0;
      border-radius: var(--radius-card);
      background: none;
      text-align: left;
      cursor: pointer;
      transition: background 0.15s;
    }

    .header:hover {
      background: rgba(255, 255, 255, 0.04);
    }

    .name {
      flex: 1;
      font-weight: 500;
      color: var(--text);
    }

    .count {
      margin-right: var(--space-1);
      font-family: var(--font-display);
      font-size: var(--text-2xl);
      font-weight: 400;
      line-height: 1;
      color: var(--text-strong);
    }

    .chevron {
      color: var(--text-dim);
      transition: transform 0.15s;
    }

    [aria-expanded='true'] .chevron {
      transform: rotate(180deg);
    }

    /* About 10 rows high, scrolling past its end doesn't move the details panel. */
    .jobs {
      max-height: 360px;
      margin: 0;
      padding: 0 var(--space-1) var(--space-2);
      overflow-y: auto;
      overscroll-behavior: contain;
      list-style: none;
      scrollbar-width: thin;
      scrollbar-color: var(--line-strong) transparent;
    }

    a {
      display: flex;
      align-items: baseline;
      gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-control);
      color: var(--text-secondary-alt);
      text-decoration: none;
    }

    a:hover {
      background: rgba(255, 255, 255, 0.04);
      color: var(--text-strong);
    }

    .number {
      flex: none;
      min-width: 3ch;
      color: var(--text-dim);
      font-variant-numeric: tabular-nums;
    }

    .title {
      flex: 1;
      min-width: 0;
    }

    /* One line, cut short when long, so the titles keep the width. */
    .company {
      flex: 0 1 auto;
      max-width: 40%;
      padding-left: var(--space-3);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--text-sm);
      color: var(--text-dim);
    }

    @media (prefers-reduced-motion: reduce) {
      .chevron {
        transition: none;
      }
    }
  `,
})
export class RunJobGroup {
  protected readonly selectedJob = inject(SelectedJob);

  readonly label = input.required<string>();
  readonly jobs = input.required<RunJob[]>();
  readonly isInitiallyOpen = input(false);

  protected readonly listId = `run-job-group-${nextGroupId++}`;
  protected readonly isOpen = linkedSignal(() => this.isInitiallyOpen());
}
