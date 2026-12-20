/**
 * GEDCOM 5.5.1 exporter and importer with Vietnamese lunar date note support.
 * Supports INDI / FAM / NAME / SEX / BIRT / DEAT / BURI / PLAC / NOTE / MARR / PHON / EMAIL.
 */

import {
  PARENT_RELATIONSHIP_TYPES,
  SPOUSE_RELATIONSHIP_TYPES,
  getRelFromId,
  getRelToId,
  type GenealogyDateLike,
  type GenealogyPersonLike,
  type GenealogyRelationshipLike,
  type ImportFlexibleDateInput,
  type ImportPersonPayload,
  type ImportRelationshipPayload,
} from './types'

const GEDCOM_MONTHS = [
  '',
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const

const MONTH_INDEX: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
}

function escapeGedcomLine(s: string): string {
  return s.replace(/\r?\n/g, ' ').trim()
}

function sexCode(gender: string): 'M' | 'F' | 'U' {
  if (gender === 'male') return 'M'
  if (gender === 'female') return 'F'
  return 'U'
}

function formatGedcomSolarDate(d: GenealogyDateLike | null | undefined): string | null {
  if (!d) return null
  const y = d.solar_year ?? d.lunar_year
  if (!y) return null
  if (d.solar_year && d.solar_month && d.solar_day && GEDCOM_MONTHS[d.solar_month]) {
    return `${d.solar_day} ${GEDCOM_MONTHS[d.solar_month]} ${d.solar_year}`
  }
  if (d.solar_year && d.solar_month && GEDCOM_MONTHS[d.solar_month]) {
    return `${GEDCOM_MONTHS[d.solar_month]} ${d.solar_year}`
  }
  return String(y)
}

function formatLunarNote(d: GenealogyDateLike | null | undefined): string | null {
  if (!d) return null
  if (!d.lunar_day && !d.lunar_month && !d.lunar_year) return null
  const parts: string[] = []
  if (d.lunar_day) parts.push(String(d.lunar_day).padStart(2, '0'))
  if (d.lunar_month) parts.push(String(d.lunar_month).padStart(2, '0'))
  if (d.lunar_year) parts.push(String(d.lunar_year))
  if (parts.length === 0) return null
  return `Âm lịch: ${parts.join('/')}${d.lunar_leap_month ? ' (nhuận)' : ''}`
}

function pushEventLines(
  lines: string[],
  tag: 'BIRT' | 'DEAT',
  date: GenealogyDateLike | null | undefined,
  place: string | null | undefined,
  forceMarker = false,
) {
  const dateStr = formatGedcomSolarDate(date)
  const lunarNote = formatLunarNote(date)
  const cleanPlace = place?.trim() || null

  if (!dateStr && !lunarNote && !cleanPlace) {
    if (forceMarker) lines.push(`1 ${tag} Y`)
    return
  }

  lines.push(`1 ${tag}`)
  if (dateStr) lines.push(`2 DATE ${dateStr}`)
  if (cleanPlace) lines.push(`2 PLAC ${escapeGedcomLine(cleanPlace)}`)
  if (lunarNote) lines.push(`2 NOTE ${escapeGedcomLine(lunarNote)}`)
}

