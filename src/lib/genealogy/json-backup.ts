/**
 * Full lineage JSON backup serializer, parser, and validator.
 * Compatible with both `family-tree` native JSON backups and `amlich-backend`
 * `/api/v1/lineages/:id/data/export?file_format=json` exports.
 */

import {
  getDateYear,
  getRelFromId,
  getRelToId,
  type GenealogyDateLike,
  type GenealogyLineageLike,
  type GenealogyPersonLike,
  type GenealogyRelationshipLike,
  type ImportFlexibleDateInput,
  type ImportLineagePayload,
  type ImportPersonPayload,
  type ImportRelationshipPayload,
} from './types'

export const JSON_BACKUP_FORMAT_VERSION = '2.0'

export interface LineageJsonBackup {
  format_version: string
  source: 'giapha365' | 'licham365' | string
  exported_at: string
  lineage: {
    id?: number
    name: string
    slug?: string | null
    description?: string | null
    origin_story?: string | null
    origin_location?: string | null
    privacy_level?: number | null
    settings?: Record<string, unknown> | null
  }
  persons: ImportPersonPayload[]
  relationships: Array<
    ImportRelationshipPayload & {
      from_person_id?: number
      to_person_id?: number
      relationship_type: string
    }
  >
}

export interface JsonValidationResult {
  valid: boolean
  errors: string[]
  warnings: string[]
  payload: ImportLineagePayload | null
}

function serializeFlexibleDate(
  d: GenealogyDateLike | null | undefined,
): ImportFlexibleDateInput | null {
  if (!d) return null
  const hasAny =
    d.solar_day != null ||
    d.solar_month != null ||
    d.solar_year != null ||
    d.lunar_day != null ||
    d.lunar_month != null ||
    d.lunar_year != null
  if (!hasAny) return null
  return {
    solar_day: d.solar_day ?? null,
    solar_month: d.solar_month ?? null,
    solar_year: d.solar_year ?? null,
    lunar_day: d.lunar_day ?? null,
    lunar_month: d.lunar_month ?? null,
    lunar_year: d.lunar_year ?? null,
    lunar_leap_month: Boolean(d.lunar_leap_month),
    calendar_type: d.calendar_type === 'lunar' ? 'lunar' : 'solar',
    date_note: d.date_note ?? null,
  }
}

