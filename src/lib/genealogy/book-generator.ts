/**
 * Structured "Sách Gia Phả" generator grouped by generation with lineage preface,
 * biographies, Giỗ appendix, and plain-text export.
 */

import { getConGiap } from './con-giap'
import {
  PARENT_RELATIONSHIP_TYPES,
  SPOUSE_RELATIONSHIP_TYPES,
  getPersonFullName,
  getRelFromId,
  getRelToId,
  type GenealogyPersonLike,
  type GenealogyRelationshipLike,
} from './types'

export interface BookAnniversaryEntry {
  person_id: number
  full_name: string
  ten_huy?: string | null
  generation_number?: number | null
  lunar_label: string
  next_solar_display?: string | null
  burial_place?: string | null
}

export interface BookEntry<P extends GenealogyPersonLike = GenealogyPersonLike> {
  person: P
  resolvedGeneration: number
  fatherName: string | null
  motherName: string | null
  spouseNames: string[]
  childrenNames: string[]
  birthLine: string
  deathLine: string | null
  conGiap: string | null
}

export interface BookChapter<P extends GenealogyPersonLike = GenealogyPersonLike> {
  generation: number
  title: string
  entries: BookEntry<P>[]
}

export interface FamilyBook<P extends GenealogyPersonLike = GenealogyPersonLike> {
  title: string
  lineageName: string
  intro: string
  preface: string | null
  originLocation: string | null
  chapters: BookChapter<P>[]
  gioAppendix: BookAnniversaryEntry[]
  totalGenerations: number
  totalPersons: number
}

export interface GenerateFamilyBookOptions {
  originStory?: string | null
  description?: string | null
  originLocation?: string | null
  anniversaries?: BookAnniversaryEntry[]
}

function formatPersonDateLine(
  p: GenealogyPersonLike,
  kind: 'birth' | 'death',
): string | null {
  const d = kind === 'birth' ? p.birth_date : p.death_date
  if (!d) return null
  const parts: string[] = []
  if (d.lunar_day || d.lunar_month || d.lunar_year) {
    const ld = [d.lunar_day, d.lunar_month, d.lunar_year].filter(Boolean).join('/')
    parts.push(`${ld} ÂL${d.lunar_leap_month ? ' (nhuận)' : ''}`)
  }
  if (d.solar_day || d.solar_month || d.solar_year) {
    const sd = [d.solar_day, d.solar_month, d.solar_year].filter(Boolean).join('/')
    parts.push(`${sd} DL`)
  }
  if (parts.length > 0) return parts.join(' · ')
  if (d.display_string) return d.display_string
  return null
}

/** Infer 1-based BFS generations when stored generation_number is missing. */
function inferGenerations(
  persons: GenealogyPersonLike[],
  relationships: GenealogyRelationshipLike[],
): Map<number, number> {
  const byId = new Map(persons.map((p) => [p.id, p]))
  const parentsOf = new Map<number, number[]>()
  const childrenOf = new Map<number, number[]>()
  const spousesOf = new Map<number, number[]>()

  for (const r of relationships) {
    const fromId = getRelFromId(r)
    const toId = getRelToId(r)
    if (fromId == null || toId == null || !byId.has(fromId) || !byId.has(toId)) continue

    if (PARENT_RELATIONSHIP_TYPES.has(r.relationship_type)) {
      const pList = parentsOf.get(toId) ?? []
      pList.push(fromId)
      parentsOf.set(toId, pList)

      const cList = childrenOf.get(fromId) ?? []
      cList.push(toId)
      childrenOf.set(fromId, cList)
    } else if (SPOUSE_RELATIONSHIP_TYPES.has(r.relationship_type)) {
      const a = spousesOf.get(fromId) ?? []
      a.push(toId)
      spousesOf.set(fromId, a)
      const b = spousesOf.get(toId) ?? []
      b.push(fromId)
      spousesOf.set(toId, b)
    }
  }

  const gen = new Map<number, number>()
  const queue: number[] = []

  const roots = persons.filter(
    (p) =>
      (parentsOf.get(p.id)?.length ?? 0) === 0 &&
      (spousesOf.get(p.id) ?? []).every((sid) => (parentsOf.get(sid)?.length ?? 0) === 0),
  )
  const seedRoots =
    roots.length > 0
      ? roots
      : persons.filter((p) => (parentsOf.get(p.id)?.length ?? 0) === 0)

  for (const r of seedRoots) {
    gen.set(r.id, 1)
    queue.push(r.id)
  }

  let steps = 0
  const maxSteps = persons.length * 6 + 10
  while (queue.length > 0 && steps < maxSteps) {
    steps++
    const curr = queue.shift()!
    const currGen = gen.get(curr) ?? 1

    for (const sid of spousesOf.get(curr) ?? []) {
      if (!gen.has(sid)) {
        gen.set(sid, currGen)
        queue.push(sid)
      }
    }
    for (const cid of childrenOf.get(curr) ?? []) {
      const next = currGen + 1
      if (!gen.has(cid) || gen.get(cid)! < next) {
        gen.set(cid, next)
        queue.push(cid)
      }
    }
  }

  for (const p of persons) {
    if (p.generation_number && p.generation_number > 0) {
      gen.set(p.id, p.generation_number)
    } else if (!gen.has(p.id)) {
      gen.set(p.id, 1)
    }
  }

  return gen
}

