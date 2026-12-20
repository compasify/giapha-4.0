/**
 * Self-contained structural interfaces for genealogy domain engines.
 * Compatible with `Person`, `Relationship`, `Lineage`, and `FlexibleDate`
 * from `src/types/*` without tight coupling.
 */

export interface GenealogyDateLike {
  id?: number
  date_type?: string | null
  solar_year?: number | null
  solar_month?: number | null
  solar_day?: number | null
  lunar_year?: number | null
  lunar_month?: number | null
  lunar_day?: number | null
  lunar_leap_month?: boolean | null
  date_precision?: number | null
  date_qualifier?: string | null
  range_year_start?: number | null
  range_year_end?: number | null
  date_note?: string | null
  calendar_type?: string | null
  display_string?: string | null
}

export interface GenealogyPersonLike {
  id: number
  lineage_id?: number
  branch_id?: number | null
  ho?: string | null
  ten_dem?: string | null
  ten: string
  ten_thuong_goi?: string | null
  ten_huy?: string | null
  ten_thuy?: string | null
  ten_hieu?: string | null
  han_nom_name?: string | null
  gender: string
  is_alive: boolean
  generation_number?: number | null
  biography?: string | null
  avatar?: string | null
  birth_date?: GenealogyDateLike | null
  death_date?: GenealogyDateLike | null
  full_name?: string | null
  notes?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  birth_place?: string | null
  death_place?: string | null
  burial_place?: string | null
  burial_latitude?: number | null
  burial_longitude?: number | null
  birth_order?: number | null
}

export interface GenealogyRelationshipLike {
  id?: number
  relationship_type: string
  notes?: string | null
  from_person?: { id: number } | null
  to_person?: { id: number } | null
  from_person_id?: number | null
  to_person_id?: number | null
}

export interface GenealogyLineageLike {
  id?: number
  name: string
  slug?: string | null
  description?: string | null
  origin_story?: string | null
  origin_location?: string | null
  privacy_level?: number | null
  settings?: Record<string, unknown> | null
}

export interface ImportFlexibleDateInput {
  solar_day?: number | null
  solar_month?: number | null
  solar_year?: number | null
  lunar_day?: number | null
  lunar_month?: number | null
  lunar_year?: number | null
  lunar_leap_month?: boolean
  calendar_type?: 'solar' | 'lunar'
  date_note?: string | null
}

export interface ImportPersonPayload {
  tempId: string
  id?: number
  ho: string | null
  ten_dem: string | null
  ten: string
  ten_thuong_goi?: string | null
  ten_huy?: string | null
  ten_thuy?: string | null
  ten_hieu?: string | null
  han_nom_name?: string | null
  gender: 'male' | 'female' | 'other' | 'unknown'
  is_alive: boolean
  generation_number?: number | null
  birth_order?: number
  phone?: string | null
  email?: string | null
  address?: string | null
  birth_place?: string | null
  death_place?: string | null
  burial_place?: string | null
  burial_latitude?: number | null
  burial_longitude?: number | null
  biography?: string | null
  notes?: string | null
  birth_date?: ImportFlexibleDateInput | null
  death_date?: ImportFlexibleDateInput | null
  birth_year?: number | null
  death_year?: number | null
}

export interface ImportRelationshipPayload {
  from_temp: string
  to_temp: string
  type: string
  notes?: string | null
}

export interface ImportLineagePayload {
  lineage?: Partial<GenealogyLineageLike>
  persons: ImportPersonPayload[]
  relationships: ImportRelationshipPayload[]
  warnings?: string[]
}

export const PARENT_RELATIONSHIP_TYPES = new Set([
  'biological_parent',
  'adoptive_parent',
  'informal_adoptive',
  'step_parent',
  'foster_parent',
  'surrogate_parent',
  'godparent',
])

export const SPOUSE_RELATIONSHIP_TYPES = new Set([
  'spouse_married',
  'spouse_divorced',
  'partner',
  'concubine',
])

export function getRelFromId(r: GenealogyRelationshipLike): number | null {
  return r.from_person?.id ?? r.from_person_id ?? null
}

export function getRelToId(r: GenealogyRelationshipLike): number | null {
  return r.to_person?.id ?? r.to_person_id ?? null
}

export function getPersonFullName(p: GenealogyPersonLike | undefined | null): string {
  if (!p) return '—'
  if (p.full_name?.trim()) return p.full_name.trim()
  return [p.ho, p.ten_dem, p.ten]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(' ') || '—'
}

export function getDateYear(d: GenealogyDateLike | null | undefined): number | null {
  if (!d) return null
  const y = d.solar_year ?? d.lunar_year ?? null
  return y != null && Number.isFinite(y) && y > 0 ? y : null
}
