/**
 * Family demographics, generation breakdown, longevity analytics,
 * 12 Con Giáp distribution, and surname distribution.
 */

import { getConGiap, getWesternZodiac } from './con-giap'
import {
  SPOUSE_RELATIONSHIP_TYPES,
  getDateYear,
  getPersonFullName,
  getRelFromId,
  getRelToId,
  type GenealogyPersonLike,
  type GenealogyRelationshipLike,
} from './types'

export interface LongevityHighlight {
  personId: number
  fullName: string
  age: number
}

export interface LongevityStats {
  averageLivingAge: number | null
  averageDeceasedLifespan: number | null
  oldestLiving: LongevityHighlight | null
  longestLived: LongevityHighlight | null
  livingWithKnownAgeCount: number
  deceasedWithKnownLifespanCount: number
}

export interface FamilyStatsResult {
  total: number
  male: number
  female: number
  other: number
  alive: number
  deceased: number
  married: number
  unmarried: number
  withPhone: number
  withEmail: number
  firstBorn: number
  generationBreakdown: { gen: number; count: number }[]
  conGiapBreakdown: { name: string; count: number }[]
  westernZodiacBreakdown: { name: string; count: number }[]
  surnameBreakdown: { surname: string; count: number }[]
  longevity: LongevityStats
}

export function computeFamilyStats(
  persons: GenealogyPersonLike[],
  relationships: GenealogyRelationshipLike[] = [],
  referenceYear: number = new Date().getFullYear(),
): FamilyStatsResult {
  const total = persons.length
  const male = persons.filter((p) => p.gender === 'male').length
  const female = persons.filter((p) => p.gender === 'female').length
  const other = total - male - female
  const alive = persons.filter((p) => p.is_alive).length
  const deceased = total - alive
  const firstBorn = persons.filter((p) => p.birth_order === 1).length
  const withPhone = persons.filter((p) => Boolean(p.phone?.trim())).length
  const withEmail = persons.filter((p) => Boolean(p.email?.trim())).length

  const marriedIds = new Set<number>()
  for (const r of relationships) {
    if (SPOUSE_RELATIONSHIP_TYPES.has(r.relationship_type)) {
      const fromId = getRelFromId(r)
      const toId = getRelToId(r)
      if (fromId != null) marriedIds.add(fromId)
      if (toId != null) marriedIds.add(toId)
    }
  }
  const married = persons.filter((p) => marriedIds.has(p.id)).length

  const genMap = new Map<number, number>()
  const giapMap = new Map<string, number>()
  const westMap = new Map<string, number>()
  const surnameMap = new Map<string, number>()

  let livingAgeSum = 0
  let livingAgeCount = 0
  let oldestLiving: LongevityHighlight | null = null

  let deceasedSpanSum = 0
  let deceasedSpanCount = 0
  let longestLived: LongevityHighlight | null = null

  for (const p of persons) {
    if (p.generation_number != null && p.generation_number > 0) {
      genMap.set(p.generation_number, (genMap.get(p.generation_number) ?? 0) + 1)
    }

    const birthYear = p.birth_date?.lunar_year ?? p.birth_date?.solar_year ?? null
    const giap = getConGiap(birthYear)
    if (giap) giapMap.set(giap, (giapMap.get(giap) ?? 0) + 1)

    const west = getWesternZodiac(
      p.birth_date?.solar_month,
      p.birth_date?.solar_day,
    )
    if (west) westMap.set(west, (westMap.get(west) ?? 0) + 1)

    const surname =
      p.ho?.trim() ||
      (p.full_name?.trim().split(/\s+/).length ?? 0) > 1
        ? (p.ho?.trim() || p.full_name!.trim().split(/\s+/)[0])
        : null
    if (surname) {
      surnameMap.set(surname, (surnameMap.get(surname) ?? 0) + 1)
    }

    const bYear = getDateYear(p.birth_date)
    const dYear = getDateYear(p.death_date)

    if (p.is_alive && bYear != null) {
      const age = referenceYear - bYear
      if (age >= 0 && age <= 130) {
        livingAgeSum += age
        livingAgeCount += 1
        if (!oldestLiving || age > oldestLiving.age) {
          oldestLiving = { personId: p.id, fullName: getPersonFullName(p), age }
        }
        if (!longestLived || age > longestLived.age) {
          longestLived = { personId: p.id, fullName: getPersonFullName(p), age }
        }
      }
    } else if (!p.is_alive && bYear != null && dYear != null && dYear >= bYear) {
      const span = dYear - bYear
      if (span <= 130) {
        deceasedSpanSum += span
        deceasedSpanCount += 1
        if (!longestLived || span > longestLived.age) {
          longestLived = { personId: p.id, fullName: getPersonFullName(p), age: span }
        }
      }
    }
  }

  const sortDesc = (a: [string, number], b: [string, number]) =>
    b[1] - a[1] || a[0].localeCompare(b[0], 'vi')

  return {
    total,
    male,
    female,
    other,
    alive,
    deceased,
    married,
    unmarried: total - married,
    withPhone,
    withEmail,
    firstBorn,
    generationBreakdown: Array.from(genMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([gen, count]) => ({ gen, count })),
    conGiapBreakdown: Array.from(giapMap.entries())
      .sort(sortDesc)
      .map(([name, count]) => ({ name, count })),
    westernZodiacBreakdown: Array.from(westMap.entries())
      .sort(sortDesc)
      .map(([name, count]) => ({ name, count })),
    surnameBreakdown: Array.from(surnameMap.entries())
      .sort(sortDesc)
      .map(([surname, count]) => ({ surname, count })),
    longevity: {
      averageLivingAge:
        livingAgeCount > 0 ? Math.round((livingAgeSum / livingAgeCount) * 10) / 10 : null,
      averageDeceasedLifespan:
        deceasedSpanCount > 0
          ? Math.round((deceasedSpanSum / deceasedSpanCount) * 10) / 10
          : null,
      oldestLiving,
      longestLived,
      livingWithKnownAgeCount: livingAgeCount,
      deceasedWithKnownLifespanCount: deceasedSpanCount,
    },
  }
}
