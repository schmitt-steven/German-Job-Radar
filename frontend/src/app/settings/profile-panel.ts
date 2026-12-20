import {
  ChangeDetectionStrategy,
  Component,
  Signal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map, merge } from 'rxjs';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { EducationList } from './education-list';
import { LanguageList } from './language-list';
import { LocationBox } from './location-box';
import {
  CAREER_LEVEL_OPTIONS,
  ListProblem,
  educationArray,
  educationGroup,
  fillArray,
  firstProblem,
  languageArray,
  languageGroup,
  skillArray,
  skillGroup,
  stationArray,
  stationGroup,
  toStation,
} from './profile-form';
import { ProfileSaver } from './profile-saver';
import { ProfileService } from './profile-service';
import { CareerLevel, ProfilePlace, UserProfile } from './profile-types';
import { SaveBar, SaveState } from './save-bar';
import { SkillList } from './skill-list';
import { StationList } from './station-list';

export const MIN_RADIUS_KM = 1;
export const MAX_RADIUS_KM = 100;
export const MAX_YEARS_EXPERIENCE = 50;
export { TEXT_SAVE_DEBOUNCE_MS } from './profile-saver';

type LoadState = 'LOADING' | 'LOADED' | 'FAILED';

function wholeNumber(control: AbstractControl<number | null>): ValidationErrors | null {
  const value = control.value;
  return value === null || Number.isInteger(value) ? null : { wholeNumber: true };
}

/** The error of a whole-number field, and text the field can't read, like "12,5", whose value is null. */
class NumberField {
  readonly isUnreadable = signal(false);
  readonly isInvalid: Signal<boolean>;
  /** Why the field is red, shown while typing. */
  readonly error: Signal<string>;

  constructor(control: FormControl<number | null>, rangeReason: string) {
    const errors = toSignal(control.events.pipe(map(() => control.errors)), {
      initialValue: null,
    });
    this.isInvalid = computed(() => this.isUnreadable() || errors() !== null);
    this.error = computed(() => {
      if (errors()?.['min'] || errors()?.['max']) {
        return rangeReason;
      }
      return this.isInvalid() ? 'Bitte eine ganze Zahl eingeben, ohne Komma.' : '';
    });
  }
}

