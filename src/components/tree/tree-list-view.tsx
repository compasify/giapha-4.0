'use client';

import { useMemo } from 'react';
import { Calendar } from 'lucide-react';
import type { FamilyChartDatum } from '@/lib/transforms/family-chart-transform';
import { TREE_CANVAS_TOP_PAD } from '@/lib/tree/tree-display-modes';
import { cn } from '@/lib/utils';
import { TreePersonAvatar } from './tree-avatar-helpers';

type Props = {
  data: FamilyChartDatum[];
  onPersonClick?: (personId: number) => void;
  onPersonNameClick?: (personId: number) => void;
  className?: string;
};

type Enriched = FamilyChartDatum & {
  _gen: number;
  _familyId: string;
  _inLaw: boolean;
};

function displayName(d: FamilyChartDatum): string {
  return (
    d.data.full_name ||
    [d.data.ho, d.data.ten_dem, d.data.ten].filter(Boolean).join(' ') ||
    '(Không rõ)'
  );
}

function shortName(d: FamilyChartDatum): string {
  const full = displayName(d).trim();
  const parts = full.split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return full;
  return parts.slice(-2).join(' ');
}

function lifespan(d: FamilyChartDatum): string {
  const b = d.data.birth_year;
  const death = d.data.is_alive ? null : d.data.death_year;
  if (b == null && death == null) return '…';
  if (b != null && death != null) return `${b} → ${death}`;
  if (b != null) return String(b);
  return death != null ? `† ${death}` : '…';
}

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