function buildFallbackGioAppendix(
  persons: GenealogyPersonLike[],
  inferredGens: Map<number, number>,
): BookAnniversaryEntry[] {
  const entries: Array<BookAnniversaryEntry & { sortM: number; sortD: number }> = []

  for (const p of persons) {
    if (p.is_alive || !p.death_date) continue
    const dd = p.death_date
    let label = ''
    let sortM = 99
    let sortD = 99

    if (dd.lunar_day && dd.lunar_month) {
      label = `${dd.lunar_day}/${dd.lunar_month} ÂL${dd.lunar_leap_month ? ' (nhuận)' : ''}`
      sortM = dd.lunar_month
      sortD = dd.lunar_day
    } else if (dd.solar_day && dd.solar_month) {
      label = `${dd.solar_day}/${dd.solar_month} DL`
      sortM = dd.solar_month
      sortD = dd.solar_day
    } else {
      continue
    }

    entries.push({
      person_id: p.id,
      full_name: getPersonFullName(p),
      ten_huy: p.ten_huy ?? null,
      generation_number:
        p.generation_number && p.generation_number > 0
          ? p.generation_number
          : (inferredGens.get(p.id) ?? null),
      lunar_label: label,
      burial_place: p.burial_place ?? null,
      sortM,
      sortD,
    })
  }

  entries.sort((a, b) => a.sortM - b.sortM || a.sortD - b.sortD)
  return entries.map((e) => ({
    person_id: e.person_id,
    full_name: e.full_name,
    ten_huy: e.ten_huy,
    generation_number: e.generation_number,
    lunar_label: e.lunar_label,
    burial_place: e.burial_place,
  }))
}

