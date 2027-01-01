import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { runningRunText } from '../shell/status-line';
import { Run } from '../status/status-types';
import { runChanges } from './run-format';
import { RunTags } from './run-tags';
import { formatRunTime } from './run-time';

/** A run in the runs list: start time and tags, then what it changed. */
@Component({
  selector: 'li[app-run-card]',
  imports: [RouterLink, RunTags],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.selected]': 'isSelected()' },
  template: `
    <span class="top">
      <a class="time" [routerLink]="['/runs', run().id]" [attr.aria-current]="isSelected() ? 'true' : null">{{
        time()
      }}</a>
      <app-run-tags [run]="run()" />
    </span>
    <span class="line">
      @for (part of line(); track $index) {
        @if (!$first) {
          <span class="sep" aria-hidden="true">·</span>
        }
        <span>{{ part }}</span>
      }
    </span>
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-card);
      background: var(--sheen-card) border-box var(--bg-card);
      box-shadow: var(--shadow-card);
      transition:
        background-color 0.18s,
        box-shadow 0.18s;
    }

    :host(:hover) {
      background-color: var(--bg-card-hover);
      box-shadow: var(--shadow-card-hover);
    }

    :host(.selected),
    :host(.selected:hover) {
      background-color: var(--bg-details);
      background-image: linear-gradient(
        90deg,
        rgba(163, 217, 184, 0.13) 0%,
        rgba(163, 217, 184, 0.05) 35%,
        rgba(163, 217, 184, 0) 75%
      );
      background-repeat: no-repeat;
      box-shadow: none;
    }

    /* Joined to the details panel as a tab, like the selected job card. */
    @media (min-width: 1220px) {
      :host(.selected),
      :host(.selected:hover) {
        z-index: 1;
        margin-right: calc(-1 * var(--tab-reach) - 1px);
        padding-right: calc(var(--tab-reach) + 1px + var(--space-4));
        border-radius: var(--radius-card) 0 0 var(--radius-card);
      }

      :host(.selected)::before,
      :host(.selected)::after {
        content: '';
        position: absolute;
        right: 0;
        width: 14px;
        height: 15px;
        background: var(--bg-details);
        mask: no-repeat 0 0 / 100% 100%;
        pointer-events: none;
      }

      :host(.selected)::before {
        bottom: calc(100% - 1px);
        mask-image: var(--mask-corner-above);
      }

      :host(.selected)::after {
        top: calc(100% - 1px);
        mask-image: var(--mask-corner-below);
      }
    }

    .top {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    /* The link covers the whole card, so a click anywhere selects it. */
    .time {
      flex: 1;
      font-weight: 500;
      color: var(--text-strong);
      text-decoration: none;
    }

    .time::first-letter {
      text-transform: uppercase;
    }

    .time::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
    }

    .line {
      color: var(--text-muted);
    }

    .sep {
      margin: 0 var(--space-1);
      color: var(--text-faint);
    }
  `,
})
export class RunCard {
  readonly run = input.required<Run>();
  readonly isSelected = input(false);

  protected readonly time = computed(() => formatRunTime(new Date(this.run().startedAt), new Date()));
  protected readonly line = computed(() => {
    const run = this.run();
    return run.overallStatus === 'RUNNING' ? [runningRunText(run)] : runChanges(run);
  });
}
