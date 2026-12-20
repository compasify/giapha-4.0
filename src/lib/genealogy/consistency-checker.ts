/**
 * Data health audit & deterministic 1-based BFS generation calculator.
 * Ported from `amlich-backend/app/services/genealogy/consistency_checker.rb`.
 */

import {
  SPOUSE_RELATIONSHIP_TYPES,
  getDateYear,
  getPersonFullName,
  getRelFromId,
  getRelToId,
  type GenealogyPersonLike,
  type GenealogyRelationshipLike,
} from './types'

const PARENT_TYPES = new Set([
  'biological_parent',
  'adoptive_parent',
  'informal_adoptive',
  'step_parent',
  'foster_parent',
  'surrogate_parent',
])

const MIN_PARENT_AGE = 12
const MAX_LIVING_AGE = 115

export type ConsistencySeverity = 'error' | 'warning' | 'info'

export type ConsistencyIssueCode =
  | 'circular_ancestry'
  | 'missing_generation'
  | 'mismatched_generation'
  | 'death_before_birth'
  | 'unrealistic_living_age'
  | 'deceased_missing_death_date'
  | 'impossible_parent_age'
  | 'duplicate_name'
  | 'isolated_person'

export interface ConsistencyIssue {
  code: ConsistencyIssueCode
  severity: ConsistencySeverity
  title: string
  detail: string
  person_ids: number[]
  fixable: boolean
}

export interface ConsistencySummary {
  persons_count: number
  relationships_count: number
  score: number
  error_count: number
  warning_count: number
  info_count: number
  missing_generations_count: number
  mismatched_generations_count: number
}

export interface ConsistencyReport {
  summary: ConsistencySummary
  inferred_generations: Record<number, number>
  issues: ConsistencyIssue[]
}

export interface GenerationUpdate {
  personId: number
  previousGeneration: number | null
  newGeneration: number
}

export interface BfsGenerationsResult {
  inferred: Record<number, number>
  updates: GenerationUpdate[]
  updatedCount: number
  totalPersons: number
}

function normalizeName(str: string): string {
  return str.toLowerCase().replace(/\s+/g, ' ').trim()
}

function labelOf(person: GenealogyPersonLike | undefined): string {
  if (!person) return '(Không rõ)'
  const name = getPersonFullName(person)
  return name === '—' ? '(Không rõ)' : name
}

/**
 * Compute deterministic 1-based generation numbers using BFS from root ancestors,
 * propagating `spouse = same gen` and `child = parent + 1`.
 */
export function computeBfsGenerations(
  persons: GenealogyPersonLike[],
  relationships: GenealogyRelationshipLike[],
  options: { onlyMissing?: boolean } = {},
): BfsGenerationsResult {
  const onlyMissing = options.onlyMissing ?? false
  const sortedPersons = [...persons].sort((a, b) => a.id - b.id)

  if (sortedPersons.length === 0) {
    return { inferred: {}, updates: [], updatedCount: 0, totalPersons: 0 }
  }

  const personsById = new Map(sortedPersons.map((p) => [p.id, p]))
  const childrenOf = new Map<number, number[]>()
  const parentsOf = new Map<number, number[]>()
  const spousesOf = new Map<number, number[]>()

  for (const r of relationships) {
    const fromId = getRelFromId(r)
    const toId = getRelToId(r)
    if (fromId == null || toId == null) continue
    if (!personsById.has(fromId) || !personsById.has(toId)) continue

    if (PARENT_TYPES.has(r.relationship_type)) {
      const c = childrenOf.get(fromId) ?? []
      c.push(toId)
      childrenOf.set(fromId, c)

      const p = parentsOf.get(toId) ?? []
      p.push(fromId)
      parentsOf.set(toId, p)
    } else if (SPOUSE_RELATIONSHIP_TYPES.has(r.relationship_type)) {
      const s1 = spousesOf.get(fromId) ?? []
      s1.push(toId)
      spousesOf.set(fromId, s1)

      const s2 = spousesOf.get(toId) ?? []
      s2.push(fromId)
      spousesOf.set(toId, s2)
    }
  }

  // Roots: persons with no parents whose spouses also have no parents
  let roots = sortedPersons.filter(
    (p) =>
      (parentsOf.get(p.id)?.length ?? 0) === 0 &&
      (spousesOf.get(p.id) ?? []).every((sid) => (parentsOf.get(sid)?.length ?? 0) === 0),
  )
  if (roots.length === 0) {
    roots = sortedPersons.filter((p) => (parentsOf.get(p.id)?.length ?? 0) === 0)
  }
  if (roots.length === 0) {
    roots = [sortedPersons[0]]
  }

  const gen = new Map<number, number>()
  const queue: number[] = []

  for (const r of roots) {
    gen.set(r.id, 1)
    queue.push(r.id)
  }

  const maxIters = sortedPersons.length * 6
  let iters = 0
  while (queue.length > 0 && iters < maxIters) {
    iters++
    const curr = queue.shift()!
    const currGen = gen.get(curr)!

    for (const sid of spousesOf.get(curr) ?? []) {
      if (!gen.has(sid)) {
        gen.set(sid, currGen)
        queue.push(sid)
      }
    }

    for (const cid of childrenOf.get(curr) ?? []) {
      const nextGen = currGen + 1
      if (!gen.has(cid) || gen.get(cid)! < nextGen) {
        gen.set(cid, nextGen)
        queue.push(cid)
      }
    }
  }

  const inferred: Record<number, number> = {}
  const updates: GenerationUpdate[] = []

  for (const p of sortedPersons) {
    const resolved =
      gen.get(p.id) ??
      (p.generation_number && p.generation_number > 0 ? p.generation_number : 1)
    inferred[p.id] = resolved

    const currentGen = p.generation_number ?? null
    if (onlyMissing && currentGen != null && currentGen > 0) continue
    if (currentGen !== resolved) {
      updates.push({
        personId: p.id,
        previousGeneration: currentGen,
        newGeneration: resolved,
      })
    }
  }

  return {
    inferred,
    updates,
    updatedCount: updates.length,
    totalPersons: sortedPersons.length,
  }
}

