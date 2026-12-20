/** Lightweight person model for Mindmap and Bubble Map tree views. */

export type OsGender = 'male' | 'female';

export type OsPerson = {
  id: string;
  full_name: string;
  gender: OsGender;
  birth_year: number | null;
  death_year: number | null;
  is_deceased: boolean;
  is_in_law: boolean;
  birth_order: number | null;
  generation: number | null;
  avatar_url: string | null;
};

export type OsSpouseData = {
  person: OsPerson;
  note?: string | null;
};

export type OsAdjacency = {
  spousesByPersonId: Map<string, OsSpouseData[]>;
  childrenByPersonId: Map<string, OsPerson[]>;
};

export type OsTreeFilters = {
  hideDaughtersInLaw: boolean;
  hideSonsInLaw: boolean;
  hideDaughters: boolean;
  hideSons: boolean;
  hideMales: boolean;
  hideFemales: boolean;
};

export const DEFAULT_OS_FILTERS: OsTreeFilters = {
  hideDaughtersInLaw: false,
  hideSonsInLaw: false,
  hideDaughters: false,
  hideSons: false,
  hideMales: false,
  hideFemales: false,
};