/** Export persons and relationships to GEDCOM 5.5.1 format. */
export function exportGedcom(
  persons: GenealogyPersonLike[],
  relationships: GenealogyRelationshipLike[],
  lineageName = 'Gia Phả',
): string {
  const lines: string[] = [
    '0 HEAD',
    '1 SOUR GiaPha365',
    '2 NAME Gia Pha 365',
    '1 GEDC',
    '2 VERS 5.5.1',
    '2 FORM LINEAGE-LINKED',
    '1 CHAR UTF-8',
    `1 NOTE ${escapeGedcomLine(lineageName)}`,
  ]

  const personsById = new Map(persons.map((p) => [p.id, p]))

  for (const p of persons) {
    const id = `@I${p.id}@`
    const surname = p.ho ?? ''
    const given = [p.ten_dem, p.ten].filter(Boolean).join(' ')
    lines.push(`0 ${id} INDI`)
    lines.push(`1 NAME ${escapeGedcomLine(given)} /${escapeGedcomLine(surname)}/`)
    lines.push(`1 SEX ${sexCode(p.gender)}`)

    pushEventLines(lines, 'BIRT', p.birth_date, p.birth_place, false)
    if (!p.is_alive || p.death_date || p.death_place) {
      pushEventLines(lines, 'DEAT', p.death_date, p.death_place, !p.is_alive)
    }
    if (p.burial_place?.trim()) {
      lines.push('1 BURI')
      lines.push(`2 PLAC ${escapeGedcomLine(p.burial_place)}`)
    }
    if (p.phone?.trim()) lines.push(`1 PHON ${escapeGedcomLine(p.phone)}`)
    if (p.email?.trim()) lines.push(`1 EMAIL ${escapeGedcomLine(p.email)}`)
    if (p.biography?.trim()) lines.push(`1 NOTE ${escapeGedcomLine(p.biography)}`)
  }

  interface FamRecord {
    husb?: number
    wife?: number
    married: boolean
    marrNote?: string | null
    children: number[]
  }

  const families = new Map<string, FamRecord>()

  const spouses = relationships.filter((r) =>
    SPOUSE_RELATIONSHIP_TYPES.has(r.relationship_type),
  )
  const parents = relationships.filter((r) =>
    PARENT_RELATIONSHIP_TYPES.has(r.relationship_type),
  )

  for (const r of spouses) {
    const fromId = getRelFromId(r)
    const toId = getRelToId(r)
    if (fromId == null || toId == null) continue
    const a = Math.min(fromId, toId)
    const b = Math.max(fromId, toId)
    const key = `s:${a}-${b}`
    if (!families.has(key)) {
      const pa = personsById.get(a)
      const pb = personsById.get(b)
      const fam: FamRecord = { married: true, marrNote: r.notes, children: [] }
      if (pa?.gender === 'male') fam.husb = a
      else if (pa?.gender === 'female') fam.wife = a
      else fam.husb = a

      if (pb?.gender === 'male' && !fam.husb) fam.husb = b
      else if (pb?.gender === 'female' && !fam.wife) fam.wife = b
      else if (!fam.wife) fam.wife = b
      else if (!fam.husb) fam.husb = b
      families.set(key, fam)
    }
  }

  const childParents = new Map<number, number[]>()
  for (const r of parents) {
    const parentId = getRelFromId(r)
    const childId = getRelToId(r)
    if (parentId == null || childId == null) continue
    const list = childParents.get(childId) ?? []
    list.push(parentId)
    childParents.set(childId, list)
  }

  for (const [childId, parentIds] of childParents) {
    const unique = [...new Set(parentIds)].sort((a, b) => a - b)
    let key: string
    if (unique.length >= 2) {
      key = `s:${unique[0]}-${unique[1]}`
      if (!families.has(key)) {
        const pa = personsById.get(unique[0])
        const pb = personsById.get(unique[1])
        const fam: FamRecord = { married: false, children: [] }
        if (pa?.gender === 'male') fam.husb = unique[0]
        else fam.wife = unique[0]
        if (pb?.gender === 'female' && !fam.wife) fam.wife = unique[1]
        else if (!fam.husb) fam.husb = unique[1]
        else fam.wife = unique[1]
        families.set(key, fam)
      }
    } else {
      key = `p:${unique[0]}`
      if (!families.has(key)) {
        const p = personsById.get(unique[0])
        families.set(key, {
          husb: p?.gender === 'female' ? undefined : unique[0],
          wife: p?.gender === 'female' ? unique[0] : undefined,
          married: false,
          children: [],
        })
      }
    }
    const fam = families.get(key)!
    if (!fam.children.includes(childId)) fam.children.push(childId)
  }

  let famN = 1
  for (const fam of families.values()) {
    const fid = `@F${famN++}@`
    lines.push(`0 ${fid} FAM`)
    if (fam.husb != null) lines.push(`1 HUSB @I${fam.husb}@`)
    if (fam.wife != null) lines.push(`1 WIFE @I${fam.wife}@`)
    if (fam.married) {
      lines.push('1 MARR')
      if (fam.marrNote?.trim()) {
        lines.push(`2 NOTE ${escapeGedcomLine(fam.marrNote)}`)
      }
    }
    for (const c of fam.children) {
      lines.push(`1 CHIL @I${c}@`)
    }
  }

  lines.push('0 TRLR')
  return lines.join('\n')
}

