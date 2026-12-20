import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { PlusIcon } from './list-icons';
import { PreferenceKind } from './profile-types';

/** The backend's limits, see `UserProfileRequest` and `Preference`. */
export const MAX_PREFERENCES_PER_KIND = 10;
export const MAX_PREFERENCE_LENGTH = 100;

/** Words a model reads literally, so the form asks to phrase the entry positively. */
const NEGATION = /(^|[^\p{L}])(kein|keine|keinen|keinem|keiner|keines|nicht|ohne)(?![\p{L}])/iu;

/** The negation word in the text, as typed, or null. */
export function negationIn(text: string): string | null {
  return NEGATION.exec(text)?.[2] ?? null;
}

export interface PreferenceKindText {
  kind: PreferenceKind;
  title: string;
  placeholder: string;
}

/** One kind of preference: the add field, the hint and the entries as chips. */
@Component({
  selector: 'app-preference-group',
  imports: [PlusIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-labelledby]': 'titleId()', role: 'group' },
  template: `
    <h3 [id]="titleId()">{{ text().title }}</h3>
    <div class="list-row">
      <input
        #addInput
        class="text-input"
        type="text"
        [attr.aria-label]="text().title + ': Eintrag hinzufügen'"
        [attr.aria-describedby]="hintId()"
        [placeholder]="text().placeholder"
        [maxLength]="maxLength"
        [value]="draft()"
        [disabled]="isDisabled()"
        (input)="draft.set($any($event.target).value)"
        (keydown.enter)="add()"
      />
      <button type="button" class="btn-soft btn-row" [disabled]="!canAdd()" (click)="add()">
        <app-plus-icon />
        Hinzufügen
      </button>
    </div>
    <p
      [id]="hintId()"
      class="field-hint"
      [class.is-nudge]="nudge()"
      [class.is-empty]="!hint()"
      aria-live="polite"
    >
      {{ hint() }}
    </p>
    @if (entries().length) {
      <ul class="chips" [attr.aria-label]="text().title">
        @for (entry of entries(); track entry) {
          <li class="chip">
            <span class="chip-text">{{ entry }}</span>
            <button
              type="button"
              class="chip-remove"
              [attr.aria-label]="'Entfernen: ' + entry"
              [disabled]="isDisabled()"
              (click)="remove(entry)"
            >
              <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
                <path
                  d="M2.5 2.5l7 7M9.5 2.5l-7 7"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linecap="round"
                />
              </svg>
            </button>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    h3 {
      font-size: var(--text-2xl);
      line-height: 1.2;
    }

    .list-row .text-input {
      flex: 1 1 240px;
      width: auto;
    }

    .field-hint.is-empty {
      display: none;
    }

    .field-hint.is-nudge {
      color: var(--red-text-soft);
    }

    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1-5);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .chip {
      display: inline-flex;
      align-items: center;
      gap: var(--space-0-5);
      min-width: 0;
      height: 36px;
      padding: 0 var(--space-1) 0 var(--space-3);
      border-radius: var(--radius-control);
      background: rgba(255, 240, 220, 0.08);
      color: var(--text-secondary-alt);
      font-size: var(--text-base);
      font-weight: 500;
    }

    .chip-text {
      padding-right: var(--space-1-5);
      overflow-wrap: anywhere;
    }

    .chip-remove {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border: none;
      border-radius: var(--radius-badge);
      background: transparent;
      color: var(--text-muted);
      cursor: pointer;
    }

    .chip-remove:hover:enabled {
      background: rgba(255, 255, 255, 0.08);
      color: var(--text);
    }

    .chip-remove:disabled {
      cursor: not-allowed;
    }
  `,
})
export class PreferenceGroup {
  readonly text = input.required<PreferenceKindText>();
  /** The texts of this kind, in order. */
  readonly entries = input.required<string[]>();
  /** Finds the kind's title a text is already used in, across all kinds. */
  readonly usedIn = input.required<(text: string) => string | null>();
  readonly isDisabled = input(false);
  readonly added = output<string>();
  readonly removed = output<string>();

  readonly maxLength = MAX_PREFERENCE_LENGTH;
  readonly draft = signal('');
  private readonly addInput = viewChild.required<ElementRef<HTMLInputElement>>('addInput');

  readonly titleId = computed(() => `preference-${this.text().kind}-title`);
  readonly hintId = computed(() => `preference-${this.text().kind}-hint`);
  private readonly isFull = computed(() => this.entries().length >= MAX_PREFERENCES_PER_KIND);
  private readonly repeatedIn = computed(() => {
    const text = this.draft().trim();
    return text ? this.usedIn()(text) : null;
  });
  /** The negation in the draft, which the hint then asks to rephrase. */
  readonly nudge = computed(() => negationIn(this.draft()));

  readonly canAdd = computed(
    () =>
      !this.isDisabled() &&
      this.draft().trim() !== '' &&
      this.repeatedIn() === null &&
      !this.isFull(),
  );

  readonly hint = computed(() => {
    if (this.isFull()) {
      return `Es sind höchstens ${MAX_PREFERENCES_PER_KIND} Einträge möglich.`;
    }
    const repeatedIn = this.repeatedIn();
    if (repeatedIn !== null) {
      return `Diesen Eintrag gibt es schon bei ${repeatedIn}.`;
    }
    const nudge = this.nudge();
    if (nudge !== null) {
      return `„${nudge}“ liest die KI wörtlich, besser positiv formulieren.`;
    }
    return '';
  });

  add(): void {
    if (!this.canAdd()) {
      return;
    }
    this.added.emit(this.draft().trim());
    this.draft.set('');
  }

  remove(entry: string): void {
    this.removed.emit(entry);
    this.addInput().nativeElement.focus();
  }
}