function computeGenerations(data: FamilyChartDatum[]): {
  gen: Map<string, number>;
  inLaw: Set<string>;
  bloodlineRoots: string[];
} {
  const byId = new Map(data.map((d) => [d.id, d]));
  const gen = new Map<string, number>();
  const inLaw = new Set<string>();

  const noParents = data.filter(
    (d) => !d.rels.parents.some((pid) => byId.has(pid)),
  );
  const hasParentInTree = (id: string) => {
    const p = byId.get(id);
    return !!p?.rels.parents.some((pid) => byId.has(pid));
  };

  const claimed = new Set<string>();
  const bloodlineRoots: string[] = [];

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
      inLaw.add(p.id);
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
    bloodlineRoots.push(primary.id);
    for (const m of cluster) {
      claimed.add(m.id);
      if (m.id !== primary.id) inLaw.add(m.id);
    }
  }

  bloodlineRoots.sort((a, b) => {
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

  for (const id of bloodlineRoots) {
    const d = byId.get(id)!;
    if (d.data.generation_number != null && d.data.generation_number > 0) {
      gen.set(id, d.data.generation_number);
    } else {
      gen.set(id, 1);
    }
  }

  const queue = [...bloodlineRoots];
  const visited = new Set<string>(bloodlineRoots);

  while (queue.length) {
    const id = queue.shift()!;
    const g = gen.get(id);
    if (g == null) continue;
    const person = byId.get(id);
    if (!person) continue;

    for (const sid of person.rels.spouses) {
      if (!byId.has(sid)) continue;
      if (!gen.has(sid)) {
        gen.set(sid, g);
        if (
          !bloodlineRoots.includes(sid) &&
          !byId.get(sid)!.rels.parents.some((p) => byId.has(p))
        ) {
          inLaw.add(sid);
        }
      }
      if (!visited.has(sid)) {
        visited.add(sid);
        queue.push(sid);
      }
    }

    for (const cid of person.rels.children) {
      if (!byId.has(cid)) continue;
      const childGen = g + 1;
      const existing = gen.get(cid);
      if (existing == null) {
        gen.set(cid, childGen);
        visited.add(cid);
        queue.push(cid);
      } else if (childGen < existing && !bloodlineRoots.includes(cid)) {
        gen.set(cid, childGen);
        queue.push(cid);
      } else if (!visited.has(cid)) {
        visited.add(cid);
        queue.push(cid);
      }
    }
  }

  let changed = true;
  let guard = 0;
  while (changed && guard < data.length * 2) {
    changed = false;
    guard++;
    for (const d of data) {
      if (bloodlineRoots.includes(d.id)) continue;
      const parentGens = d.rels.parents
        .map((pid) => gen.get(pid))
        .filter((x): x is number => x != null);
      if (parentGens.length === 0) continue;
      const childGen = Math.max(...parentGens) + 1;
      const existing = gen.get(d.id);
      if (existing !== childGen) {
        gen.set(d.id, childGen);
        changed = true;
      }
    }
  }

  for (const d of data) {
    if (gen.has(d.id)) continue;
    const spouseGens = d.rels.spouses
      .map((sid) => gen.get(sid))
      .filter((x): x is number => x != null);
    if (spouseGens.length) {
      gen.set(d.id, Math.min(...spouseGens));
      inLaw.add(d.id);
    } else {
      gen.set(d.id, 1);
    }
  }

  for (const d of data) {
    const hasParent = d.rels.parents.some((pid) => byId.has(pid));
    if (hasParent) {
      inLaw.delete(d.id);
      continue;
    }
    if (bloodlineRoots.includes(d.id)) {
      inLaw.delete(d.id);
      continue;
    }
    if (d.rels.spouses.some((sid) => byId.has(sid))) {
      inLaw.add(d.id);
    }
  }

  return { gen, inLaw, bloodlineRoots };
}

function getFamilyId(
  personId: string,
  byId: Map<string, FamilyChartDatum>,
  bloodlineRoots: string[],
): string {
  const person = byId.get(personId);
  if (!person) return `solo_${personId}`;

  const parents = person.rels.parents.filter((id) => byId.has(id));
  if (parents.length > 0) {
    return `parents_${[...parents].sort().join('_')}`;
  }

  const cluster = new Set<string>([personId]);
  const q = [personId];
  while (q.length) {
    const id = q.shift()!;
    const p = byId.get(id);
    if (!p) continue;
    for (const sid of p.rels.spouses) {
      if (!byId.has(sid) || cluster.has(sid)) continue;
      const sp = byId.get(sid)!;
      if (sp.rels.parents.some((pid) => byId.has(pid))) continue;
      cluster.add(sid);
      q.push(sid);
    }
  }

  const rootInCluster = bloodlineRoots.find((r) => cluster.has(r));
  if (rootInCluster) return `root_${rootInCluster}`;

  for (const sid of person.rels.spouses) {
    const sp = byId.get(sid);
    if (!sp) continue;
    const spParents = sp.rels.parents.filter((id) => byId.has(id));
    if (spParents.length > 0) {
      return `parents_${[...spParents].sort().join('_')}`;
    }
    if (bloodlineRoots.includes(sid)) return `root_${sid}`;
  }

  return `solo_${[...cluster].sort()[0]}`;
}

export function TreeListView({
  data,
  onPersonClick,
  onPersonNameClick,
  className,
}: Props) {
  const byId = useMemo(() => new Map(data.map((d) => [d.id, d])), [data]);

  const { gen: genMap, inLaw: inLawSet, bloodlineRoots } = useMemo(
    () => computeGenerations(data),
    [data],
  );

  const spousesOf = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const d of data) {
      m.set(
        d.id,
        d.rels.spouses.filter((id) => byId.has(id)),
      );
    }
    return m;
  }, [data, byId]);

  const parentsOf = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const d of data) {
      m.set(
        d.id,
        d.rels.parents.filter((id) => byId.has(id)),
      );
    }
    return m;
  }, [data, byId]);

  const enriched = useMemo((): Enriched[] => {
    return data.map((d) => ({
      ...d,
      _gen: genMap.get(d.id) ?? 1,
      _familyId: getFamilyId(d.id, byId, bloodlineRoots),
      _inLaw: inLawSet.has(d.id),
    }));
  }, [data, genMap, byId, bloodlineRoots, inLawSet]);

  const generations = useMemo(() => {
    const map = new Map<number, Enriched[]>();
    for (const r of enriched) {
      if (!map.has(r._gen)) map.set(r._gen, []);
      map.get(r._gen)!.push(r);
    }

    for (const [, people] of map) {
      people.sort((a, b) => {
        if (a._familyId !== b._familyId)
          return a._familyId.localeCompare(b._familyId);
        if (a._inLaw !== b._inLaw) return a._inLaw ? 1 : -1;
        const bo = (a.data.birth_order ?? 999) - (b.data.birth_order ?? 999);
        if (bo !== 0) return bo;
        return (a.data.birth_year ?? 9999) - (b.data.birth_year ?? 9999);
      });
    }

    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [enriched]);

  function familyLabel(
    members: Enriched[],
    famIndex: number,
    famCount: number,
  ): string | null {
    const core = members.find((m) => !m._inLaw) || members[0];
    const parentIds = parentsOf.get(core.id) || [];
    let parents = parentIds
      .map((id) => byId.get(id))
      .filter((p): p is FamilyChartDatum => !!p);
    if (parents.length === 0) {
      for (const m of members) {
        for (const sid of spousesOf.get(m.id) || []) {
          const sp = byId.get(sid);
          if (!sp) continue;
          const pp = sp.rels.parents.filter((id) => byId.has(id));
          if (pp.length) {
            parents = pp.map((id) => byId.get(id)!).filter(Boolean);
            break;
          }
        }
        if (parents.length) break;
      }
    }
    if (parents.length > 0) {
      return `Con của: ${parents.map(shortName).join(' & ')}`;
    }
    if (core && bloodlineRoots.includes(core.id)) {
      return `Tổ: ${shortName(core)}`;
    }
    if (famCount > 1) return `Gia đình ${famIndex + 1}`;
    return null;
  }

  function coupleGroups(members: Enriched[]): Enriched[][] {
    const placed = new Set<string>();
    const groups: Enriched[][] = [];
    for (const p of members) {
      if (placed.has(p.id)) continue;
      const group: Enriched[] = [p];
      placed.add(p.id);
      const queue = [p.id];
      while (queue.length) {
        const curr = queue.shift()!;
        for (const spId of spousesOf.get(curr) || []) {
          if (placed.has(spId)) continue;
          const sp = members.find((m) => m.id === spId);
          if (!sp) continue;
          group.push(sp);
          placed.add(spId);
          queue.push(spId);
        }
      }
      group.sort((a, b) => {
        if (a._inLaw !== b._inLaw) return a._inLaw ? 1 : -1;
        return (a.data.birth_year ?? 9999) - (b.data.birth_year ?? 9999);
      });
      groups.push(group);
    }
    return groups;
  }

  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col bg-gradient-to-b from-stone-50/80 to-white dark:from-stone-950 dark:to-stone-900',
        className,
      )}
    >
      <div
        className={cn(
          'min-h-0 flex-1 overflow-auto px-3 pb-6 sm:px-5 sm:pb-8',
          TREE_CANVAS_TOP_PAD,
        )}
      >
        {generations.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Chưa có thành viên trong phạm vi hiển thị.
          </p>
        ) : (
          <div className="mx-auto max-w-5xl space-y-12">
            {generations.map(([gen, persons]) => {
              const familiesMap = new Map<string, Enriched[]>();
              for (const p of persons) {
                if (!familiesMap.has(p._familyId))
                  familiesMap.set(p._familyId, []);
                familiesMap.get(p._familyId)!.push(p);
              }
              const familyEntries = Array.from(familiesMap.entries()).sort(
                (a, b) => {
                  const aRoot = a[1].some((m) =>
                    bloodlineRoots.includes(m.id),
                  );
                  const bRoot = b[1].some((m) =>
                    bloodlineRoots.includes(m.id),
                  );
                  if (aRoot !== bRoot) return aRoot ? -1 : 1;
                  return a[0].localeCompare(b[0]);
                },
              );

              return (
                <section key={gen} className="space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
                    <h3 className="inline-flex items-center gap-2 rounded-full border border-amber-200/50 bg-amber-50 px-4 py-1.5 text-base font-bold tracking-tight text-amber-900 shadow-sm dark:border-amber-900/40 dark:bg-amber-950/50 dark:text-amber-100">
                      Đời thứ {gen}
                      <span className="rounded-full bg-amber-100/90 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-amber-800/80 dark:bg-amber-900/50 dark:text-amber-200">
                        {persons.length}
                      </span>
                    </h3>
                    <div className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
                  </div>

                  <div className="space-y-10">
                    {familyEntries.map(([fid, members], famIdx) => {
                      const label = familyLabel(
                        members,
                        famIdx,
                        familyEntries.length,
                      );
                      const couples = coupleGroups(members);

                      return (
                        <div
                          key={fid}
                          className="relative rounded-[2rem] border border-stone-300 bg-white p-5 shadow-sm sm:rounded-[2.5rem] sm:p-8 dark:border-stone-700 dark:bg-stone-900/60"
                        >
                          {label && (
                            <div className="absolute -top-3 left-6 z-10 rounded-full border border-stone-300 bg-stone-100 px-3 py-0.5 text-xs font-bold tracking-wide text-stone-600 shadow-sm dark:border-stone-600 dark:bg-stone-800 dark:text-stone-300">
                              {label}
                            </div>
                          )}

                          <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
                            {couples.map((group, gIdx) => {
                              const isCouple = group.length > 1;
                              return (
                                <div
                                  key={gIdx}
                                  className={cn(
                                    'relative',
                                    group.length === 2 && 'md:col-span-2',
                                    group.length >= 3 &&
                                      'md:col-span-2 lg:col-span-3',
                                  )}
                                >
                                  {isCouple && (
                                    <div
                                      className="pointer-events-none absolute top-1/2 right-4 left-4 z-0 hidden h-px -translate-y-8 bg-stone-200 md:block dark:bg-stone-600"
                                      aria-hidden
                                    />
                                  )}
                                  <div
                                    className={cn(
                                      'relative z-10 grid grid-cols-1 gap-3',
                                      group.length === 2 && 'md:grid-cols-2',
                                      group.length >= 3 &&
                                        'md:grid-cols-2 lg:grid-cols-3',
                                    )}
                                  >
                                    {group.map((d, i) => (
                                      <PersonListCard
                                        key={d.id}
                                        d={d}
                                        gen={gen}
                                        showRing={isCouple && i > 0}
                                        onClick={() =>
                                          onPersonClick?.(Number(d.id))
                                        }
                                        onNameClick={() =>
                                          onPersonNameClick?.(Number(d.id))
                                        }
                                      />
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function PersonListCard({
  d,
  gen,
  showRing,
  onClick,
  onNameClick,
}: {
  d: Enriched;
  gen: number;
  showRing?: boolean;
  onClick: () => void;
  onNameClick?: () => void;
}) {
  const male = d.data.gender === 'M';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        'group relative flex cursor-pointer items-center gap-3.5 rounded-2xl border bg-card p-3.5 text-left shadow-xs transition-all duration-200',
        'hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md',
        male ? 'border-[#cde0e3]' : 'border-[#ebd2cf]',
        !d.data.is_alive && 'bg-muted/45',
      )}
    >
      {showRing && (
        <span className="absolute top-1/2 -left-2 z-20 hidden size-5 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-xs shadow-xs md:flex">
          💍
        </span>
      )}
      <TreePersonAvatar
        src={d.data.avatar}
        name={displayName(d)}
        ho={d.data.ho}
        ten={d.data.ten}
        gender={d.data.gender}
        isDeceased={!d.data.is_alive}
        seed={d.id}
        size="lg"
        className="ring-2 ring-background transition-transform duration-200 group-hover:scale-105"
      />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          title="Xem chi tiết"
          onClick={(e) => {
            e.stopPropagation();
            if (onNameClick) onNameClick();
            else onClick();
          }}
          className="block max-w-full truncate text-left text-sm font-semibold text-foreground underline-offset-2 transition-colors hover:text-primary hover:underline sm:text-base"
        >
          {displayName(d)}
        </button>
        <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-muted-foreground tabular-nums">
          <Calendar className="size-3 shrink-0 opacity-70" aria-hidden />
          {lifespan(d)}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {d._inLaw && (
            <span
              className={cn(
                'rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                male
                  ? 'border-[#b5d2d8] bg-[#edf6f6] text-[#164a57]'
                  : 'border-[#e4c1be] bg-[#fdf1ee] text-[#7c3236]',
              )}
            >
              {male ? 'Rể' : 'Dâu'}
            </span>
          )}
          {!d._inLaw && d.data.birth_order != null && d.data.birth_order > 0 && (
            <span className="rounded-md border border-amber-200/60 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
              {d.data.birth_order === 1
                ? 'Con trưởng'
                : `Con thứ ${d.data.birth_order}`}
            </span>
          )}
          <span className="rounded-md border border-emerald-200/60 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
            Đời thứ {gen}
          </span>
          {!d.data.is_alive && (
            <span className="rounded-md border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-stone-600">
              Đã mất
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