export type GedcomImportPerson = ImportPersonPayload
export type GedcomImportRel = ImportRelationshipPayload
export interface GedcomImportPayload {
  lineageName?: string
  persons: GedcomImportPerson[]
  relationships: GedcomImportRel[]
}

function parseGedcomDateString(raw: string): {
  solar_day?: number
  solar_month?: number
  solar_year?: number
} | null {
  const s = raw.trim().toUpperCase()
  if (!s) return null

  // DD MON YYYY (e.g. 15 AUG 1995)
  const full = s.match(/(\d{1,2})\s+([A-Z]{3})\s+(\d{3,4})/)
  if (full && MONTH_INDEX[full[2]]) {
    return {
      solar_day: Number(full[1]),
      solar_month: MONTH_INDEX[full[2]],
      solar_year: Number(full[3]),
    }
  }

  // MON YYYY
  const my = s.match(/([A-Z]{3})\s+(\d{3,4})/)
  if (my && MONTH_INDEX[my[1]]) {
    return {
      solar_month: MONTH_INDEX[my[1]],
      solar_year: Number(my[2]),
    }
  }

  // YYYY
  const y = s.match(/(\d{3,4})/)
  if (y) {
    return { solar_year: Number(y[1]) }
  }

  return null
}

function parseLunarNoteString(raw: string): {
  lunar_day?: number
  lunar_month?: number
  lunar_year?: number
  lunar_leap_month?: boolean
} | null {
  const lower = raw.toLowerCase()
  if (!lower.includes('âm lịch') && !lower.includes('am lich') && !lower.includes('âl')) {
    return null
  }
  const leap = lower.includes('nhuận') || lower.includes('nhuan')

  const dmy = raw.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{3,4})/)
  if (dmy) {
    return {
      lunar_day: Number(dmy[1]),
      lunar_month: Number(dmy[2]),
      lunar_year: Number(dmy[3]),
      lunar_leap_month: leap,
    }
  }
  const dm = raw.match(/(\d{1,2})[/.-](\d{1,2})/)
  if (dm) {
    return {
      lunar_day: Number(dm[1]),
      lunar_month: Number(dm[2]),
      lunar_leap_month: leap,
    }
  }
  const y = raw.match(/(\d{4})/)
  if (y) {
    return { lunar_year: Number(y[1]), lunar_leap_month: leap }
  }
  return null
}

function mergeEventDate(
  solar: { solar_day?: number; solar_month?: number; solar_year?: number } | null,
  lunar: {
    lunar_day?: number
    lunar_month?: number
    lunar_year?: number
    lunar_leap_month?: boolean
  } | null,
): ImportFlexibleDateInput | null {
  if (!solar && !lunar) return null
  const hasSolar = Boolean(solar?.solar_day || solar?.solar_month || solar?.solar_year)
  const hasLunar = Boolean(lunar?.lunar_day || lunar?.lunar_month || lunar?.lunar_year)
  return {
    ...(solar ?? {}),
    ...(lunar ?? {}),
    calendar_type: hasLunar && !hasSolar ? 'lunar' : 'solar',
  }
}

