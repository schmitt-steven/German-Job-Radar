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