/** The Profil section of the settings. */
@Component({
  selector: 'app-profile-panel',
  providers: [ProfileSaver],
  imports: [
    ReactiveFormsModule,
    LocationBox,
    SaveBar,
    LanguageList,
    EducationList,
    StationList,
    SkillList,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="content">
      <header>
        <h2 id="settings-panel-title">Profil</h2>
        <p class="intro">
          Wonach und wo gesucht wird, und die Grundlage jeder Bewertung. Pflicht sind Suchbegriff,
          Wohnort und Umkreis.
        </p>
      </header>

      @if (loadState() === 'FAILED') {
        <div class="load-error" role="alert">
          <span>Das Profil konnte nicht geladen werden.</span>
          <button type="button" class="btn-soft" (click)="load()">Erneut versuchen</button>
        </div>
      }

      <form [formGroup]="form" (submit)="$event.preventDefault()">
        <section class="group">
          <div class="title-row">
            <h3 id="search-term-title">Suchbegriff</h3>
            <span class="pill required">Pflicht</span>
          </div>
          <input
            class="text-input"
            type="text"
            formControlName="searchTerm"
            placeholder="z. B. Software-Entwickler"
            aria-labelledby="search-term-title"
            aria-required="true"
          />
        </section>

        <section class="group">
          <h3>Standort und Erfahrung</h3>
          <div class="grid">
            <div class="field">
              <div class="title-row">
                <label class="label" for="location-box">Wohnort</label>
                <span class="pill required">Pflicht</span>
              </div>
              <app-location-box
                inputId="location-box"
                formControlName="place"
                [isRequired]="true"
              />
            </div>
            <div class="field">
              <div class="title-row">
                <label class="label" for="search-radius">Suchradius</label>
                <span class="pill required">Pflicht</span>
              </div>
              <div class="with-unit">
                <input
                  id="search-radius"
                  class="text-input"
                  type="number"
                  inputmode="numeric"
                  [min]="minRadius"
                  [max]="maxRadius"
                  step="1"
                  placeholder="{{ minRadius }} bis {{ maxRadius }} km, ganze Zahl"
                  formControlName="searchRadius"
                  aria-required="true"
                  [attr.aria-describedby]="radius.error() ? 'search-radius-error' : null"
                  [attr.aria-invalid]="radius.isInvalid()"
                  (input)="radius.isUnreadable.set($any($event.target).validity.badInput)"
                />
                <span class="unit" aria-hidden="true">km</span>
              </div>
              <span id="search-radius-error" class="hint is-invalid" aria-live="polite">{{
                radius.error()
              }}</span>
            </div>
            <div class="field">
              <label class="label" for="career-level">Level</label>
              <select id="career-level" class="text-input" formControlName="level">
                <option [ngValue]="null">Nicht angegeben</option>
                @for (option of levelOptions; track option.value) {
                  <option [ngValue]="option.value">{{ option.label }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label class="label" for="years-experience">Berufserfahrung</label>
              <div class="with-unit">
                <input
                  id="years-experience"
                  class="text-input"
                  type="number"
                  inputmode="numeric"
                  min="0"
                  [max]="maxYears"
                  step="1"
                  placeholder="0 bis {{ maxYears }}, ganze Zahl"
                  formControlName="yearsExperience"
                  [attr.aria-describedby]="years.error() ? 'years-experience-error' : null"
                  [attr.aria-invalid]="years.isInvalid()"
                  (input)="years.isUnreadable.set($any($event.target).validity.badInput)"
                />
                <span class="unit" aria-hidden="true">Jahre</span>
              </div>
              <span id="years-experience-error" class="hint is-invalid" aria-live="polite">{{
                years.error()
              }}</span>
            </div>
          </div>
        </section>

        <section class="group" aria-labelledby="languages-title">
          <h3 id="languages-title">Sprachen</h3>
          <app-language-list
            [rows]="form.controls.languages"
            [isDisabled]="!isLoaded()"
            (changed)="saveNow()"
          />
        </section>

        <section class="group" aria-labelledby="educations-title">
          <h3 id="educations-title">Ausbildung</h3>
          <app-education-list
            [rows]="form.controls.educations"
            [isDisabled]="!isLoaded()"
            (changed)="saveNow()"
          />
        </section>

        <section class="group" aria-labelledby="stations-title">
          <div class="heading">
            <h3 id="stations-title">Berufsstationen</h3>
            <p class="hint">Ein leeres Ende heißt: aktuelle Stelle.</p>
          </div>
          <app-station-list
            [rows]="form.controls.careerStations"
            [isDisabled]="!isLoaded()"
            (changed)="saveNow()"
          />
        </section>

        <section class="group" aria-labelledby="skills-title">
          <h3 id="skills-title">Skills</h3>
          <app-skill-list
            [rows]="form.controls.skills"
            [isDisabled]="!isLoaded()"
            (changed)="saveNow()"
          />
        </section>
      </form>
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

    h3 {
      font-size: var(--text-2xl);
      line-height: 1.2;
    }

    .intro {
      margin: 0;
      max-width: 560px;
      font-size: var(--text-base);
      line-height: 1.6;
      color: var(--text-muted);
    }

    form {
      display: flex;
      flex-direction: column;
      gap: var(--space-10);
    }

    .group {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    .heading {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    .title-row {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: var(--space-4);
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    .label {
      font-size: var(--text-sm);
      font-weight: 500;
      color: var(--text-secondary);
    }

    .pill {
      display: inline-flex;
      align-items: center;
      height: 20px;
      padding: 0 var(--space-2);
      border-radius: var(--radius-pill);
      font-size: var(--text-xs);
      font-weight: 500;
      white-space: nowrap;
    }

    .pill.required {
      background: rgba(229, 115, 111, 0.14);
      color: var(--red-text);
    }

    .with-unit {
      position: relative;
    }

    .with-unit .text-input {
      padding-right: 44px;
    }

    .unit {
      position: absolute;
      right: 12px;
      top: 0;
      line-height: 40px;
      font-size: var(--text-sm);
      color: var(--text-dim);
      pointer-events: none;
    }

    .hint {
      margin: 0;
      font-size: var(--text-sm);
      line-height: 1.5;
      color: var(--text-dim);
    }

    .hint.is-invalid {
      color: var(--red-text);
    }

    .hint:empty {
      display: none;
    }

    .load-error {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      padding: var(--space-3) var(--space-3);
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
export class ProfilePanel {
  private readonly profileService = inject(ProfileService);
  private readonly saver = inject(ProfileSaver);

  readonly minRadius = MIN_RADIUS_KM;
  readonly maxRadius = MAX_RADIUS_KM;
  readonly maxYears = MAX_YEARS_EXPERIENCE;
  readonly levelOptions = CAREER_LEVEL_OPTIONS;
  readonly loadState = signal<LoadState>('LOADING');
  readonly isLoaded = computed(() => this.loadState() === 'LOADED');

  readonly form = new FormGroup({
    searchTerm: new FormControl('', { nonNullable: true }),
    place: new FormControl<ProfilePlace | null>(null),
    searchRadius: new FormControl<number | null>(null, [
      Validators.min(MIN_RADIUS_KM),
      Validators.max(MAX_RADIUS_KM),
      wholeNumber,
    ]),
    level: new FormControl<CareerLevel | null>(null),
    yearsExperience: new FormControl<number | null>(null, [
      Validators.min(0),
      Validators.max(MAX_YEARS_EXPERIENCE),
      wholeNumber,
    ]),
    languages: languageArray(),
    educations: educationArray(),
    careerStations: stationArray(),
    skills: skillArray(),
  });

  readonly radius = new NumberField(
    this.form.controls.searchRadius,
    `Der Umkreis muss zwischen ${MIN_RADIUS_KM} und ${MAX_RADIUS_KM} km liegen.`,
  );
  readonly years = new NumberField(
    this.form.controls.yearsExperience,
    `Die Berufserfahrung muss zwischen 0 und ${MAX_YEARS_EXPERIENCE} Jahren liegen.`,
  );

  private readonly isPlaceUnpicked = toSignal(
    this.form.controls.place.events.pipe(
      map(() => this.form.controls.place.hasError('placeNotPicked')),
    ),
    { initialValue: false },
  );

  /** The first entry of a list that can't be saved yet, in the order of the panel. */
  private readonly listProblem = toSignal(
    this.form.events.pipe(map((): ListProblem | null => this.firstListProblem())),
    { initialValue: null },
  );

  /** What the save bar shows, null while the profile isn't loaded. */
  readonly saveStatus = computed((): { state: SaveState; reason: string | null } | null => {
    if (this.loadState() !== 'LOADED') {
      return null;
    }
    if (this.radius.isInvalid()) {
      return { state: 'INVALID', reason: this.radius.error() };
    }
    if (this.years.isInvalid()) {
      return { state: 'INVALID', reason: this.years.error() };
    }
    const problem = this.listProblem();
    if (problem !== null) {
      return { state: problem.kind === 'invalid' ? 'INVALID' : 'OPEN', reason: problem.reason };
    }
    if (this.isPlaceUnpicked()) {
      return {
        state: 'OPEN',
        reason: 'Der Wohnort wird erst gespeichert, wenn es den Ort gibt.',
      };
    }
    if (this.saver.isBusy()) {
      return { state: 'SAVING', reason: null };
    }
    const failure = this.saver.failure();
    if (failure !== null) {
      return { state: 'FAILED', reason: failure };
    }
    return { state: 'ALL_SAVED', reason: null };
  });

  /** Fields of the Präferenzen panel, so a save sends back what was loaded. */
  private fieldsNotInForm: FieldsNotInForm = {
    isTemporaryAgencyWorkExcluded: false,
    preferences: [],
  };

  constructor() {
    const controls = this.form.controls;
    merge(
      merge(
        controls.searchTerm.valueChanges,
        controls.searchRadius.valueChanges,
        controls.yearsExperience.valueChanges,
        // Text in the lists; their picks, adds and removes also call saveNow().
        controls.languages.valueChanges,
        controls.educations.valueChanges,
        controls.careerStations.valueChanges,
        controls.skills.valueChanges,
      ).pipe(map(() => true)),
      // A pick saves at once, typing in the box (null) waits like any text.
      controls.place.valueChanges.pipe(map((value) => value === null)),
      controls.level.valueChanges.pipe(map(() => false)),
    )
      .pipe(takeUntilDestroyed())
      .subscribe((isTyped) => this.onChange(isTyped));

    this.load();
  }

  load(): void {
    this.loadState.set('LOADING');
    this.form.disable();
    this.profileService.getProfile().subscribe({
      next: (profile) => {
        this.fill(profile);
        this.fieldsNotInForm = {
          isTemporaryAgencyWorkExcluded: profile.isTemporaryAgencyWorkExcluded,
          preferences: profile.preferences,
        };
        this.form.enable();
        this.saver.start(this.toProfile(), () => this.validProfile());
        this.loadState.set('LOADED');
      },
      error: () => this.loadState.set('FAILED'),
    });
  }

  /** Saves at once, for a pick, an add or a remove in a list. */
  saveNow(): void {
    this.onChange(false);
  }

  private fill(profile: UserProfile): void {
    const { languages, educations, careerStations, skills } = this.form.controls;
    fillArray(languages, profile.languages.map(languageGroup));
    fillArray(educations, profile.educations.map(educationGroup));
    fillArray(careerStations, profile.careerStations.map(stationGroup));
    fillArray(skills, profile.skills.map(skillGroup));
    const { locationPlz, locationName } = profile;
    this.form.patchValue({
      searchTerm: profile.searchTerms[0] ?? '',
      place: locationPlz && locationName ? { plz: locationPlz, name: locationName } : null,
      searchRadius: profile.searchRadius,
      level: profile.level,
      yearsExperience: profile.yearsExperience,
    });
  }

  private firstListProblem(): ListProblem | null {
    const { languages, educations, careerStations, skills } = this.form.controls;
    for (const list of [languages, educations, careerStations, skills]) {
      const problem = firstProblem(list);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }

  private onChange(isTyped: boolean): void {
    if (this.loadState() === 'LOADED') {
      this.saver.change(isTyped);
    }
  }

  /** The form as a profile, null while a field is not valid yet. */
  private validProfile(): UserProfile | null {
    // The controls, not the group: a pick arrives before the group has updated its status.
    const isAnyInvalid = Object.values(this.form.controls).some((control) => control.invalid);
    if (isAnyInvalid || this.radius.isUnreadable() || this.years.isUnreadable()) {
      return null;
    }
    return this.toProfile();
  }

  private toProfile(): UserProfile {
    const value = this.form.getRawValue();
    const term = value.searchTerm.trim();
    return {
      searchTerms: term ? [term] : [],
      locationPlz: value.place?.plz ?? null,
      locationName: value.place?.name ?? null,
      searchRadius: value.searchRadius,
      level: value.level,
      yearsExperience: value.yearsExperience,
      languages: value.languages,
      educations: value.educations.map((education) => ({
        degreeType: education.degreeType,
        fieldOfStudy: education.fieldOfStudy.trim(),
      })),
      careerStations: value.careerStations.map(toStation),
      skills: value.skills.map((skill) => ({ name: skill.name.trim(), level: skill.level })),
      ...this.fieldsNotInForm,
    };
  }
}

/** Fields of the Präferenzen panel, sent back as loaded. */
type FieldsNotInForm = Pick<UserProfile, 'isTemporaryAgencyWorkExcluded' | 'preferences'>;