/** Parse GEDCOM 5.5.1 text into a structured import payload. */
export function parseGedcom(text: string): GedcomImportPayload {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const persons: GedcomImportPerson[] = []
  const relationships: GedcomImportRel[] = []
  let lineageName: string | undefined

  interface GedIndi {
    kind: 'INDI'
    id: string
    name?: string
    sex?: string
    birthSolar?: { solar_day?: number; solar_month?: number; solar_year?: number } | null
    birthLunar?: { lunar_day?: number; lunar_month?: number; lunar_year?: number; lunar_leap_month?: boolean } | null
    birthPlace?: string
    hasDeath: boolean
    deathSolar?: { solar_day?: number; solar_month?: number; solar_year?: number } | null
    deathLunar?: { lunar_day?: number; lunar_month?: number; lunar_year?: number; lunar_leap_month?: boolean } | null
    deathPlace?: string
    burialPlace?: string
    phone?: string
    email?: string
    notes: string[]
    section: '' | 'BIRT' | 'DEAT' | 'BURI' | 'NOTE'
  }

  interface GedFam {
    kind: 'FAM'
    id: string
    husb?: string
    wife?: string
    children: string[]
    married: boolean
    marrNote?: string
    section: '' | 'MARR'
  }

  interface GedHead {
    kind: 'HEAD'
  }

  let cur: GedIndi | GedFam | GedHead | null = null
  const fams: GedFam[] = []

  const flush = () => {
    if (!cur || cur.kind !== 'INDI') return
    const raw = (cur.name ?? 'Unknown').trim()
    let ho: string | null = null
    let ten = raw
    let ten_dem: string | null = null

    const m = raw.match(/^(.*?)\s*\/(.*?)\/\s*$/)
    if (m) {
      const given = m[1].trim()
      ho = m[2].trim() || null
      const parts = given.split(/\s+/).filter(Boolean)
      if (parts.length === 1) {
        ten = parts[0]
      } else if (parts.length > 1) {
        ten = parts[parts.length - 1]
        ten_dem = parts.slice(0, -1).join(' ') || null
      } else {
        ten = ho || 'Unknown'
      }
    } else if (raw.includes(' ')) {
      const parts = raw.split(/\s+/)
      ho = parts[0]
      ten = parts[parts.length - 1]
      ten_dem = parts.length > 2 ? parts.slice(1, -1).join(' ') : null
    }

    let gender: GedcomImportPerson['gender'] = 'unknown'
    if (cur.sex === 'M') gender = 'male'
    else if (cur.sex === 'F') gender = 'female'

    const birthDate = mergeEventDate(cur.birthSolar ?? null, cur.birthLunar ?? null)
    const deathDate = mergeEventDate(cur.deathSolar ?? null, cur.deathLunar ?? null)
    const isDeceased = cur.hasDeath || Boolean(deathDate) || Boolean(cur.burialPlace)

    persons.push({
      tempId: cur.id,
      ho,
      ten: ten || 'Unknown',
      ten_dem,
      gender,
      is_alive: !isDeceased,
      birth_date: birthDate,
      death_date: deathDate,
      birth_year: birthDate?.solar_year ?? birthDate?.lunar_year ?? null,
      death_year: deathDate?.solar_year ?? deathDate?.lunar_year ?? null,
      birth_place: cur.birthPlace ?? null,
      death_place: cur.deathPlace ?? null,
      burial_place: cur.burialPlace ?? null,
      phone: cur.phone ?? null,
      email: cur.email ?? null,
      biography: cur.notes.length > 0 ? cur.notes.join('\n') : null,
    })
  }

  for (const line of lines) {
    const m = line.match(/^(\d+)\s+(\S+)(?:\s+(.*))?$/)
    if (!m) continue
    const level = Number(m[1])
    const tag = m[2]
    const val = (m[3] ?? '').trim()

    if (level === 0) {
      if (cur?.kind === 'INDI') flush()
      if (cur?.kind === 'FAM') fams.push(cur)

      if (tag === 'HEAD') {
        cur = { kind: 'HEAD' }
      } else if (tag.startsWith('@') && val === 'INDI') {
        cur = { kind: 'INDI', id: tag, hasDeath: false, notes: [], section: '' }
      } else if (tag.startsWith('@') && val === 'FAM') {
        cur = { kind: 'FAM', id: tag, children: [], married: false, section: '' }
      } else {
        cur = null
      }
      continue
    }

    if (!cur) continue

    if (cur.kind === 'HEAD') {
      if (level === 1 && tag === 'NOTE' && val) {
        lineageName = val
      }
      continue
    }

    if (cur.kind === 'INDI') {
      if (level === 1) {
        cur.section = ''
        if (tag === 'NAME') cur.name = val
        else if (tag === 'SEX') cur.sex = val.toUpperCase()
        else if (tag === 'PHON') cur.phone = val
        else if (tag === 'EMAIL') cur.email = val
        else if (tag === 'BIRT') cur.section = 'BIRT'
        else if (tag === 'DEAT') {
          cur.hasDeath = true
          cur.section = 'DEAT'
        } else if (tag === 'BURI') {
          cur.hasDeath = true
          cur.section = 'BURI'
        } else if (tag === 'NOTE') {
          cur.section = 'NOTE'
          if (val) cur.notes.push(val)
        }
      } else if (level === 2) {
        if (cur.section === 'BIRT') {
          if (tag === 'DATE') cur.birthSolar = parseGedcomDateString(val)
          else if (tag === 'PLAC' && val) cur.birthPlace = val
          else if (tag === 'NOTE' && val) {
            const parsedLunar = parseLunarNoteString(val)
            if (parsedLunar) cur.birthLunar = parsedLunar
          }
        } else if (cur.section === 'DEAT') {
          if (tag === 'DATE') cur.deathSolar = parseGedcomDateString(val)
          else if (tag === 'PLAC' && val) cur.deathPlace = val
          else if (tag === 'NOTE' && val) {
            const parsedLunar = parseLunarNoteString(val)
            if (parsedLunar) cur.deathLunar = parsedLunar
          }
        } else if (cur.section === 'BURI') {
          if (tag === 'PLAC' && val) cur.burialPlace = val
        } else if (cur.section === 'NOTE') {
          if (tag === 'CONT') cur.notes.push(val)
          else if (tag === 'CONC' && cur.notes.length > 0) {
            cur.notes[cur.notes.length - 1] += val
          }
        }
      }
      continue
    }

    if (cur.kind === 'FAM') {
      if (level === 1) {
        cur.section = ''
        if (tag === 'HUSB') cur.husb = val
        else if (tag === 'WIFE') cur.wife = val
        else if (tag === 'CHIL') cur.children.push(val)
        else if (tag === 'MARR') {
          cur.married = true
          cur.section = 'MARR'
        }
      } else if (level === 2 && cur.section === 'MARR') {
        if (tag === 'NOTE' && val) cur.marrNote = val
      }
    }
  }

  if (cur?.kind === 'INDI') flush()
  if (cur?.kind === 'FAM') fams.push(cur)

  const seenRels = new Set<string>()
  for (const f of fams) {
    if (f.husb && f.wife) {
      const pair = [f.husb, f.wife].sort()
      const key = `spouse:${pair[0]}:${pair[1]}`
      if (!seenRels.has(key)) {
        seenRels.add(key)
        relationships.push({
          from_temp: f.husb,
          to_temp: f.wife,
          type: 'spouse_married',
          notes: f.marrNote ?? null,
        })
      }
    }
    for (const c of f.children) {
      if (f.husb) {
        const key = `parent:${f.husb}:${c}`
        if (!seenRels.has(key)) {
          seenRels.add(key)
          relationships.push({
            from_temp: f.husb,
            to_temp: c,
            type: 'biological_parent',
          })
        }
      }
      if (f.wife) {
        const key = `parent:${f.wife}:${c}`
        if (!seenRels.has(key)) {
          seenRels.add(key)
          relationships.push({
            from_temp: f.wife,
            to_temp: c,
            type: 'biological_parent',
          })
        }
      }
    }
  }

  return { lineageName, persons, relationships }
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/plain',
): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
