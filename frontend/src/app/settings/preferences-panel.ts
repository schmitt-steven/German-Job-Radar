import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PreferenceGroup, PreferenceKindText } from './preference-group';
import { ProfileSaver } from './profile-saver';
import { ProfileService } from './profile-service';
import { Preference, PreferenceKind, UserProfile, profileFields } from './profile-types';
import { SaveBar, SaveState } from './save-bar';
import { Switch } from './switch';

type LoadState = 'LOADING' | 'LOADED' | 'FAILED';

/** Nice-to-haves first, since every must-have is one more way to end up "Niedrig". */
export const PREFERENCE_KINDS: PreferenceKindText[] = [
  {
    kind: 'NICE_TO_HAVE',
    title: 'Nice-to-haves',
    placeholder: 'z. B. 4-Tage-Woche',
  },
  {
    kind: 'MUST_HAVE',
    title: 'Must-haves',
    placeholder: 'z. B. Remote möglich',
  },
  {
    kind: 'NO_GO',
    title: 'No-Gos',
    placeholder: 'z. B. Reine Remote-Stelle',
  },
];

/** The Präferenzen section of the settings: the three kinds of preferences and Zeitarbeit. */
@Component({
  selector: 'app-preferences-panel',
  imports: [PreferenceGroup, SaveBar, Switch],
  providers: [ProfileSaver],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="content">
      <header>
        <h2 id="settings-panel-title">Präferenzen</h2>
        <p class="intro">Hier kannst du deine Präferenzen für Jobs definieren.<br> Werden nur mit aktiver KI-Verbindung berücksichtigt.</p>
        <p class="intro">Formuliere positiv: „Remote möglich“ statt „Kein Büro“.</p>
      </header>

      @if (loadState() === 'FAILED') {
        <div class="load-error" role="alert">
          <span>Die Präferenzen konnten nicht geladen werden.</span>
          <button type="button" class="btn-soft" (click)="load()">Erneut versuchen</button>
        </div>
      }

      @for (kind of kinds; track kind.kind) {
        <app-preference-group
          [text]="kind"
          [entries]="textsOf(kind.kind)"
          [usedIn]="usedIn"
          [isDisabled]="!isLoaded()"
          (added)="add(kind.kind, $event)"
          (removed)="remove($event)"
        />
      }

      <div class="switch-row">
        <div class="switch-text">
          <span id="agency-work-label" class="switch-label">Zeitarbeit ausblenden</span>
          <span id="agency-work-hint" class="switch-hint">
            Gilt ab der nächsten Suche. Bereits gefundene Jobs bleiben. Das kann nur die
            Arbeitsagentur, andere Quellen liefern Zeitarbeit weiter.
          </span>
        </div>
        <app-switch
          labelledBy="agency-work-label"
          describedBy="agency-work-hint"
          [isChecked]="isTemporaryAgencyWorkExcluded()"
          [isDisabled]="!isLoaded()"
          (toggled)="setAgencyWorkExcluded($event)"
        />
      </div>
    </div>

    @if (saveStatus(); as status) {
      <app-save-bar [state]="status.state" [reason]="status.reason" />
    }
  `,
  styles: `
    /* Fills the panel, so the save bar sits at its bottom edge even when the content is short. */
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 0 auto;
    }

    .content {
      flex: 1 0 auto;
      display: flex;
      flex-direction: column;
      gap: var(--space-10);
      max-width: 720px;
    }

    header {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    h2 {
      font-size: var(--text-4xl);
      line-height: 1.15;
      letter-spacing: -0.01em;
    }

    .intro {
      margin: 0;
      max-width: 560px;
      font-size: var(--text-base);
      line-height: 1.6;
      color: var(--text-muted);
    }

    .switch-row {
      display: flex;
      align-items: center;
      gap: var(--space-4);
      padding: var(--space-3) var(--space-2) var(--space-3) var(--space-4);
      border-radius: var(--radius-card);
      background: rgba(255, 240, 220, 0.035);
    }

    .switch-text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    .switch-label {
      font-size: var(--text-md);
      font-weight: 500;
      color: var(--text-strong);
    }

    .switch-hint {
      font-size: var(--text-sm);
      line-height: 1.5;
      color: var(--text-muted);
    }

    .load-error {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-3);
      border-radius: var(--radius-card);
      background: rgba(229, 115, 111, 0.11);
      color: var(--red-text);
    }

    .load-error button {
      height: 40px;
      padding: 0 var(--space-4);
      border-radius: var(--radius-button);
      font-weight: 500;
    }
  `,
})
export class PreferencesPanel {
  private readonly profileService = inject(ProfileService);
  private readonly saver = inject(ProfileSaver);

  readonly kinds = PREFERENCE_KINDS;
  readonly loadState = signal<LoadState>('LOADING');
  readonly isLoaded = computed(() => this.loadState() === 'LOADED');
  readonly preferences = signal<Preference[]>([]);
  readonly isTemporaryAgencyWorkExcluded = signal(false);
  /** The loaded profile, whose other fields a save sends back unchanged. */
  private loaded: UserProfile | null = null;

  private readonly textsByKind = computed(() => {
    const texts = new Map<PreferenceKind, string[]>(this.kinds.map((kind) => [kind.kind, []]));
    for (const preference of this.preferences()) {
      texts.get(preference.kind)?.push(preference.text);
    }
    return texts;
  });

  /** The title of the kind that has the text already, regardless of case. */
  readonly usedIn = (text: string): string | null => {
    const lower = text.toLowerCase();
    const kind = this.preferences().find(
      (preference) => preference.text.toLowerCase() === lower,
    )?.kind;
    return this.kinds.find((entry) => entry.kind === kind)?.title ?? null;
  };

  readonly saveStatus = computed((): { state: SaveState; reason: string | null } | null => {
    if (!this.isLoaded()) {
      return null;
    }
    if (this.saver.isBusy()) {
      return { state: 'SAVING', reason: null };
    }
    const failure = this.saver.failure();
    return failure === null
      ? { state: 'ALL_SAVED', reason: null }
      : { state: 'FAILED', reason: failure };
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loadState.set('LOADING');
    this.profileService.getProfile().subscribe({
      next: (profile) => {
        this.loaded = profileFields(profile);
        this.preferences.set(profile.preferences);
        this.isTemporaryAgencyWorkExcluded.set(profile.isTemporaryAgencyWorkExcluded);
        this.saver.start(this.loaded, () => this.toProfile());
        this.loadState.set('LOADED');
      },
      error: () => this.loadState.set('FAILED'),
    });
  }

  textsOf(kind: PreferenceKind): string[] {
    return this.textsByKind().get(kind) ?? [];
  }

  add(kind: PreferenceKind, text: string): void {
    this.preferences.update((preferences) => [...preferences, { kind, text }]);
    this.saver.change(false);
  }

  remove(text: string): void {
    this.preferences.update((preferences) =>
      preferences.filter((preference) => preference.text !== text),
    );
    this.saver.change(false);
  }

  setAgencyWorkExcluded(isExcluded: boolean): void {
    this.isTemporaryAgencyWorkExcluded.set(isExcluded);
    this.saver.change(false);
  }

  private toProfile(): UserProfile | null {
    if (this.loaded === null) {
      return null;
    }
    return {
      ...this.loaded,
      preferences: this.preferences(),
      isTemporaryAgencyWorkExcluded: this.isTemporaryAgencyWorkExcluded(),
    };
  }
}
