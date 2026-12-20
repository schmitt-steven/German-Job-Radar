import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import {
  CareerLevel,
  CareerStation,
  DegreeType,
  Education,
  LANGUAGE_NAMES,
  Language,
  LanguageLevel,
  LanguageName,
  Skill,
  SkillLevel,
} from './profile-types';

/** The backend's limits, see `UserProfileRequest`. */
export const MAX_EDUCATIONS = 10;
export const MAX_STATIONS = 10;
export const MIN_STATION_YEAR = 1950;
export const MAX_FIELD_OF_STUDY_LENGTH = 100;
export const MAX_SKILL_LENGTH = 50;
export const MAX_EMPLOYER_LENGTH = 100;
export const MAX_ROLE_LENGTH = 100;
export const MAX_DESCRIPTION_LENGTH = 2000;

export interface Option<T> {
  value: T;
  label: string;
}

export const CAREER_LEVEL_OPTIONS: Option<CareerLevel>[] = [
  { value: 'JUNIOR', label: 'Junior' },
  { value: 'MID', label: 'Mid' },
  { value: 'SENIOR', label: 'Senior' },
  { value: 'LEAD', label: 'Lead' },
  { value: 'PRINCIPAL', label: 'Principal' },
];

export const LANGUAGE_LABELS: Record<LanguageName, string> = {
  GERMAN: 'Deutsch',
  ENGLISH: 'Englisch',
  FRENCH: 'Französisch',
  SPANISH: 'Spanisch',
  ITALIAN: 'Italienisch',
  DUTCH: 'Niederländisch',
  POLISH: 'Polnisch',
  RUSSIAN: 'Russisch',
  UKRAINIAN: 'Ukrainisch',
  TURKISH: 'Türkisch',
  ARABIC: 'Arabisch',
  CHINESE: 'Chinesisch',
};

export const LANGUAGE_OPTIONS: Option<LanguageName>[] = LANGUAGE_NAMES.map((name) => ({
  value: name,
  label: LANGUAGE_LABELS[name],
}));

export const LANGUAGE_LEVEL_OPTIONS: Option<LanguageLevel>[] = [
  { value: 'BASIC', label: 'Grundkenntnisse (A1–A2)' },
  { value: 'ADVANCED', label: 'Fortgeschrittene Kenntnisse (B1)' },
  { value: 'VERY_GOOD', label: 'Sehr gute Kenntnisse (B2–C1)' },
  { value: 'NATIVE', label: 'Muttersprache (C2)' },
];

export const DEGREE_OPTIONS: Option<DegreeType>[] = [
  { value: 'AUSBILDUNG', label: 'Ausbildung' },
  { value: 'BACHELOR', label: 'Bachelor' },
  { value: 'MASTER', label: 'Master' },
  { value: 'DIPLOM', label: 'Diplom' },
  { value: 'PROMOTION', label: 'Promotion' },
  { value: 'OTHER', label: 'Sonstiges' },
];

export const SKILL_LEVEL_OPTIONS: Option<SkillLevel>[] = [
  { value: 'MISSING', label: 'Fehlt mir' },
  { value: 'BASICS', label: 'Grundkenntnisse' },
  { value: 'EXPERIENCED', label: 'Erfahren' },
  { value: 'EXPERT', label: 'Experte' },
];

/**
 * Why a list entry can't be saved yet, as the error of its control.
 * `incomplete` is a field still to fill ("Änderung offen"), `invalid` a wrong one ("Nicht gespeichert").
 */
export type ListProblem = { kind: 'incomplete' | 'invalid'; reason: string };

const incomplete = (reason: string): ValidationErrors => ({
  problem: { kind: 'incomplete', reason } satisfies ListProblem,
});
const invalid = (reason: string): ValidationErrors => ({
  problem: { kind: 'invalid', reason } satisfies ListProblem,
});

function requiredText(reason: string): ValidatorFn {
  return (control) => (String(control.value ?? '').trim() ? null : incomplete(reason));
}

/** "03/2022" or "03.2022" as `2022-03`, null for anything else. */
export function parseMonth(text: string): string | null {
  const match = /^(\d{1,2})[/.](\d{4})$/.exec(text.trim());
  if (!match) {
    return null;
  }
  const month = Number(match[1]);
  return month >= 1 && month <= 12 ? `${match[2]}-${String(month).padStart(2, '0')}` : null;
}

/** `2022-03` as "03/2022". */
export function formatMonth(date: string | null): string {
  return date ? `${date.slice(5, 7)}/${date.slice(0, 4)}` : '';
}

const monthFormat: ValidatorFn = (control) => {
  const text = String(control.value ?? '').trim();
  return text === '' || parseMonth(text) !== null
    ? null
    : invalid('Bitte das Datum als MM/JJJJ eingeben, z. B. 03/2022.');
};

/** Checks the station's dates together once both fields can be read. */
const stationDates: ValidatorFn = (group) => {
  const { startDate, endDate } = (group as StationGroup).getRawValue();
  const start = parseMonth(startDate);
  const end = endDate.trim() ? parseMonth(endDate) : null;
  if (start === null) {
    return null;
  }
  const currentYear = new Date().getFullYear();
  const isPlausible = (date: string | null) =>
    date === null ||
    (Number(date.slice(0, 4)) >= MIN_STATION_YEAR && Number(date.slice(0, 4)) <= currentYear);
  if (!isPlausible(start) || !isPlausible(end)) {
    return invalid(
      `Die Daten einer Station müssen zwischen ${MIN_STATION_YEAR} und dem aktuellen Jahr liegen.`,
    );
  }
  return end !== null && end < start
    ? invalid('Eine Station darf nicht enden, bevor sie beginnt.')
    : null;
};

