/**
 * Deterministic rotating hosting schedule (Lịch Cầu Đương / Đăng Cai Lễ Giỗ)
 * across clan branches or DFS-ordered living family households.
 */

const PARENT_TYPES = new Set([
  'biological_parent',
  'adoptive_parent',
  'informal_adoptive',
  'step_parent',
  'foster_parent',
  'surrogate_parent',
])

export interface CauDuongBranchLike {
  id: number
  name: string
}

export interface CauDuongPersonLike {
  id: number
  ho?: string | null
  ten_dem?: string | null
  ten: string
  full_name?: string | null
  gender?: string | null
  is_alive: boolean
  birth_order?: number | null
  generation_number?: number | null
}

export interface CauDuongRelationshipLike {
  relationship_type: string
  from_person?: { id: number } | null
  to_person?: { id: number } | null
  from_person_id?: number | null
  to_person_id?: number | null
}

export interface CauDuongUnit {
  id: string
  person_id?: number
  order: number
  label: string
  subtitle: string
}

export interface CauDuongScheduleEntry {
  year: number
  host: CauDuongUnit
  backup: CauDuongUnit | null
}

export interface CauDuongScheduleResult {
  start_year: number
  unit_source: 'branches' | 'households'
  units: CauDuongUnit[]
  schedule: CauDuongScheduleEntry[]
}

export interface CauDuongScheduleOptions {
  branches?: CauDuongBranchLike[]
  persons?: CauDuongPersonLike[]
  relationships?: CauDuongRelationshipLike[]
  /** Base year to start listing schedule entries from (defaults to current year). */
  baseYear?: number
  /** Rotation origin year (defaults to baseYear). */
  startYear?: number | null
  /** Number of years to generate (clamped 1..10, default 5). */
  years?: number
}

function relFromId(r: CauDuongRelationshipLike): number | null {
  return r.from_person?.id ?? r.from_person_id ?? null
}

function relToId(r: CauDuongRelationshipLike): number | null {
  return r.to_person?.id ?? r.to_person_id ?? null
}

function personName(p: CauDuongPersonLike): string {
  if (p.full_name?.trim()) return p.full_name.trim()
  return [p.ho, p.ten_dem, p.ten]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(' ')
}

function resolveHostingUnits(
  branches: CauDuongBranchLike[],
  persons: CauDuongPersonLike[],
  relationships: CauDuongRelationshipLike[],
): { unitSource: 'branches' | 'households'; units: CauDuongUnit[] } {
  if (branches.length > 0) {
    const sorted = [...branches].sort((a, b) => a.id - b.id)
    return {
      unitSource: 'branches',
      units: sorted.map((b, idx) => ({
        id: `branch-${b.id}`,
        order: idx + 1,
        label: b.name,
        subtitle: 'Chi / Nhánh dòng họ',
      })),
    }
  }

  if (persons.length === 0) {
    return { unitSource: 'households', units: [] }
  }

  const sortedPersons = [...persons].sort((a, b) => {
    const bo = (a.birth_order ?? 0) - (b.birth_order ?? 0)
    return bo !== 0 ? bo : a.id - b.id
  })
  const personsById = new Map(sortedPersons.map((p) => [p.id, p]))
  const childrenOf = new Map<number, number[]>()
  const parentsOf = new Map<number, number[]>()

  for (const r of relationships) {
    if (!PARENT_TYPES.has(r.relationship_type)) continue
    const fromId = relFromId(r)
    const toId = relToId(r)
    if (fromId == null || toId == null) continue
    if (!personsById.has(fromId) || !personsById.has(toId)) continue

    const kids = childrenOf.get(fromId) ?? []
    kids.push(toId)
    childrenOf.set(fromId, kids)

    const pars = parentsOf.get(toId) ?? []
    pars.push(fromId)
    parentsOf.set(toId, pars)
  }

  let roots = sortedPersons.filter((p) => (parentsOf.get(p.id)?.length ?? 0) === 0)
  if (roots.length === 0) roots = [sortedPersons[0]]

  const visited = new Set<number>()
  const orderedLiving: CauDuongPersonLike[] = []

  const dfs = (pid: number) => {
    if (visited.has(pid)) return
    visited.add(pid)
    const person = personsById.get(pid)
    if (person?.is_alive) orderedLiving.push(person)

    const kids = [...(childrenOf.get(pid) ?? [])].sort((a, b) => {
      const pa = personsById.get(a)
      const pb = personsById.get(b)
      const bo = (pa?.birth_order ?? 0) - (pb?.birth_order ?? 0)
      return bo !== 0 ? bo : a - b
    })
    for (const cid of kids) dfs(cid)
  }

  for (const root of roots) dfs(root.id)
  for (const p of sortedPersons) dfs(p.id)

  // Prefer living male representatives, falling back to all living members (cap at 12)
  const males = orderedLiving.filter((p) => p.gender === 'male')
  const picked = (males.length > 0 ? males : orderedLiving).slice(0, 12)

  return {
    unitSource: 'households',
    units: picked.map((p, idx) => ({
      id: `person-${p.id}`,
      person_id: p.id,
      order: idx + 1,
      label: `Gia đình ${personName(p)}`,
      subtitle: p.generation_number
        ? `Đời thứ ${p.generation_number}`
        : 'Đại diện hộ gia đình',
    })),
  }
}

/**
 * Compute deterministic Cầu Đương rotation schedule for `years` consecutive years.
 */
export function buildCauDuongSchedule(
  options: CauDuongScheduleOptions,
): CauDuongScheduleResult {
  const baseYear = Math.trunc(options.baseYear ?? new Date().getFullYear())
  const years = Math.max(1, Math.min(10, Math.trunc(options.years ?? 5)))
  const startYear =
    options.startYear != null && Number.isFinite(options.startYear)
      ? Math.trunc(options.startYear)
      : baseYear

  const { unitSource, units } = resolveHostingUnits(
    options.branches ?? [],
    options.persons ?? [],
    options.relationships ?? [],
  )

  const schedule: CauDuongScheduleEntry[] =
    units.length === 0
      ? []
      : Array.from({ length: years }, (_, offset) => {
          const yr = baseYear + offset
          const idx = (((yr - startYear) % units.length) + units.length) % units.length
          const nextIdx = (idx + 1) % units.length
          return {
            year: yr,
            host: units[idx],
            backup: units.length > 1 ? units[nextIdx] : null,
          }
        })

  return {
    start_year: startYear,
    unit_source: unitSource,
    units,
    schedule,
  }
}