/** Serialize a lineage with all persons and relationships to a portable JSON backup object. */
export function buildLineageJsonBackup(
  lineage: GenealogyLineageLike,
  persons: GenealogyPersonLike[],
  relationships: GenealogyRelationshipLike[],
  exportedAt: string = new Date().toISOString(),
): LineageJsonBackup {
  return {
    format_version: JSON_BACKUP_FORMAT_VERSION,
    source: 'giapha365',
    exported_at: exportedAt,
    lineage: {
      id: lineage.id,
      name: lineage.name,
      slug: lineage.slug ?? null,
      description: lineage.description ?? null,
      origin_story: lineage.origin_story ?? null,
      origin_location: lineage.origin_location ?? null,
      privacy_level: lineage.privacy_level ?? null,
      settings: lineage.settings ?? null,
    },
    persons: persons.map((p) => ({
      id: p.id,
      tempId: `I${p.id}`,
      ho: p.ho ?? null,
      ten_dem: p.ten_dem ?? null,
      ten: p.ten,
      ten_thuong_goi: p.ten_thuong_goi ?? null,
      ten_huy: p.ten_huy ?? null,
      ten_thuy: p.ten_thuy ?? null,
      ten_hieu: p.ten_hieu ?? null,
      han_nom_name: p.han_nom_name ?? null,
      gender: normalizeGender(p.gender),
      is_alive: Boolean(p.is_alive),
      generation_number: p.generation_number ?? null,
      birth_order: p.birth_order ?? 0,
      phone: p.phone ?? null,
      email: p.email ?? null,
      address: p.address ?? null,
      birth_place: p.birth_place ?? null,
      death_place: p.death_place ?? null,
      burial_place: p.burial_place ?? null,
      burial_latitude: p.burial_latitude ?? null,
      burial_longitude: p.burial_longitude ?? null,
      biography: p.biography ?? null,
      notes: p.notes ?? null,
      birth_date: serializeFlexibleDate(p.birth_date),
      death_date: serializeFlexibleDate(p.death_date),
      birth_year: getDateYear(p.birth_date),
      death_year: getDateYear(p.death_date),
    })),
    relationships: relationships
      .map((r) => {
        const fromId = getRelFromId(r)
        const toId = getRelToId(r)
        if (fromId == null || toId == null) return null
        return {
          from_person_id: fromId,
          to_person_id: toId,
          from_temp: `I${fromId}`,
          to_temp: `I${toId}`,
          relationship_type: r.relationship_type,
          type: r.relationship_type,
          notes: r.notes ?? null,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null),
  }
}

/** Export a lineage as pretty-printed JSON string. */
export function exportLineageJson(
  lineage: GenealogyLineageLike,
  persons: GenealogyPersonLike[],
  relationships: GenealogyRelationshipLike[],
): string {
  return JSON.stringify(buildLineageJsonBackup(lineage, persons, relationships), null, 2)
}

function normalizeGender(raw: unknown): ImportPersonPayload['gender'] {
  switch (String(raw ?? '').toLowerCase().trim()) {
    case 'male':
    case 'm':
    case '1':
    case 'nam':
      return 'male'
    case 'female':
    case 'f':
    case '2':
    case 'nu':
    case 'nữ':
      return 'female'
    case 'other':
    case '3':
      return 'other'
    default:
      return 'unknown'
  }
}

function asNumberOrNull(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function asStringOrNull(v: unknown): string | null {
  if (v == null) return null
  const s = String(v).trim()
  return s ? s : null
}

function normalizeDateInput(
  rawDate: unknown,
  fallbackYear: unknown,
): ImportFlexibleDateInput | null {
  if (rawDate && typeof rawDate === 'object') {
    const obj = rawDate as Record<string, unknown>
    const sd = asNumberOrNull(obj.solar_day)
    const sm = asNumberOrNull(obj.solar_month)
    const sy = asNumberOrNull(obj.solar_year)
    const ld = asNumberOrNull(obj.lunar_day)
    const lm = asNumberOrNull(obj.lunar_month)
    const ly = asNumberOrNull(obj.lunar_year)
    if (sd != null || sm != null || sy != null || ld != null || lm != null || ly != null) {
      return {
        solar_day: sd,
        solar_month: sm,
        solar_year: sy,
        lunar_day: ld,
        lunar_month: lm,
        lunar_year: ly,
        lunar_leap_month: Boolean(obj.lunar_leap_month),
        calendar_type:
          obj.calendar_type === 'lunar' || ((ld != null || lm != null || ly != null) && sy == null)
            ? 'lunar'
            : 'solar',
        date_note: asStringOrNull(obj.date_note),
      }
    }
  }
  const fy = asNumberOrNull(fallbackYear)
  if (fy != null && fy > 0) {
    return { solar_year: fy, calendar_type: 'solar' }
  }
  return null
}

/**
 * Validate and parse a JSON string or object from either `family-tree` or `amlich-backend`
 * (supports both `{ data: { persons, relationships, lineage } }` and top-level `{ persons, relationships }`).
 */
export function validateLineageJson(input: string | unknown): JsonValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  let raw: unknown = input
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input.replace(/^\uFEFF/, '').trim())
    } catch {
      return { valid: false, errors: ['JSON không hợp lệ'], warnings: [], payload: null }
    }
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      errors: ['Dữ liệu JSON phải là một đối tượng (object)'],
      warnings: [],
      payload: null,
    }
  }

  const envelope = raw as Record<string, unknown>
  // Unwrap amlich-backend `{ data: { ... } }` envelope if present
  const root: Record<string, unknown> =
    envelope.data && typeof envelope.data === 'object' && !Array.isArray(envelope.data)
      ? (envelope.data as Record<string, unknown>)
      : envelope

  if (!Array.isArray(root.persons)) {
    errors.push('Thiếu mảng "persons" hợp lệ trong dữ liệu JSON')
    return { valid: false, errors, warnings, payload: null }
  }

  const rawPersons = root.persons as unknown[]
  const rawRels = Array.isArray(root.relationships) ? (root.relationships as unknown[]) : []

  const persons: ImportPersonPayload[] = []
  const keyToTempId = new Map<string, string>()

  rawPersons.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      warnings.push(`Thành viên #${idx + 1}: Dữ liệu không hợp lệ, đã bỏ qua.`)
      return
    }
    const p = item as Record<string, unknown>
    const ten = asStringOrNull(p.ten)
    if (!ten) {
      warnings.push(`Thành viên #${idx + 1}: Thiếu trường "ten", đã bỏ qua.`)
      return
    }

    const tempId =
      asStringOrNull(p.tempId) ??
      asStringOrNull(p.temp_id) ??
      (p.id != null ? `I${p.id}` : `tmp_${idx}`)

    keyToTempId.set(tempId, tempId)
    if (p.id != null) {
      keyToTempId.set(String(p.id), tempId)
      keyToTempId.set(`I${p.id}`, tempId)
    }

    const birthDate = normalizeDateInput(p.birth_date, p.birth_year)
    const deathDate = normalizeDateInput(p.death_date, p.death_year)
    const isAlive =
      typeof p.is_alive === 'boolean' ? p.is_alive : !deathDate

    persons.push({
      tempId,
      id: asNumberOrNull(p.id) ?? undefined,
      ho: asStringOrNull(p.ho),
      ten_dem: asStringOrNull(p.ten_dem),
      ten,
      ten_thuong_goi: asStringOrNull(p.ten_thuong_goi),
      ten_huy: asStringOrNull(p.ten_huy),
      ten_thuy: asStringOrNull(p.ten_thuy),
      ten_hieu: asStringOrNull(p.ten_hieu),
      han_nom_name: asStringOrNull(p.han_nom_name),
      gender: normalizeGender(p.gender),
      is_alive: isAlive,
      generation_number: asNumberOrNull(p.generation_number),
      birth_order: asNumberOrNull(p.birth_order) ?? 0,
      phone: asStringOrNull(p.phone),
      email: asStringOrNull(p.email),
      address: asStringOrNull(p.address),
      birth_place: asStringOrNull(p.birth_place),
      death_place: asStringOrNull(p.death_place),
      burial_place: asStringOrNull(p.burial_place),
      burial_latitude: asNumberOrNull(p.burial_latitude),
      burial_longitude: asNumberOrNull(p.burial_longitude),
      biography: asStringOrNull(p.biography),
      notes: asStringOrNull(p.notes),
      birth_date: birthDate,
      death_date: deathDate,
      birth_year: birthDate?.solar_year ?? birthDate?.lunar_year ?? null,
      death_year: deathDate?.solar_year ?? deathDate?.lunar_year ?? null,
    })
  })

  const relationships: ImportRelationshipPayload[] = []
  const seenRel = new Set<string>()

  rawRels.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return
    const r = item as Record<string, unknown>
    const fromObj = r.from_person as Record<string, unknown> | undefined
    const toObj = r.to_person as Record<string, unknown> | undefined

    const rawFrom =
      asStringOrNull(r.from_temp) ??
      asStringOrNull(r.from_person_id) ??
      asStringOrNull(fromObj?.id) ??
      asStringOrNull(r.from)
    const rawTo =
      asStringOrNull(r.to_temp) ??
      asStringOrNull(r.to_person_id) ??
      asStringOrNull(toObj?.id) ??
      asStringOrNull(r.to)

    if (!rawFrom || !rawTo) {
      warnings.push(`Quan hệ #${idx + 1}: Thiếu mã thành viên nguồn hoặc đích, đã bỏ qua.`)
      return
    }

    const fromTemp = keyToTempId.get(rawFrom)
    const toTemp = keyToTempId.get(rawTo)
    if (!fromTemp || !toTemp) {
      warnings.push(`Quan hệ #${idx + 1}: Tham chiếu thành viên không tồn tại (${rawFrom} → ${rawTo}).`)
      return
    }
    if (fromTemp === toTemp) return

    const relType =
      asStringOrNull(r.type) ??
      asStringOrNull(r.relationship_type) ??
      'biological_parent'

    const dedupKey = `${relType}:${fromTemp}:${toTemp}`
    if (seenRel.has(dedupKey)) return
    seenRel.add(dedupKey)

    relationships.push({
      from_temp: fromTemp,
      to_temp: toTemp,
      type: relType,
      notes: asStringOrNull(r.notes),
    })
  })

  let lineage: Partial<GenealogyLineageLike> | undefined
  if (root.lineage && typeof root.lineage === 'object' && !Array.isArray(root.lineage)) {
    const lin = root.lineage as Record<string, unknown>
    lineage = {
      name: asStringOrNull(lin.name) ?? undefined,
      slug: asStringOrNull(lin.slug),
      description: asStringOrNull(lin.description),
      origin_story: asStringOrNull(lin.origin_story),
      origin_location: asStringOrNull(lin.origin_location),
      privacy_level: asNumberOrNull(lin.privacy_level),
      settings:
        lin.settings && typeof lin.settings === 'object' && !Array.isArray(lin.settings)
          ? (lin.settings as Record<string, unknown>)
          : null,
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    payload: {
      lineage,
      persons,
      relationships,
      warnings,
    },
  }
}

/** Parse a lineage JSON backup, throwing an Error if invalid. */
export function parseLineageJson(input: string | unknown): ImportLineagePayload {
  const result = validateLineageJson(input)
  if (!result.valid || !result.payload) {
    throw new Error(result.errors.join('; ') || 'Invalid lineage JSON')
  }
  return result.payload
}
