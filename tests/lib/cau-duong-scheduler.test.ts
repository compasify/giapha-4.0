import { describe, it, expect } from 'vitest'
import { buildCauDuongSchedule } from '@/lib/lunar'

describe('Cầu Đương 5-Year Rotating Scheduler', () => {
  it('rotates deterministically across branches with host and next-in-line backup', () => {
    const res = buildCauDuongSchedule({
      branches: [
        { id: 10, name: 'Chi Trưởng' },
        { id: 20, name: 'Chi Hai' },
        { id: 30, name: 'Chi Ba' },
      ],
      baseYear: 2026,
      startYear: 2025,
      years: 5,
    })

    expect(res.unit_source).toBe('branches')
    expect(res.start_year).toBe(2025)
    expect(res.schedule).toHaveLength(5)

    // 2025 -> idx 0 (Chi Trưởng), so 2026 -> idx 1 (Chi Hai), backup -> idx 2 (Chi Ba)
    expect(res.schedule[0].year).toBe(2026)
    expect(res.schedule[0].host.label).toBe('Chi Hai')
    expect(res.schedule[0].backup?.label).toBe('Chi Ba')

    // Wraps cleanly around
    expect(res.schedule[1].host.label).toBe('Chi Ba')
    expect(res.schedule[1].backup?.label).toBe('Chi Trưởng')
    expect(res.schedule[2].host.label).toBe('Chi Trưởng')
    expect(res.schedule[2].backup?.label).toBe('Chi Hai')
  })

  it('handles startYear greater than baseYear with safe non-negative modulo', () => {
    const res = buildCauDuongSchedule({
      branches: [
        { id: 1, name: 'Chi A' },
        { id: 2, name: 'Chi B' },
        { id: 3, name: 'Chi C' },
      ],
      baseYear: 2024,
      startYear: 2026,
      years: 3,
    })

    // (2024 - 2026) mod 3 = -2 mod 3 = 1 -> Chi B
    expect(res.schedule[0].host.label).toBe('Chi B')
    expect(res.schedule[1].host.label).toBe('Chi C')
    expect(res.schedule[2].host.label).toBe('Chi A')
  })

  it('falls back to DFS-ordered living male households when no branches exist', () => {
    const persons = [
      { id: 1, ho: 'Nguyễn', ten: 'Tổ', gender: 'male', is_alive: false, birth_order: 1, generation_number: 1 },
      { id: 2, ho: 'Nguyễn', ten: 'Anh', gender: 'male', is_alive: true, birth_order: 1, generation_number: 2 },
      { id: 3, ho: 'Nguyễn', ten: 'Em', gender: 'male', is_alive: true, birth_order: 2, generation_number: 2 },
      { id: 4, ho: 'Nguyễn', ten: 'Cháu', gender: 'male', is_alive: true, birth_order: 1, generation_number: 3 },
      { id: 5, ho: 'Nguyễn', ten: 'Gái', gender: 'female', is_alive: true, birth_order: 3, generation_number: 2 },
    ]
    const relationships = [
      { relationship_type: 'biological_parent', from_person_id: 1, to_person_id: 2 },
      { relationship_type: 'biological_parent', from_person_id: 1, to_person_id: 3 },
      { relationship_type: 'biological_parent', from_person_id: 1, to_person_id: 5 },
      { relationship_type: 'biological_parent', from_person_id: 2, to_person_id: 4 },
    ]

    const res = buildCauDuongSchedule({
      persons,
      relationships,
      baseYear: 2026,
      years: 4,
    })

    expect(res.unit_source).toBe('households')
    // DFS order of living males: Anh (2) -> Cháu (4) -> Em (3)
    expect(res.units.map((u) => u.person_id)).toEqual([2, 4, 3])
    expect(res.schedule[0].host.label).toBe('Gia đình Nguyễn Anh')
    expect(res.schedule[0].backup?.label).toBe('Gia đình Nguyễn Cháu')
  })

  it('returns null backup for single unit and empty schedule for empty lineage', () => {
    const single = buildCauDuongSchedule({
      branches: [{ id: 1, name: 'Chi Duy Nhất' }],
      baseYear: 2026,
      years: 2,
    })
    expect(single.schedule[0].backup).toBeNull()

    const empty = buildCauDuongSchedule({ persons: [], relationships: [] })
    expect(empty.units).toEqual([])
    expect(empty.schedule).toEqual([])
  })
})
