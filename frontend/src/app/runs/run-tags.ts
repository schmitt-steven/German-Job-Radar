import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Run } from '../status/status-types';
import { runTags } from './run-format';

/** The status tag of a run, with "Erste Suche" before it for an initial search. */
@Component({
  selector: 'app-run-tags',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (tag of tags(); track tag.label) {
      <span class="tag" [class]="tag.kind">
        @if (tag.kind === 'live') {
          <span class="dot" aria-hidden="true"></span>
        }
        {{ tag.label }}
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--space-1-5);
    }

    .tag {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1-5);
      height: 24px;
      padding: 0 var(--space-2);
      border-radius: var(--radius-chip);
      font-size: var(--text-sm);
      font-weight: 500;
      white-space: nowrap;
      background: rgba(255, 255, 255, 0.06);
      color: var(--text-muted);
    }

    .tag.ok,
    .tag.live {
      background: rgba(163, 217, 184, 0.1);
      color: var(--fit-high);
    }

    .tag.warn {
      background: rgba(229, 115, 111, 0.1);
      color: var(--red-text);
    }

    .tag.fail {
      background: rgba(229, 115, 111, 0.16);
      color: var(--red-text);
    }

    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--fit-high);
      animation: pulse 1.4s ease-in-out infinite;
    }

    @keyframes pulse {
      50% {
        opacity: 0.3;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .dot {
        animation: none;
      }
    }
  `,
})
export class RunTags {
  readonly run = input.required<Run>();
  protected readonly tags = computed(() => runTags(this.run()));
}
