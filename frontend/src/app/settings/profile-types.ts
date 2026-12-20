/** The profile of `GET` and `PUT /api/profile`, the fields built so far. */
export interface UserProfile {
  /** At most one entry for now, empty while no term is set. */
  searchTerms: string[];
  /** Set together with `locationName`, both null while no place is picked. */
  locationPlz: string | null;
  locationName: string | null;
  /** 1 to 100 km, null until the user sets it. */
  searchRadius: number | null;
  /** "Zeitarbeit ausblenden", leaves Zeitarbeit out of later searches. */
  isTemporaryAgencyWorkExcluded: boolean;
  /** Null until the user picks one. */
  level: CareerLevel | null;
  /** Whole years, 0 or more, null until the user sets it. */
  yearsExperience: number | null;
  /** Each language at most once, in the user's order. */
  languages: Language[];
  /** At most 10, each degree type and subject at most once regardless of case, in the user's order. */
  educations: Education[];
  /** At most 10, in the user's order. */
  careerStations: CareerStation[];
  /** Each name at most once regardless of case, at most 50 characters, in the user's order. */
  skills: Skill[];
  /** Each text at most once regardless of kind or case, at most 100 characters, in the user's order. */
  preferences: Preference[];
}

/** Only the fields of `UserProfile`, without the `version`s `GET` also returns. */
export function profileFields(profile: UserProfile): UserProfile {
  return {
    searchTerms: profile.searchTerms,
    locationPlz: profile.locationPlz,
    locationName: profile.locationName,
    searchRadius: profile.searchRadius,
    isTemporaryAgencyWorkExcluded: profile.isTemporaryAgencyWorkExcluded,
    level: profile.level,
    yearsExperience: profile.yearsExperience,
    languages: profile.languages,
    educations: profile.educations,
    careerStations: profile.careerStations,
    skills: profile.skills,
    preferences: profile.preferences,
  };
}

export type CareerLevel = 'JUNIOR' | 'MID' | 'SENIOR' | 'LEAD' | 'PRINCIPAL';

/** The languages the backend accepts, its `LanguageName` enum. */
export const LANGUAGE_NAMES = [
  'GERMAN',
  'ENGLISH',
  'FRENCH',
  'SPANISH',
  'ITALIAN',
  'DUTCH',
  'POLISH',
  'RUSSIAN',
  'UKRAINIAN',
  'TURKISH',
  'ARABIC',
  'CHINESE',
] as const;
export type LanguageName = (typeof LANGUAGE_NAMES)[number];

/** Grundkenntnisse (A1-A2), Fortgeschrittene (B1), Sehr gute (B2-C1), Muttersprache (C2). */
export type LanguageLevel = 'BASIC' | 'ADVANCED' | 'VERY_GOOD' | 'NATIVE';

export interface Language {
  name: LanguageName;
  level: LanguageLevel;
}

export type DegreeType = 'AUSBILDUNG' | 'BACHELOR' | 'MASTER' | 'DIPLOM' | 'PROMOTION' | 'OTHER';

/** `fieldOfStudy` is the subject, or the trade for an Ausbildung, at most 100 characters. */
export interface Education {
  degreeType: DegreeType;
  fieldOfStudy: string;
}

/** A job the user held. Dates are `YYYY-MM`, `endDate` is null for the current job. */
export interface CareerStation {
  /** At most 100 characters, like `role`. */
  employer: string;
  role: string;
  startDate: string;
  /** Not before `startDate`. */
  endDate: string | null;
  /** At most 2000 characters, null if empty. */
  description: string | null;
}

/** "fehlt mir" (a known gap), Grundkenntnisse, Erfahren, Experte. */
export type SkillLevel = 'MISSING' | 'BASICS' | 'EXPERIENCED' | 'EXPERT';

export interface Skill {
  name: string;
  level: SkillLevel;
}

export type PreferenceKind = 'MUST_HAVE' | 'NO_GO' | 'NICE_TO_HAVE';

/** Phrased positively, e.g. the no-go "Reine Remote-Stelle" instead of the must-have "kein Remote". */
export interface Preference {
  kind: PreferenceKind;
  text: string;
}

/** A suggestion of `GET /api/places`, a bare place with its representative PLZ or a PLZ + place pair. */
export interface PlaceSuggestion {
  plz: string;
  name: string;
  /** The Landkreis, only set when the place name occurs in several. */
  district: string | null;
  isPlaceOnly: boolean;
}

/** The place of the profile, a PLZ + place pair from the places table. */
export interface ProfilePlace {
  plz: string;
  name: string;
}
