import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  linkedSignal,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { JobStatus } from './job-types';
import { LineTiming, StatusLine, isLineReached, planLineTimings } from './status-line-timing';

interface Step {
  status: JobStatus;
  label: string;
}

// In reading order. Zusage and Absage are the two outcomes after Beworben.
const STEPS: readonly Step[] = [
  { status: 'NOT_APPLIED', label: 'Nicht beworben' },
  { status: 'APPLIED', label: 'Beworben' },
  { status: 'OFFERED', label: 'Zusage' },
  { status: 'REJECTED', label: 'Absage' },
];

/**
 * nicht beworben → beworben, then a fork to Zusage (top) or Absage (bottom).
 * Every line is a faint track with a fill on top, "reached" draws the fill.
 */
@Component({
  selector: 'div[app-status-stepper]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  template: `
    <!-- One button markup for all four steps, stamped out below -->
    <ng-template #stepButton let-step>
      <button
        class="step"
        type="button"
        [class.reached]="isReached(step.status)"
        [class.offered]="step.status === 'OFFERED'"
        [class.rejected]="step.status === 'REJECTED'"
        [attr.aria-pressed]="step.status === status()"
        [disabled]="isDisabled()"
        (click)="statusChange.emit(step.status)"
      >
        <span class="node"></span>
        <span>{{ step.label }}</span>
      </button>
    </ng-template>

    <!-- A fill path of one line, with the timing of the current change. svg: because this
         template sits outside an <svg>, so Angular would make an HTML element otherwise. -->
    <ng-template #fill let-line let-d="d">
      <svg:path
        class="fill"
        pathLength="1"
        [attr.d]="d"
        [class.reached]="isLineReached(line, status())"
        [style.transition-delay.ms]="timing(line).delayMs"
        [style.transition-duration.ms]="timing(line).durationMs"
      />
    </ng-template>

    <div class="side">
      <ng-container [ngTemplateOutlet]="stepButton" [ngTemplateOutletContext]="{ $implicit: start }" />
      <svg #startLine class="line" viewBox="0 0 100 72" preserveAspectRatio="none" aria-hidden="true">
        <g class="tracks"><path [attr.d]="straight" /></g>
        <g class="fills">
          <ng-container [ngTemplateOutlet]="fill" [ngTemplateOutletContext]="{ $implicit: 'start', d: straight }" />
        </g>
      </svg>
    </div>

    <ng-container [ngTemplateOutlet]="stepButton" [ngTemplateOutletContext]="{ $implicit: applied }" />

    <div class="side">
      <!-- Shared by both branches, so it fills on either answer -->
      <svg
        #sharedLine
        class="line into-fork"
        viewBox="0 0 100 72"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <g class="tracks"><path [attr.d]="straight" /></g>
        <g class="fills">
          <ng-container [ngTemplateOutlet]="fill" [ngTemplateOutletContext]="{ $implicit: 'shared', d: straight }" />
        </g>
      </svg>
      <svg class="fork" width="32" height="72" viewBox="0 0 32 72" aria-hidden="true">
        <g class="tracks">
          <path #branch [attr.d]="toOffered" />
          <path [attr.d]="toRejected" />
        </g>
        <g class="fills">
          <ng-container [ngTemplateOutlet]="fill" [ngTemplateOutletContext]="{ $implicit: 'offered', d: toOffered }" />
          <ng-container [ngTemplateOutlet]="fill" [ngTemplateOutletContext]="{ $implicit: 'rejected', d: toRejected }" />
        </g>
      </svg>
      <div class="outcomes">
        @for (outcome of outcomes; track outcome.status) {
          <ng-container
            [ngTemplateOutlet]="stepButton"
            [ngTemplateOutletContext]="{ $implicit: outcome }"
          />
        }
      </div>
    </div>
  `,
  styles: `
    /* Both sides get the same width, so Beworben sits exactly in the middle. */
    :host {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
    }

    .side {
      display: flex;
      align-items: center;
    }

    .outcomes {
      display: flex;
      flex-direction: column;
    }

    .step {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      height: 36px;
      padding: 0 var(--space-1);
      border: 0;
      background: none;
      font-size: var(--text-base);
      color: var(--text-dim);
      cursor: pointer;
    }

    .step:disabled {
      cursor: progress;
    }

    .step.reached {
      color: var(--text-muted);
    }

    .step[aria-pressed='true'] {
      color: var(--text-strong);
    }

    .node {
      width: 12px;
      height: 12px;
      border: 1.5px solid rgba(236, 233, 226, 0.4);
      border-radius: 50%;
      transition:
        background 0.2s,
        border-color 0.2s,
        box-shadow 0.2s;
    }

    .step:hover:enabled .node {
      border-color: rgba(236, 233, 226, 0.6);
    }

    .step.reached .node {
      border-color: var(--text);
      background: var(--text);
    }

    .step[aria-pressed='true'] .node {
      box-shadow: 0 0 0 4px rgba(255, 236, 210, 0.09);
    }

    .step.offered[aria-pressed='true'] {
      color: var(--fit-high);
    }

    .step.offered[aria-pressed='true'] .node {
      border-color: var(--fit-high);
      background: var(--fit-high);
    }

    .step.rejected[aria-pressed='true'] {
      color: var(--red-text);
    }

    .step.rejected[aria-pressed='true'] .node {
      border-color: var(--red);
      background: var(--red);
    }

    /*
     * All lines are SVG strokes at y=36 of a 72px tall box, so every zoom level rounds them alike.
     * A CSS box would snap to device pixels while the strokes don't, and the line would kink.
     */
    .line,
    .fork {
      display: block;
      height: 72px;
      overflow: visible;
      fill: none;
      stroke: rgb(236, 233, 226);
      stroke-width: 1.5;
    }

    /* Straight lines stretch only sideways, which leaves their stroke width alone. */
    .line {
      flex: 1;
      min-width: 16px;
      margin: 0 var(--space-2);
    }

    /* Runs straight into the fork, which carries the line on without a gap. */
    .line.into-fork {
      margin-right: 0;
    }

    /* The fork keeps its size, a stretched curve would get thicker where it turns. */
    .fork {
      flex: none;
      margin-right: var(--space-2);
    }

    /*
     * The transparency sits on the group, not on each path. The two branches lie on top of each
     * other where they start, and two transparent paths there would add up to a brighter spot.
     */
    .tracks {
      opacity: 0.22;
    }

    .fills {
      opacity: 0.55;
    }

    /* pathLength="1" makes a dash of 1 the whole path, the offset hides or shows it. */
    .fill {
      stroke-dasharray: 1;
      stroke-dashoffset: 1;
      transition-property: stroke-dashoffset;
      transition-timing-function: linear;
    }

    .fill.reached {
      stroke-dashoffset: 0;
    }

    /* Beats the inline timings, which are set per change. */
    @media (prefers-reduced-motion: reduce) {
      .fill {
        transition: none !important;
      }
    }
  `,
})
export class StatusStepper {
  readonly status = input.required<JobStatus>();
  /** Another job's status shows at once, only a change of the same job is drawn. */
  readonly jobId = input<number>();
  readonly isDisabled = input(false);
  readonly statusChange = output<JobStatus>();

  protected readonly start = STEPS[0];
  protected readonly applied = STEPS[1];
  protected readonly outcomes = STEPS.slice(2);
  protected readonly isLineReached = isLineReached;

  // Straight across the middle, the SVG stretches it to the free width.
  protected readonly straight = 'M0 36 H100';

  // From the middle on the left to the center of the Zusage row (top) or the Absage row (bottom).
  protected readonly toOffered = 'M0 36 C16 36 16 18 32 18';
  protected readonly toRejected = 'M0 36 C16 36 16 54 32 54';

  private readonly startLine = viewChild<ElementRef<SVGSVGElement>>('startLine');
  private readonly sharedLine = viewChild<ElementRef<SVGSVGElement>>('sharedLine');
  private readonly branch = viewChild<ElementRef<SVGPathElement>>('branch');

  /** Recomputed on every change, with the status before it as the starting point. */
  private readonly timings = linkedSignal<
    { jobId: number | undefined; status: JobStatus },
    Record<StatusLine, LineTiming>
  >({
    source: () => ({ jobId: this.jobId(), status: this.status() }),
    computation: (next, previous) => {
      const isSameJob = previous?.source.jobId === next.jobId;
      const from = isSameJob ? previous?.source.status : undefined;
      return planLineTimings(from, next.status, untracked(() => this.lineLengths()));
    },
  });

  private readonly isApplied = computed(() => this.status() !== 'NOT_APPLIED');

  protected timing(line: StatusLine): LineTiming {
    return this.timings()[line];
  }

  /** A step on the way to the current status. Only the chosen outcome counts, not the other one. */
  protected isReached(step: JobStatus): boolean {
    switch (step) {
      case 'NOT_APPLIED':
        return true;
      case 'APPLIED':
        return this.isApplied();
      default:
        return step === this.status();
    }
  }

  /** The drawn lengths in px, the straight lines change with the panel width. */
  private lineLengths(): Record<StatusLine, number> {
    // jsdom in the tests has no getTotalLength
    const branch = this.branch()?.nativeElement;
    const branchLength = typeof branch?.getTotalLength === 'function' ? branch.getTotalLength() : 0;
    return {
      start: this.startLine()?.nativeElement.getBoundingClientRect().width ?? 0,
      shared: this.sharedLine()?.nativeElement.getBoundingClientRect().width ?? 0,
      offered: branchLength,
      rejected: branchLength,
    };
  }
}
