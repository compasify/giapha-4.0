import { describe, it, expect } from 'vitest'
import {
  checkLineageConsistency,
  computeBfsGenerations,
  type GenealogyPersonLike,
  type GenealogyRelationshipLike,
} from '@/lib/genealogy'

describe('Consistency Checker & BFS Generation Recalculator', () => {
  it('computes clean 100 health score for a valid multi-generation lineage', () => {
    const persons: GenealogyPersonLike[] = [
      {
        id: 1,
        ho: 'Nguyễn',
        ten: 'Tổ',
        gender: 'male',
        is_alive: false,
        generation_number: 1,
        birth_date: { solar_year: 1920 },
        death_date: { lunar_day: 10, lunar_month: 3, lunar_year: 1995 },
      },
      {
        id: 2,
        ho: 'Trần',
        ten: 'An',
        gender: 'female',
        is_alive: false,
        generation_number: 1,
        birth_date: { solar_year: 1925 },
        death_date: { lunar_day: 5, lunar_month: 7, lunar_year: 2005 },
      },
      {
        id: 3,
        ho: 'Nguyễn',
        ten: 'Con',
        gender: 'male',
        is_alive: true,
        generation_number: 2,
        birth_date: { solar_year: 1950 },
      },
    ]
    const relationships: GenealogyRelationshipLike[] = [
      { relationship_type: 'spouse_married', from_person_id: 1, to_person_id: 2 },
      { relationship_type: 'biological_parent', from_person_id: 1, to_person_id: 3 },
      { relationship_type: 'biological_parent', from_person_id: 2, to_person_id: 3 },
    ]

    const report = checkLineageConsistency(persons, relationships, { referenceYear: 2026 })
    expect(report.summary.score).toBe(100)
    expect(report.issues).toHaveLength(0)
    expect(report.inferred_generations).toEqual({ 1: 1, 2: 1, 3: 2 })
  })

  it('detects circular ancestry, date anomalies, duplicates, isolated nodes, and missing generations', () => {
    const persons: GenealogyPersonLike[] = [
      {
        id: 1,
        ho: 'Lê',
        ten: 'A',
        gender: 'male',
        is_alive: true,
        generation_number: null,
        birth_date: { solar_year: 1900 }, // > 115 years old and still alive!
      },
      {
        id: 2,
        ho: 'Lê',
        ten: 'B',
        gender: 'male',
        is_alive: false,
        generation_number: 2,
        birth_date: { solar_year: 1908 }, // Parent A only 8 years older!
        death_date: { solar_year: 1905 }, // Death before birth!
      },
      {
        id: 3,
        ho: 'Lê',
        ten: 'A', // Duplicate name in same generation (gen 1)
        gender: 'male',
        is_alive: false,
        generation_number: 1,
        death_date: null, // Deceased missing death date
      },
    ]
    const relationships: GenealogyRelationshipLike[] = [
      { relationship_type: 'biological_parent', from_person_id: 1, to_person_id: 2 },
      { relationship_type: 'biological_parent', from_person_id: 2, to_person_id: 1 }, // Cycle!
    ]

    const report = checkLineageConsistency(persons, relationships, { referenceYear: 2026 })
    const codes = report.issues.map((i) => i.code)

    expect(codes).toContain('circular_ancestry')
    expect(codes).toContain('missing_generation')
    expect(codes).toContain('death_before_birth')
    expect(codes).toContain('unrealistic_living_age')
    expect(codes).toContain('deceased_missing_death_date')
    expect(codes).toContain('impossible_parent_age')
    expect(codes).toContain('duplicate_name')
    expect(codes).toContain('isolated_person')

    expect(report.summary.error_count).toBeGreaterThanOrEqual(3)
    expect(report.summary.score).toBeGreaterThanOrEqual(10)
    expect(report.summary.score).toBeLessThan(50)
  })

  it('recalculates BFS generations deterministically with full and onlyMissing modes', () => {
    const persons: GenealogyPersonLike[] = [
      { id: 1, ten: 'Cụ', gender: 'male', is_alive: false, generation_number: null },
      { id: 2, ten: 'Bà', gender: 'female', is_alive: false, generation_number: 9 },
      { id: 3, ten: 'Cha', gender: 'male', is_alive: true, generation_number: null },
      { id: 4, ten: 'Cháu', gender: 'male', is_alive: true, generation_number: 5 },
    ]
    const relationships: GenealogyRelationshipLike[] = [
      { relationship_type: 'spouse_married', from_person_id: 1, to_person_id: 2 },
      { relationship_type: 'biological_parent', from_person_id: 1, to_person_id: 3 },
      { relationship_type: 'biological_parent', from_person_id: 3, to_person_id: 4 },
    ]

    const full = computeBfsGenerations(persons, relationships)
    expect(full.inferred).toEqual({ 1: 1, 2: 1, 3: 2, 4: 3 })
    expect(full.updatedCount).toBe(4)

    const onlyMissing = computeBfsGenerations(persons, relationships, { onlyMissing: true })
    expect(onlyMissing.updates.map((u) => u.personId)).toEqual([1, 3])
    expect(onlyMissing.updatedCount).toBe(2)
  })
})
