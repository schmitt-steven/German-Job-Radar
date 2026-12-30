import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../icons/icon';
import { OverviewChip, OverviewGroup } from './overview-groups';
import { Highlight, Tone } from './text-highlight';

/** With more, the last one is "+n" and opens the rest. */
const MAX_CHIPS = 10;

/** The panel "Überblick": what the posting says about the job, as chips that show their place in the text. */
@Component({
  selector: 'section[app-job-overview]',
  imports: [Icon, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-labelledby': 'overview-title',
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    <ng-template #chipTemplate let-chip let-tone="tone" let-more="more">
      @if (chip.highlight) {
        <button
          class="chip"
          type="button"
          [title]="chip.tooltip"
          [attr.aria-pressed]="isPicked(chip, tone)"
          (click)="toggle(chip, tone, more)"
        >
          <ng-container *ngTemplateOutlet="content; context: { $implicit: chip }" />
        </button>
      } @else {
        <span class="chip" [title]="chip.tooltip">
          <ng-container *ngTemplateOutlet="content; context: { $implicit: chip }" />
        </span>
      }
    </ng-template>

    <ng-template #content let-chip>
      @if (chip.icon) {
        <app-icon [name]="chip.icon" />
      }
      <span>{{ chip.label }}</span>
      @if (chip.note) {
        <span class="screen-reader-only">({{ chip.note }})</span>
      }
    </ng-template>

    <h3 id="overview-title">Überblick</h3>
    @for (group of shownGroups(); track group.tone) {
      <div
        class="group"
        role="group"
        [class]="group.tone"
        [attr.aria-labelledby]="'overview-' + group.tone"
      >
        <div class="group-head">
          <h4 [id]="'overview-' + group.tone">{{ group.name }}</h4>
          <span class="count">{{ group.count }}</span>
        </div>
        <div class="chips">
          @for (chip of group.chips; track $index) {
            <ng-container
              *ngTemplateOutlet="chipTemplate; context: { $implicit: chip, tone: group.tone }"
            />
          }
          @if (group.rest.length > 0) {
            <div
              class="rest"
              (mouseenter)="openRest.set(group.tone)"
              (mouseleave)="openRest.set(null)"
              (focusout)="onRestFocusOut($event)"
            >
              <button
                #more
                class="chip more"
                type="button"
                [class.is-picked]="group.picked"
                [attr.aria-label]="group.moreLabel"
                [attr.aria-expanded]="openRest() === group.tone"
                (click)="openRest.set(group.tone)"
              >
                +{{ group.rest.length }}{{ group.picked ? ' · ' + group.picked : '' }}
              </button>
              @if (openRest() === group.tone) {
                <div #popover class="popover">
                  <div class="chips">
                    @for (chip of group.rest; track $index) {
                      <ng-container
                        *ngTemplateOutlet="
                          chipTemplate;
                          context: { $implicit: chip, tone: group.tone, more: more }
                        "
                      />
                    }
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      position: relative;
      z-index: 1;
      isolation: isolate;
      display: flex;
      flex-direction: column;
      gap: var(--space-5);
      padding: var(--space-5) var(--space-5) var(--space-6);
      border-radius: var(--radius-panel);
      background: var(--bg-ai-panel);
      box-shadow:
        0 1px 2px rgba(10, 6, 2, 0.25),
        0 10px 28px -12px rgba(10, 6, 2, 0.5);
    }

    /* A dotted grid and a soft glow, both strongest in the top right corner. */
    :host::before,
    :host::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      border-radius: inherit;
      pointer-events: none;
    }

    :host::before {
      opacity: 0.85;
      background-image:
        radial-gradient(rgba(var(--tone-match), 0.28) 0.8px, transparent 1.3px),
        linear-gradient(rgba(var(--tone-neutral), 0.035) 1px, transparent 1px),
        linear-gradient(90deg, rgba(var(--tone-neutral), 0.035) 1px, transparent 1px);
      background-size:
        16px 16px,
        32px 32px,
        32px 32px;
      background-position:
        8px 8px,
        0 0,
        0 0;
      mask-image: radial-gradient(
        117% 100% at 100% 0%,
        #000 0%,
        rgba(0, 0, 0, 0.4) 38%,
        transparent 72%
      );
    }

    :host::after {
      background:
        radial-gradient(55% 65% at 100% 0%, rgba(var(--tone-match), 0.11), transparent 70%),
        radial-gradient(45% 55% at 0% 100%, rgba(var(--tone-neutral), 0.04), transparent 70%);
    }

    h3 {
      font-size: var(--text-2xl);
      line-height: 1.2;
    }

    .group {
      --tone: var(--tone-neutral);
      --heading-color: var(--neutral-chip);
      --chip-color: var(--neutral-chip);
      --fill: 0.07;

      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    .group.conflict {
      --tone: var(--tone-conflict);
      --heading-color: var(--conflict-heading);
      --chip-color: var(--conflict-chip);
      --fill: 0.2;
    }

    .group.match {
      --tone: var(--tone-match);
      --heading-color: var(--match-heading);
      --chip-color: var(--match-chip);
      --fill: 0.15;
    }

    .group-head {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    .group-head::after {
      content: '';
      flex: 1;
      height: 1px;
      background: linear-gradient(to right, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0));
    }

    h4 {
      margin: 0;
      font-size: var(--text-md);
      font-weight: 600;
      color: var(--heading-color);
    }

    .count {
      min-width: 20px;
      padding: 0 var(--space-1-5);
      border-radius: var(--radius-pill);
      background: rgba(255, 255, 255, 0.07);
      text-align: center;
      font-size: var(--text-xs);
      font-weight: 500;
      color: var(--text-muted);
    }

    .chips {
      position: relative;
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1-5);
    }

    .chip {
      /* Holds the hidden note, so it doesn't stretch the scroll area. */
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 40px;
      padding: var(--space-1-5) var(--space-3);
      border: 1px solid transparent;
      border-radius: var(--radius-chip);
      background: rgba(var(--tone), var(--fill));
      font-size: var(--text-base);
      font-weight: 500;
      line-height: 1.3;
      text-align: left;
      color: var(--chip-color);
    }

    .chip app-icon {
      opacity: 0.65;
    }

    button.chip {
      cursor: pointer;
      transition:
        background-color 0.15s,
        border-color 0.15s;
    }

    /* Nothing to show in the text */
    span.chip {
      background: rgba(var(--tone), 0.025);
    }

    .conflict span.chip,
    .match span.chip {
      background: rgba(var(--tone), 0.08);
    }

    .more {
      background: rgba(var(--tone), 0.05);
      border-color: rgba(var(--tone), 0.16);
    }

    button.chip:hover {
      background: rgba(var(--tone), calc(var(--fill) + 0.07));
    }

    button.chip[aria-pressed='true'],
    .more.is-picked {
      background: rgba(var(--tone), calc(var(--fill) + 0.13));
      border-color: rgba(var(--tone), 0.5);
    }

    /* Only groups the button with its list, the button wraps like the other chips. */
    .rest {
      display: contents;
    }

    /* As wide as the group. The padding bridges the gap, so the pointer can cross it. */
    .popover {
      position: absolute;
      z-index: 2;
      top: 100%;
      left: calc(-1 * var(--space-2));
      right: calc(-1 * var(--space-2));
      padding-top: var(--space-1-5);
    }

    .popover .chips {
      padding: var(--space-2);
      border: 1px solid var(--line-strong);
      border-radius: var(--radius-card);
      background: var(--bg-dialog);
      box-shadow: var(--shadow-panel);
    }

    .screen-reader-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    @media (prefers-reduced-motion: reduce) {
      button.chip {
        transition: none;
      }
    }
  `,
})
export class JobOverview {
  readonly groups = input.required<OverviewGroup[]>();
  /** What the pressed chip highlights in the text, one at a time. */
  readonly highlight = model<Highlight | null>(null);

  private readonly document = inject(DOCUMENT);
  private readonly popover = viewChild<ElementRef<HTMLElement>>('popover');

  /** The group whose rest is open. */
  protected readonly openRest = signal<Tone | null>(null);

  protected readonly shownGroups = computed(() =>
    this.groups().map(({ tone, name, chips }) => {
      const shownCount = chips.length > MAX_CHIPS ? MAX_CHIPS - 1 : chips.length;
      const rest = chips.slice(shownCount);
      // Named on the "+n" chip, since the list closes.
      const picked = rest.find((chip) => this.isPicked(chip, tone))?.label ?? null;
      const moreLabel = `${rest.length} weitere anzeigen${picked ? `, ${picked} ausgewählt` : ''}`;
      return {
        tone,
        name,
        count: chips.length,
        chips: chips.slice(0, shownCount),
        rest,
        picked,
        moreLabel,
      };
    }),
  );

  protected isPicked(chip: OverviewChip, tone: Tone): boolean {
    const highlight = this.highlight();
    return highlight?.label === chip.label && highlight.tone === tone;
  }

  /** `more` is the "+n" button of a chip from its list, which closes so it doesn't cover the text. */
  protected toggle(chip: OverviewChip, tone: Tone, more?: HTMLElement): void {
    if (more) {
      more.focus({ preventScroll: true });
      this.openRest.set(null);
    }
    this.highlight.set(this.isPicked(chip, tone) ? null : chip.highlight);
  }

  /** Closes an open list first, the next press clears the highlight. */
  protected onEscape(): void {
    if (this.openRest() === null) {
      this.highlight.set(null);
      return;
    }
    const popover = this.popover()?.nativeElement;
    if (popover?.contains(this.document.activeElement)) {
      (popover.previousElementSibling as HTMLElement).focus({ preventScroll: true });
    }
    this.openRest.set(null);
  }

  protected onRestFocusOut(event: FocusEvent): void {
    const rest = event.currentTarget as HTMLElement;
    const next = event.relatedTarget as Node | null;
    if (next && !rest.contains(next)) {
      this.openRest.set(null);
    }
  }
}