/** Generate structured "sách gia phả" content grouped by generation. */
export function generateFamilyBook<P extends GenealogyPersonLike>(
  persons: P[],
  relationships: GenealogyRelationshipLike[],
  lineageName: string,
  options: GenerateFamilyBookOptions = {},
): FamilyBook<P> {
  const byId = new Map(persons.map((p) => [p.id, p]))
  const fatherOf = new Map<number, number>()
  const motherOf = new Map<number, number>()
  const spousesOf = new Map<number, number[]>()
  const childrenOf = new Map<number, number[]>()

  for (const r of relationships) {
    const fromId = getRelFromId(r)
    const toId = getRelToId(r)
    if (fromId == null || toId == null) continue

    if (PARENT_RELATIONSHIP_TYPES.has(r.relationship_type)) {
      const parent = byId.get(fromId)
      if (parent?.gender === 'female') motherOf.set(toId, parent.id)
      else fatherOf.set(toId, fromId)
      const kids = childrenOf.get(fromId) ?? []
      if (!kids.includes(toId)) kids.push(toId)
      childrenOf.set(fromId, kids)
    }
    if (SPOUSE_RELATIONSHIP_TYPES.has(r.relationship_type)) {
      const a = spousesOf.get(fromId) ?? []
      if (!a.includes(toId)) a.push(toId)
      spousesOf.set(fromId, a)
      const b = spousesOf.get(toId) ?? []
      if (!b.includes(fromId)) b.push(fromId)
      spousesOf.set(toId, b)
    }
  }

  const inferredGens = inferGenerations(persons, relationships)
  const gens = new Map<number, P[]>()
  for (const p of persons) {
    const g =
      p.generation_number && p.generation_number > 0
        ? p.generation_number
        : (inferredGens.get(p.id) ?? 1)
    const list = gens.get(g) ?? []
    list.push(p)
    gens.set(g, list)
  }

  const chapters: BookChapter<P>[] = Array.from(gens.entries())
    .sort(([a], [b]) => a - b)
    .map(([gen, list]) => {
      const sorted = [...list].sort((a, b) => {
        const bo = (a.birth_order ?? 0) - (b.birth_order ?? 0)
        if (bo !== 0) return bo
        return getPersonFullName(a).localeCompare(getPersonFullName(b), 'vi')
      })
      return {
        generation: gen,
        title: `Đời thứ ${gen}`,
        entries: sorted.map((person) => {
          const year =
            person.birth_date?.lunar_year ?? person.birth_date?.solar_year ?? null
          return {
            person,
            resolvedGeneration: gen,
            fatherName: fatherOf.has(person.id)
              ? getPersonFullName(byId.get(fatherOf.get(person.id)!))
              : null,
            motherName: motherOf.has(person.id)
              ? getPersonFullName(byId.get(motherOf.get(person.id)!))
              : null,
            spouseNames: (spousesOf.get(person.id) ?? [])
              .map((id) => getPersonFullName(byId.get(id)))
              .filter((n) => n !== '—'),
            childrenNames: (childrenOf.get(person.id) ?? [])
              .map((id) => getPersonFullName(byId.get(id)))
              .filter((n) => n !== '—'),
            birthLine: formatPersonDateLine(person, 'birth') ?? 'Không rõ',
            deathLine: person.is_alive ? null : formatPersonDateLine(person, 'death'),
            conGiap: getConGiap(year),
          }
        }),
      }
    })

  const preface = options.originStory?.trim() || options.description?.trim() || null
  const gioAppendix =
    options.anniversaries ?? buildFallbackGioAppendix(persons, inferredGens)

  return {
    title: `Sách gia phả — ${lineageName}`,
    lineageName,
    intro: `Ghi chép ${persons.length} thành viên qua ${chapters.length} thế hệ.`,
    preface,
    originLocation: options.originLocation?.trim() || null,
    chapters,
    gioAppendix,
    totalGenerations: chapters.length,
    totalPersons: persons.length,
  }
}

export function bookToPlainText<P extends GenealogyPersonLike>(
  book: FamilyBook<P>,
): string {
  const lines: string[] = [book.title, book.intro]
  if (book.originLocation) lines.push(`Quê quán gốc: ${book.originLocation}`)
  lines.push('')

  if (book.preface) {
    lines.push('═══ PHẢ KÝ & LỜI NÓI ĐẦU ═══', '', book.preface, '')
  }

  for (const ch of book.chapters) {
    lines.push(`═══ ${ch.title} ═══`, '')
    for (const e of ch.entries) {
      lines.push(`• ${getPersonFullName(e.person)}`)
      if (e.person.ten_huy) lines.push(`  Tên húy: ${e.person.ten_huy}`)
      if (e.person.ten_thuy) lines.push(`  Tên thụy: ${e.person.ten_thuy}`)
      if (e.person.ten_hieu) lines.push(`  Tên hiệu: ${e.person.ten_hieu}`)
      if (e.person.han_nom_name) lines.push(`  Hán-Nôm: ${e.person.han_nom_name}`)
      lines.push(`  Sinh: ${e.birthLine}${e.conGiap ? ` · ${e.conGiap}` : ''}`)
      if (e.deathLine) lines.push(`  Mất: ${e.deathLine}`)
      if (e.fatherName && e.fatherName !== '—') lines.push(`  Cha: ${e.fatherName}`)
      if (e.motherName && e.motherName !== '—') lines.push(`  Mẹ: ${e.motherName}`)
      if (e.spouseNames.length) lines.push(`  Vợ/chồng: ${e.spouseNames.join(', ')}`)
      if (e.childrenNames.length) lines.push(`  Con: ${e.childrenNames.join(', ')}`)
      if (e.person.burial_place) lines.push(`  An táng: ${e.person.burial_place}`)
      if (e.person.biography) lines.push(`  Tiểu sử: ${e.person.biography}`)
      lines.push('')
    }
  }

  if (book.gioAppendix.length > 0) {
    lines.push('═══ PHỤ LỤC NGÀY GIỖ ═══', '')
    for (const g of book.gioAppendix) {
      const genStr = g.generation_number ? ` (Đời ${g.generation_number})` : ''
      const solarStr = g.next_solar_display ? ` · DL: ${g.next_solar_display}` : ''
      lines.push(`• ${g.lunar_label} — ${g.full_name}${genStr}${solarStr}`)
    }
    lines.push('')
  }

  return lines.join('\n')
}