/** The array's entries must differ in the key, like the backend's check regardless of case. */
function unique<T>(key: (value: T) => string, reason: string): ValidatorFn {
  return (array) => {
    const keys = (array as FormArray).getRawValue().map((value: T) => key(value));
    return new Set(keys).size === keys.length ? null : invalid(reason);
  };
}

export const educationKey = (education: { degreeType: DegreeType; fieldOfStudy: string }) =>
  `${education.degreeType} ${education.fieldOfStudy.trim().toLowerCase()}`;
export const skillKey = (skill: { name: string }) => skill.name.trim().toLowerCase();

export type LanguageGroup = FormGroup<{
  name: FormControl<LanguageName>;
  level: FormControl<LanguageLevel>;
}>;
export type EducationGroup = FormGroup<{
  degreeType: FormControl<DegreeType>;
  fieldOfStudy: FormControl<string>;
}>;
/** Dates as typed, "MM/JJJJ", converted when saved. */
export type StationGroup = FormGroup<{
  employer: FormControl<string>;
  role: FormControl<string>;
  startDate: FormControl<string>;
  endDate: FormControl<string>;
  description: FormControl<string>;
}>;
export type SkillGroup = FormGroup<{
  name: FormControl<string>;
  level: FormControl<SkillLevel>;
}>;

export function languageGroup(language: Language): LanguageGroup {
  return new FormGroup({
    name: new FormControl(language.name, { nonNullable: true }),
    level: new FormControl(language.level, { nonNullable: true }),
  });
}

export function educationGroup(education: Education): EducationGroup {
  return new FormGroup({
    degreeType: new FormControl(education.degreeType, { nonNullable: true }),
    fieldOfStudy: new FormControl(education.fieldOfStudy, {
      nonNullable: true,
      validators: requiredText('Bei einem Abschluss fehlt das Fach.'),
    }),
  });
}

export function stationGroup(station: CareerStation | null): StationGroup {
  return new FormGroup(
    {
      employer: new FormControl(station?.employer ?? '', {
        nonNullable: true,
        validators: requiredText('Bei einer Station fehlt der Arbeitgeber.'),
      }),
      role: new FormControl(station?.role ?? '', {
        nonNullable: true,
        validators: requiredText('Bei einer Station fehlt die Rolle.'),
      }),
      startDate: new FormControl(formatMonth(station?.startDate ?? null), {
        nonNullable: true,
        validators: [requiredText('Bei einer Station fehlt der Beginn.'), monthFormat],
      }),
      endDate: new FormControl(formatMonth(station?.endDate ?? null), {
        nonNullable: true,
        validators: monthFormat,
      }),
      description: new FormControl(station?.description ?? '', { nonNullable: true }),
    },
    { validators: stationDates },
  );
}

export function skillGroup(skill: Skill): SkillGroup {
  return new FormGroup({
    name: new FormControl(skill.name, {
      nonNullable: true,
      validators: requiredText('Bei einem Skill fehlt der Name.'),
    }),
    level: new FormControl(skill.level, { nonNullable: true }),
  });
}

export function languageArray(): FormArray<LanguageGroup> {
  return new FormArray<LanguageGroup>([]);
}

export function educationArray(): FormArray<EducationGroup> {
  return new FormArray<EducationGroup>(
    [],
    unique(educationKey, 'Jeder Abschluss darf nur einmal vorkommen.'),
  );
}

export function stationArray(): FormArray<StationGroup> {
  return new FormArray<StationGroup>([]);
}

export function skillArray(): FormArray<SkillGroup> {
  return new FormArray<SkillGroup>([], unique(skillKey, 'Jeder Skill darf nur einmal vorkommen.'));
}

/** Replaces the rows without events, for loading a profile. */
export function fillArray<T extends AbstractControl>(array: FormArray<T>, rows: T[]): void {
  array.clear({ emitEvent: false });
  for (const row of rows) {
    array.push(row, { emitEvent: false });
  }
  array.updateValueAndValidity({ emitEvent: false });
}

/** The first problem in the control or below it, depth first, the control's own last. */
export function firstProblem(control: AbstractControl): ListProblem | null {
  if (control instanceof FormGroup || control instanceof FormArray) {
    for (const child of Object.values(control.controls) as AbstractControl[]) {
      const problem = firstProblem(child);
      if (problem !== null) {
        return problem;
      }
    }
  }
  return (control.errors?.['problem'] as ListProblem | undefined) ?? null;
}

/** The control has a problem the user should see marked, once they left it. */
export function isMarked(control: AbstractControl): boolean {
  return control.touched && firstProblem(control) !== null;
}

export function toStation(value: StationGroup['value']): CareerStation {
  const description = value.description?.trim() ?? '';
  const endDate = value.endDate?.trim() ? parseMonth(value.endDate) : null;
  return {
    employer: value.employer?.trim() ?? '',
    role: value.role?.trim() ?? '',
    startDate: parseMonth(value.startDate ?? '') ?? '',
    endDate,
    description: description || null,
  };
}
