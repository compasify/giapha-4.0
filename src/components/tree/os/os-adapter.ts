import type { FamilyChartDatum } from '@/lib/transforms/family-chart-transform';
import type { OsAdjacency, OsPerson, OsSpouseData } from './os-types';

function childCount(
  d: FamilyChartDatum,
  byId: Map<string, FamilyChartDatum>,
): number {
  return d.rels.children.filter((id) => byId.has(id)).length;
}

function pickBloodlinePrimary(
  cluster: FamilyChartDatum[],
  byId: Map<string, FamilyChartDatum>,
): FamilyChartDatum {
  return [...cluster].sort((a, b) => {
    const ca = childCount(a, byId);
    const cb = childCount(b, byId);
    if (ca !== cb) return cb - ca;
    const ma = a.data.gender === 'M' ? 0 : 1;
    const mb = b.data.gender === 'M' ? 0 : 1;
    if (ma !== mb) return ma - mb;
    const ya = a.data.birth_year ?? 9999;
    const yb = b.data.birth_year ?? 9999;
    if (ya !== yb) return ya - yb;
    return a.id.localeCompare(b.id);
  })[0];
}

export function selectBloodlineRoots(data: FamilyChartDatum[]): {
  bloodlineRootIds: string[];
  inLawIds: Set<string>;
} {
  const byId = new Map(data.map((d) => [d.id, d]));
  const hasParentInTree = (id: string) => {
    const p = byId.get(id);
    return !!p?.rels.parents.some((pid) => byId.has(pid));
  };

  const noParents = data.filter((d) => !hasParentInTree(d.id));
  const claimed = new Set<string>();
  const bloodlineRootIds: string[] = [];
  const inLawIds = new Set<string>();

  for (const p of noParents) {
    if (claimed.has(p.id)) continue;

    const spousesInTree = p.rels.spouses.filter((sid) => byId.has(sid));
    const spousesWithParents = spousesInTree.filter((sid) =>
      hasParentInTree(sid),
    );
    const spousesNoParents = spousesInTree.filter(
      (sid) => !hasParentInTree(sid),
    );

    if (spousesWithParents.length > 0 && spousesNoParents.length === 0) {
      claimed.add(p.id);
      inLawIds.add(p.id);
      continue;
    }

    const clusterIds: string[] = [];
    const q = [p.id];
    const seen = new Set<string>([p.id]);
    while (q.length) {
      const id = q.shift()!;
      const person = byId.get(id);
      if (!person || hasParentInTree(id)) continue;
      clusterIds.push(id);
      for (const sid of person.rels.spouses) {
        if (seen.has(sid) || !byId.has(sid)) continue;
        if (hasParentInTree(sid)) continue;
        seen.add(sid);
        q.push(sid);
      }
    }

    const cluster = clusterIds.map((id) => byId.get(id)!).filter(Boolean);
    if (cluster.length === 0) continue;
    const primary = pickBloodlinePrimary(cluster, byId);
    bloodlineRootIds.push(primary.id);
    for (const m of cluster) {
      claimed.add(m.id);
      if (m.id !== primary.id) inLawIds.add(m.id);
    }
  }

  bloodlineRootIds.sort((a, b) => {
    const pa = byId.get(a)!;
    const pb = byId.get(b)!;
    const ca = childCount(pa, byId);
    const cb = childCount(pb, byId);
    if (ca !== cb) return cb - ca;
    const ya = pa.data.birth_year ?? 9999;
    const yb = pb.data.birth_year ?? 9999;
    if (ya !== yb) return ya - yb;
    return a.localeCompare(b);
  });

  for (const d of data) {
    if (hasParentInTree(d.id)) continue;
    if (bloodlineRootIds.includes(d.id)) continue;
    if (d.rels.spouses.some((sid) => byId.has(sid))) inLawIds.add(d.id);
  }

  return { bloodlineRootIds, inLawIds };
}

function toOsPerson(
  d: FamilyChartDatum,
  byId: Map<string, FamilyChartDatum>,
  inLawIds: Set<string>,
  bloodlineRootIds: Set<string>,
): OsPerson {
  const hasParents = d.rels.parents.some((id) => byId.has(id));
  const is_in_law =
    inLawIds.has(d.id) ||
    (!hasParents && !bloodlineRootIds.has(d.id) && d.rels.spouses.length > 0);

  return {
    id: d.id,
    full_name:
      d.data.full_name ||
      [d.data.ho, d.data.ten_dem, d.data.ten].filter(Boolean).join(' ') ||
      '(Không rõ)',
    gender: d.data.gender === 'F' ? 'female' : 'male',
    birth_year: d.data.birth_year,
    death_year: d.data.death_year,
    is_deceased: !d.data.is_alive,
    is_in_law,
    birth_order: d.data.birth_order ?? null,
    generation: d.data.generation_number,
    avatar_url: d.data.avatar,
  };
}

export function chartDataToOsGraph(data: FamilyChartDatum[]): {
  personsMap: Map<string, OsPerson>;
  adj: OsAdjacency;
  roots: OsPerson[];
} {
  const byId = new Map(data.map((d) => [d.id, d]));
  const { bloodlineRootIds, inLawIds } = selectBloodlineRoots(data);
  const bloodlineRootSet = new Set(bloodlineRootIds);

  const personsMap = new Map<string, OsPerson>();
  for (const d of data) {
    personsMap.set(d.id, toOsPerson(d, byId, inLawIds, bloodlineRootSet));
  }

  const spousesByPersonId = new Map<string, OsSpouseData[]>();
  const childrenByPersonId = new Map<string, OsPerson[]>();

  for (const d of data) {
    const spouses: OsSpouseData[] = [];
    for (const sid of d.rels.spouses) {
      const sp = personsMap.get(sid);
      if (sp) spouses.push({ person: sp });
    }
    spousesByPersonId.set(d.id, spouses);

    const children: OsPerson[] = [];
    for (const cid of d.rels.children) {
      const ch = personsMap.get(cid);
      if (ch) children.push(ch);
    }
    children.sort((a, b) => {
      const ao = a.birth_order ?? Infinity;
      const bo = b.birth_order ?? Infinity;
      if (ao !== bo) return ao - bo;
      return (a.birth_year ?? Infinity) - (b.birth_year ?? Infinity);
    });
    childrenByPersonId.set(d.id, children);
  }

  const roots = bloodlineRootIds
    .map((id) => personsMap.get(id)!)
    .filter(Boolean);

  const fallbackRoots =
    roots.length > 0
      ? roots
      : data[0]
        ? [personsMap.get(data[0].id)!]
        : [];

  return {
    personsMap,
    adj: { spousesByPersonId, childrenByPersonId },
    roots: fallbackRoots,
  };
}
