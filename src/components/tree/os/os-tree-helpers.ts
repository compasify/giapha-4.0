import type {
  OsAdjacency,
  OsPerson,
  OsSpouseData,
  OsTreeFilters,
} from './os-types';

export function getFilteredTreeData(
  personId: string,
  personsMap: Map<string, OsPerson>,
  adj: OsAdjacency,
  filters: OsTreeFilters,
) {
  let spousesList = adj.spousesByPersonId.get(personId) || [];
  spousesList = spousesList.filter((s) => {
    if (filters.hideDaughtersInLaw && s.person.gender === 'female')
      return false;
    if (filters.hideSonsInLaw && s.person.gender === 'male') return false;
    if (filters.hideMales && s.person.gender === 'male') return false;
    if (filters.hideFemales && s.person.gender === 'female') return false;
    return true;
  });

  let childrenList = adj.childrenByPersonId.get(personId) || [];
  childrenList = childrenList.filter((c) => {
    if (filters.hideDaughters && c.gender === 'female') return false;
    if (filters.hideSons && c.gender === 'male') return false;
    if (filters.hideMales && c.gender === 'male') return false;
    if (filters.hideFemales && c.gender === 'female') return false;
    return true;
  });

  return {
    person: personsMap.get(personId) ?? null,
    spouses: spousesList as OsSpouseData[],
    children: childrenList,
  };
}

export function dedupeChildrenUnderBloodline(
  personId: string,
  children: OsPerson[],
  adj: OsAdjacency,
  personsMap: Map<string, OsPerson>,
): OsPerson[] {
  return children.filter((child) => {
    const claimants: string[] = [];
    for (const [pid, kids] of adj.childrenByPersonId) {
      if (kids.some((k) => k.id === child.id)) claimants.push(pid);
    }
    if (claimants.length <= 1)
      return claimants[0] === personId || claimants.length === 0;

    const sorted = [...claimants].sort((a, b) => {
      const pa = personsMap.get(a);
      const pb = personsMap.get(b);
      const aIn = pa?.is_in_law ? 1 : 0;
      const bIn = pb?.is_in_law ? 1 : 0;
      if (aIn !== bIn) return aIn - bIn;
      return a.localeCompare(b);
    });
    return sorted[0] === personId;
  });
}
