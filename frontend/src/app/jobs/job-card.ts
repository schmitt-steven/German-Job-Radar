import { Component, ChangeDetectionStrategy, input, computed, output } from '@angular/core';
import { JobStatus, JobSummary, Reaction } from './job-types';
import { Icon } from '../icons/icon';
import { JOB_KIND_LABELS, formatLocation, formatPublishedAt } from './job-format';
import { cardFacts } from './job-facts';

interface StatusTag {
  label: string;
  kind: 'applied' | 'offered' | 'rejected';
}

const STATUS_TAGS: Record<JobStatus, StatusTag | null> = {
  NOT_APPLIED: null,
  APPLIED: { label: 'Beworben', kind: 'applied' },
  OFFERED: { label: 'Zusage', kind: 'offered' },
  REJECTED: { label: 'Absage', kind: 'rejected' },
};

@Component({
  selector: 'li[app-job-card]',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.dimmed]': '!job().isOnline || job().reaction === "EXCLUDED"',
    '[class.selected]': 'isSelected()',
    '(click)': 'selected.emit()',
  },
  template: `
    <div class="content">
      <span class="title-row">
        <button class="title" type="button" [attr.aria-current]="isSelected() ? 'true' : null">
          {{ job().title }}
        </button>
        @if (job().isNew) {
          <span class="badge badge-new">NEU</span>
        }
        @if (statusTag(); as status) {
          <span class="badge badge-tag" [class]="'status-' + status.kind">{{ status.label }}</span>
        }
        @for (kind of job().jobKinds; track kind) {
          <span class="badge badge-neutral">{{ jobKindLabels[kind] }}</span>
        }
        @if (job().isTemporaryAgencyWork) {
          <span
            class="badge badge-neutral"
            title="Arbeitnehmerüberlassung: Du wirst bei der Zeitarbeitsfirma angestellt und an einen Kunden verliehen."
            >Zeitarbeit</span
          >
        }
        @if (isOfflineBadgeShown() && !job().isOnline) {
          <span class="badge-outline">Nicht mehr online</span>
        }
      </span>
      <span class="meta">
        <span class="item"><app-icon name="building" [size]="16" /><span>{{ job().company }}</span></span>
        <span class="item"><app-icon name="location" [size]="16" /><span>{{ locationLabel() }}</span></span>
        @if (dateLabel(); as date) {
          <span class="item"><app-icon name="calendar" [size]="16" /><span>{{ date }}</span></span>
        }
      </span>
      @if (facts().length > 0) {
        <span class="meta facts">
          @for (fact of facts(); track $index) {
            <span class="item" [class.conflict]="fact.conflictReason" [attr.title]="fact.conflictReason">
              <app-icon [name]="fact.icon" [size]="16" />
              <span>{{ fact.label }}</span>
              @if (fact.conflictReason; as reason) {
                <span class="screen-reader-only">({{ reason }})</span>
              }
            </span>
          }
        </span>
      }
      @if (hasSaveFailed()) {
        <span class="error" role="alert">Speichern fehlgeschlagen. Bitte noch einmal versuchen.</span>
      }
    </div>
    <!-- Reacting to a job doesn't open it. -->
    <div class="reactions" (click)="$event.stopPropagation()">
      <button
        class="icon-btn heart"
        type="button"
        title="Merken"
        [attr.aria-label]="'Merken: ' + job().title"
        [attr.aria-pressed]="job().reaction === 'HEARTED'"
        (click)="reactionToggled.emit('HEARTED')"
      >
        <app-icon [name]="job().reaction === 'HEARTED' ? 'favorite-filled' : 'favorite'" [size]="18" />
      </button>
      <button
        class="icon-btn exclude"
        type="button"
        title="Ausschließen"
        [attr.aria-label]="'Ausschließen: ' + job().title"
        [attr.aria-pressed]="job().reaction === 'EXCLUDED'"
        (click)="reactionToggled.emit('EXCLUDED')"
      >
        <app-icon [name]="job().reaction === 'EXCLUDED' ? 'close-filled' : 'close-outline'" [size]="18" />
      </button>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      gap: var(--space-2);
      padding: var(--space-3) var(--space-2) var(--space-3) var(--space-4);
      border: 1px solid transparent;
      border-radius: var(--radius-card);
      background: var(--sheen-card) border-box var(--bg-card);
      box-shadow: var(--shadow-card);
      transition:
        background-color 0.18s,
        transform 0.18s,
        box-shadow 0.18s;
    }

    :host(:hover) {
      background-color: var(--bg-card-hover);
      transform: translateY(-1px);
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
      background-origin: border-box;
      background-repeat: no-repeat;
      transform: none;
      box-shadow: none;
    }

    :host(.dimmed) {
      opacity: 0.7;
    }

    :host(.dimmed.selected) {
      opacity: 1;
    }

    /*
     * With the columns side by side the selected card reaches over the gap into the details,
     * and two inverse corners join it to the panel, see --tab-reach.
     */
    @media (min-width: 1220px) {
      :host(.selected),
      :host(.selected:hover) {
        position: relative;
        z-index: 1;
        /* One pixel more than the gap, so no seam shows where card and panel meet. */
        margin-right: calc(-1 * var(--tab-reach) - 1px);
        padding-right: calc(var(--tab-reach) + 1px + var(--space-2));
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

      /* Each corner overlaps the card by 1px, so no hairline shows between them when zoomed. */
      :host(.selected)::before {
        bottom: calc(100% - 1px);
        mask-image: var(--mask-corner-above);
      }

      :host(.selected)::after {
        top: calc(100% - 1px);
        mask-image: var(--mask-corner-below);
      }
    }

    .content {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    .error {
      font-size: var(--text-sm);
      color: var(--red-text);
    }

    .reactions {
      flex: none;
      display: flex;
      flex-direction: column;
      /* Spreads the buttons with the card's height, which depends on its number of lines. */
      justify-content: space-evenly;
      /* Reaches into the card's padding, so the text and the padding set the card's height. */
      margin-block: calc(-1 * var(--space-2));
      padding-left: var(--space-1);
      border-left: 1px solid;
      /* Fades out at both ends. */
      border-image: linear-gradient(transparent, var(--line-faint) 30% 70%, transparent) 1;
    }

    .reactions button {
      width: 28px;
      height: 28px;
      border-radius: calc(var(--radius-card) - var(--space-2));
    }

    .reactions .heart[aria-pressed='true'] {
      color: var(--text);
    }

    .reactions .exclude[aria-pressed='true'] {
      color: var(--red);
    }

    .title-row {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-width: 0;
      /* On top of the content gap, sets the title apart from the lines below. */
      margin-bottom: var(--space-1);
    }

    .title {
      min-width: 0;
      padding: 0;
      border: 0;
      background: none;
      text-align: left;
      cursor: pointer;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--text-lg);
      font-weight: 500;
      line-height: 1.25;
      color: var(--text-strong);
    }

    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-1) var(--space-3);
      font-size: var(--text-sm);
      color: var(--text-muted);
    }

    .item {
      display: inline-flex;
      align-items: baseline;
      gap: var(--space-1);
    }

    .item app-icon {
      color: var(--text-dim);
      /* Stands on the baseline like the letters. The nudge makes up for the empty edge inside the icons. */
      position: relative;
      top: var(--space-0-5);
      /* Taller than the letters, this keeps it from stretching the line. */
      margin-top: calc(-1 * var(--space-1));
    }

    /* A step brighter than the line above, the facts matter more when scanning the list. */
    .facts {
      color: var(--text-secondary);
    }

    .conflict,
    .conflict app-icon {
      color: var(--red-text);
    }

    .conflict {
      /* Holds the hidden reason, so it doesn't stretch the scroll area. */
      position: relative;
    }

    .screen-reader-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .badge {
      flex: none;
      display: inline-flex;
      align-items: center;
      height: 17px;
      padding: 1px 5px 0 6px;
      border-radius: var(--radius-badge);
      font-size: var(--text-2xs);
      font-weight: 600;
      line-height: 1;
      letter-spacing: 0.1em;
      white-space: nowrap;
    }

    .badge-new {
      background: var(--text);
      color: var(--bg-page);
    }

    /* Lowercase text needs a larger size and no tracking to stay legible at this height. */
    .badge-neutral,
    .badge-tag {
      padding: 0 var(--space-1-5);
      background: rgba(255, 255, 255, 0.1);
      font-size: var(--text-xs);
      font-weight: 500;
      letter-spacing: normal;
      color: var(--text-secondary);
    }

    /* The outcomes are solid, so they stand out from the neutral Beworben. */
    .status-offered,
    .status-rejected {
      font-weight: 600;
      color: var(--bg-page);
    }

    .status-offered {
      background: var(--fit-high);
    }

    .status-rejected {
      background: var(--red);
    }

    .badge-outline {
      flex: none;
      display: inline-flex;
      align-items: center;
      height: 18px;
      padding: 0 var(--space-1-5);
      border: 1px solid var(--line-strong);
      border-radius: var(--radius-badge);
      font-size: var(--text-xs);
      font-weight: 500;
      line-height: 1;
      color: var(--text-muted);
      white-space: nowrap;
    }

    @media (prefers-reduced-motion: reduce) {
      :host,
      :host(:hover) {
        transition: none;
        transform: none;
      }
    }
  `,
})
export class JobCard {
  readonly job = input.required<JobSummary>();
  readonly isOfflineBadgeShown = input(false);
  readonly isSelected = input(false);
  readonly hasSaveFailed = input(false);
  /** From the profile, null if unknown. */
  readonly yearsExperience = input<number | null>(null);
  readonly selected = output<void>();
  readonly reactionToggled = output<Reaction>();

  protected readonly jobKindLabels = JOB_KIND_LABELS;

  readonly statusTag = computed(() => STATUS_TAGS[this.job().status]);
  readonly facts = computed(() => cardFacts(this.job().facts, this.yearsExperience()));
  readonly locationLabel = computed(() => formatLocation(this.job()));

  readonly dateLabel = computed(() => {
    const publishedAt = this.job().publishedAt;
    return publishedAt ? formatPublishedAt(publishedAt, new Date()) : null;
  });
}