/**
 * Audit a lineage for structural, chronological, duplicate, and completeness issues,
 * returning a 0–100 health score and inferred BFS generations.
 */
export function checkLineageConsistency(
  persons: GenealogyPersonLike[],
  relationships: GenealogyRelationshipLike[],
  options: { referenceYear?: number } = {},
): ConsistencyReport {
  const refYear = options.referenceYear ?? new Date().getFullYear()
  const sortedPersons = [...persons].sort((a, b) => a.id - b.id)
  const personsById = new Map(sortedPersons.map((p) => [p.id, p]))
  const parentEdges = relationships.filter((r) => PARENT_TYPES.has(r.relationship_type))

  const { inferred } = computeBfsGenerations(sortedPersons, relationships)
  const issues: ConsistencyIssue[] = []

  // 1. Circular ancestry (3-color DFS)
  {
    const childrenOf = new Map<number, number[]>()
    for (const r of parentEdges) {
      const fromId = getRelFromId(r)
      const toId = getRelToId(r)
      if (fromId == null || toId == null) continue
      const list = childrenOf.get(fromId) ?? []
      list.push(toId)
      childrenOf.set(fromId, list)
    }

    const state = new Map<number, 0 | 1 | 2>()
    const cycleSet = new Set<number>()

    const dfs = (node: number) => {
      state.set(node, 1)
      for (const nxt of childrenOf.get(node) ?? []) {
        const s = state.get(nxt) ?? 0
        if (s === 1) {
          cycleSet.add(node)
          cycleSet.add(nxt)
        } else if (s === 0) {
          dfs(nxt)
        }
      }
      state.set(node, 2)
    }

    for (const p of sortedPersons) {
      if ((state.get(p.id) ?? 0) === 0) dfs(p.id)
    }

    if (cycleSet.size > 0) {
      const cycleIds = Array.from(cycleSet)
      const names = cycleIds
        .slice(0, 5)
        .map((id) => labelOf(personsById.get(id)))
        .join(', ')
      issues.push({
        code: 'circular_ancestry',
        severity: 'error',
        title: 'Phát hiện vòng lặp quan hệ cha/mẹ – con',
        detail: `Các thành viên liên quan đến vòng lặp huyết thống: ${names}. Vui lòng kiểm tra lại quan hệ cha/mẹ.`,
        person_ids: cycleIds,
        fixable: false,
      })
    }
  }

  // 2. Missing & mismatched generations
  const missingGens = sortedPersons.filter(
    (p) => p.generation_number == null || p.generation_number <= 0,
  )
  if (missingGens.length > 0) {
    issues.push({
      code: 'missing_generation',
      severity: 'warning',
      title: `${missingGens.length} thành viên chưa có số Đời`,
      detail:
        'Thiếu số đời khiến Sách gia phả, Thống kê và chế độ Phân màu theo Đời không đầy đủ. Bấm "Tự động tính số đời" để cập nhật ngay.',
      person_ids: missingGens.map((p) => p.id),
      fixable: true,
    })
  }

  const mismatchedGens = sortedPersons.filter(
    (p) =>
      p.generation_number != null &&
      p.generation_number > 0 &&
      inferred[p.id] != null &&
      p.generation_number !== inferred[p.id],
  )
  if (mismatchedGens.length > 0) {
    const sample = mismatchedGens
      .slice(0, 3)
      .map(
        (p) =>
          `${labelOf(p)} (đang ghi Đời ${p.generation_number}, tính ra Đời ${inferred[p.id]})`,
      )
      .join('; ')
    issues.push({
      code: 'mismatched_generation',
      severity: 'info',
      title: `${mismatchedGens.length} thành viên lệch số Đời so với cấu trúc cây`,
      detail: `Ví dụ: ${sample}.`,
      person_ids: mismatchedGens.map((p) => p.id),
      fixable: true,
    })
  }

  // 3. Dates & parent-child age sanity
  for (const p of sortedPersons) {
    const bYear = getDateYear(p.birth_date)
    const dYear = getDateYear(p.death_date)

    if (bYear != null && dYear != null && dYear < bYear) {
      issues.push({
        code: 'death_before_birth',
        severity: 'error',
        title: `${labelOf(p)}: Năm mất (${dYear}) sớm hơn năm sinh (${bYear})`,
        detail: 'Cần kiểm tra lại ngày sinh hoặc ngày mất.',
        person_ids: [p.id],
        fixable: false,
      })
    }

    if (p.is_alive && bYear != null && refYear - bYear > MAX_LIVING_AGE) {
      issues.push({
        code: 'unrealistic_living_age',
        severity: 'warning',
        title: `${labelOf(p)}: Đang đánh dấu còn sống nhưng đã ${refYear - bYear} tuổi`,
        detail: `Sinh năm ${bYear}. Nếu cụ đã khuất, hãy bỏ chọn "Còn sống" và cập nhật ngày giỗ.`,
        person_ids: [p.id],
        fixable: false,
      })
    }
  }

  const missingDeath = sortedPersons.filter((p) => !p.is_alive && !p.death_date)
  if (missingDeath.length > 0) {
    issues.push({
      code: 'deceased_missing_death_date',
      severity: 'info',
      title: `${missingDeath.length} cụ đã khuất chưa có ngày mất / ngày giỗ`,
      detail:
        'Bổ sung ngày mất âm lịch để hệ thống tự động đưa vào Lịch Giỗ và nhắc hằng năm.',
      person_ids: missingDeath.map((p) => p.id),
      fixable: false,
    })
  }

  for (const r of parentEdges) {
    const fromId = getRelFromId(r)
    const toId = getRelToId(r)
    if (fromId == null || toId == null) continue
    const parent = personsById.get(fromId)
    const child = personsById.get(toId)
    if (!parent || !child) continue

    const pYear = getDateYear(parent.birth_date)
    const cYear = getDateYear(child.birth_date)
    if (pYear == null || cYear == null) continue

    if (cYear < pYear + MIN_PARENT_AGE) {
      issues.push({
        code: 'impossible_parent_age',
        severity: 'error',
        title: `Chênh lệch năm sinh bất thường: ${labelOf(parent)} (${pYear}) → ${labelOf(child)} (${cYear})`,
        detail:
          'Con sinh trước hoặc khi cha/mẹ chưa đủ 12 tuổi. Có thể bị gán nhầm năm sinh hoặc đảo chiều quan hệ.',
        person_ids: [parent.id, child.id],
        fixable: false,
      })
    }
  }

  // 4. Duplicate candidates (same normalized name in same generation)
  {
    const groups = new Map<string, { gen: number | null; list: GenealogyPersonLike[] }>()
    for (const p of sortedPersons) {
      const genNum =
        p.generation_number && p.generation_number > 0
          ? p.generation_number
          : (inferred[p.id] ?? null)
      const norm = normalizeName(labelOf(p))
      if (!norm || norm === '(không rõ)') continue
      const key = `${norm}::${genNum ?? ''}`
      const g = groups.get(key)
      if (g) g.list.push(p)
      else groups.set(key, { gen: genNum, list: [p] })
    }

    for (const { gen: genNum, list } of groups.values()) {
      if (list.length < 2) continue
      issues.push({
        code: 'duplicate_name',
        severity: 'warning',
        title: `Trùng tên trong Đời ${genNum ?? '?'}: ${labelOf(list[0])} (${list.length} hồ sơ)`,
        detail: 'Kiểm tra xem có bị nhập trùng cùng một người hay không.',
        person_ids: list.map((p) => p.id),
        fixable: false,
      })
    }
  }

  // 5. Isolated nodes
  if (sortedPersons.length > 1) {
    const connected = new Set<number>()
    for (const r of relationships) {
      const fromId = getRelFromId(r)
      const toId = getRelToId(r)
      if (fromId != null) connected.add(fromId)
      if (toId != null) connected.add(toId)
    }

    const isolated = sortedPersons.filter((p) => !connected.has(p.id))
    if (isolated.length > 0) {
      const sample = isolated.slice(0, 4).map(labelOf).join(', ')
      issues.push({
        code: 'isolated_person',
        severity: 'info',
        title: `${isolated.length} thành viên chưa được nối quan hệ vào cây`,
        detail: `Chưa có liên kết cha/mẹ hay vợ/chồng: ${sample}${isolated.length > 4 ? '...' : ''}.`,
        person_ids: isolated.map((p) => p.id),
        fixable: false,
      })
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length
  const warningCount = issues.filter((i) => i.severity === 'warning').length
  const infoCount = issues.filter((i) => i.severity === 'info').length

  const score =
    sortedPersons.length === 0
      ? 100
      : Math.max(100 - (errorCount * 20 + warningCount * 8 + infoCount * 3), 10)

  return {
    summary: {
      persons_count: sortedPersons.length,
      relationships_count: relationships.length,
      score,
      error_count: errorCount,
      warning_count: warningCount,
      info_count: infoCount,
      missing_generations_count: missingGens.length,
      mismatched_generations_count: mismatchedGens.length,
    },
    inferred_generations: inferred,
    issues,
  }
}
