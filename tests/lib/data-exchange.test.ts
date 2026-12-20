import { describe, it, expect } from 'vitest'
import {
  UTF8_BOM,
  exportGedcom,
  exportLineageJson,
  exportVietnameseCsv,
  generateVietnameseCsvTemplate,
  parseGedcom,
  parseLineageJson,
  parseVietnameseCsv,
  validateLineageJson,
  type GenealogyLineageLike,
  type GenealogyPersonLike,
  type GenealogyRelationshipLike,
} from '@/lib/genealogy'

const lineage: GenealogyLineageLike = {
  id: 7,
  name: 'Gia Phả Họ Trần',
  slug: 'gia-pha-ho-tran',
  description: 'Chi họ Trần Nam Định',
  origin_location: 'Nam Định',
}

const persons: GenealogyPersonLike[] = [
  {
    id: 1,
    ho: 'Trần',
    ten_dem: 'Văn',
    ten: 'Tổ',
    ten_huy: 'Phúc Lộc',
    gender: 'male',
    is_alive: false,
    generation_number: 1,
    birth_order: 1,
    birth_place: 'Nam Định',
    burial_place: 'Nghĩa trang xã Mỹ Lộc',
    biography: 'Thủy tổ khai lập chi họ, hiền đức.',
    birth_date: { solar_day: 12, solar_month: 3, solar_year: 1920, calendar_type: 'solar' },
    death_date: {
      lunar_day: 15,
      lunar_month: 8,
      lunar_year: 1998,
      lunar_leap_month: false,
      calendar_type: 'lunar',
    },
  },
  {
    id: 2,
    ho: 'Phạm',
    ten_dem: 'Thị',
    ten: 'Mai',
    gender: 'female',
    is_alive: false,
    generation_number: 1,
    birth_order: 1,
    birth_date: { solar_year: 1924, calendar_type: 'solar' },
    death_date: {
      lunar_day: 1,
      lunar_month: 6,
      lunar_year: 2005,
      lunar_leap_month: true,
      calendar_type: 'lunar',
    },
  },
  {
    id: 3,
    ho: 'Trần',
    ten_dem: 'Minh',
    ten: 'Hùng',
    gender: 'male',
    is_alive: true,
    generation_number: 2,
    birth_order: 1,
    phone: '0912345678',
    email: 'hung@example.com',
    birth_place: 'Hà Nội',
    birth_date: { solar_day: 10, solar_month: 5, solar_year: 1950, calendar_type: 'solar' },
  },
]

const relationships: GenealogyRelationshipLike[] = [
  { relationship_type: 'spouse_married', from_person_id: 1, to_person_id: 2, notes: 'Kết hôn năm 1945' },
  { relationship_type: 'biological_parent', from_person_id: 1, to_person_id: 3 },
  { relationship_type: 'biological_parent', from_person_id: 2, to_person_id: 3 },
]

describe('Vietnamese CSV Export / Template / Parse', () => {
  it('generates UTF-8 BOM template CSV and parses it cleanly without warnings', () => {
    const template = generateVietnameseCsvTemplate()
    expect(template.startsWith(UTF8_BOM)).toBe(true)

    const parsed = parseVietnameseCsv(template)
    expect(parsed.warnings).toEqual([])
    expect(parsed.persons).toHaveLength(3)
    expect(parsed.relationships).toHaveLength(3) // 1 spouse + 2 parent edges
    expect(parsed.preview.persons_count).toBe(3)
    expect(parsed.preview.relationships_count).toBe(3)
  })

  it('round-trips exported lineage CSV including lunar leap dates and quoted fields', () => {
    const csv = exportVietnameseCsv(persons, relationships)
    expect(csv.startsWith(UTF8_BOM)).toBe(true)

    const parsed = parseVietnameseCsv(csv)
    expect(parsed.warnings).toEqual([])
    expect(parsed.persons).toHaveLength(3)
    expect(parsed.relationships).toHaveLength(3)

    const p1 = parsed.persons.find((p) => p.ten === 'Tổ')!
    expect(p1.birth_date?.solar_day).toBe(12)
    expect(p1.birth_date?.solar_month).toBe(3)
    expect(p1.birth_date?.solar_year).toBe(1920)
    expect(p1.death_date?.lunar_day).toBe(15)
    expect(p1.death_date?.lunar_month).toBe(8)
    expect(p1.death_date?.lunar_year).toBe(1998)
    expect(p1.biography).toBe('Thủy tổ khai lập chi họ, hiền đức.')

    const p2 = parsed.persons.find((p) => p.ten === 'Mai')!
    expect(p2.death_date?.lunar_leap_month).toBe(true)
    expect(p2.death_date?.lunar_month).toBe(6)
  })

  it('handles semicolon CSV, full-name column, duplicate codes, and missing parent warnings', () => {
    const messyCsv = [
      'Mã;Họ và tên;Giới tính;Mã Cha',
      'A1;Nguyễn Văn Nhất;Nam;',
      'A1;Nguyễn Thị Nhị;Nữ;NONEXISTENT',
      'A3;;Nam;',
    ].join('\n')

    const parsed = parseVietnameseCsv(messyCsv)
    expect(parsed.persons).toHaveLength(2)
    expect(parsed.persons[0].ho).toBe('Nguyễn')
    expect(parsed.persons[0].ten_dem).toBe('Văn')
    expect(parsed.persons[0].ten).toBe('Nhất')
    expect(parsed.persons[1].tempId).toBe('A1_3')
    expect(parsed.warnings.length).toBeGreaterThanOrEqual(3)
  })
})

describe('GEDCOM 5.5.1 Export & Import Round-Trip', () => {
  it('exports INDI/FAM/BIRT/DEAT/BURI/MARR + lunar date notes and parses them back', () => {
    const ged = exportGedcom(persons, relationships, lineage.name)
    expect(ged).toContain('0 HEAD')
    expect(ged).toContain('2 VERS 5.5.1')
    expect(ged).toContain('1 BURI')
    expect(ged).toContain('2 PLAC Nghĩa trang xã Mỹ Lộc')
    expect(ged).toContain('1 MARR')
    expect(ged).toContain('2 NOTE Âm lịch: 15/08/1998')
    expect(ged).toContain('2 NOTE Âm lịch: 01/06/2005 (nhuận)')
    expect(ged).toContain('0 TRLR')

    const imported = parseGedcom(ged)
    expect(imported.lineageName).toBe('Gia Phả Họ Trần')
    expect(imported.persons).toHaveLength(3)
    expect(imported.relationships).toHaveLength(3)

    const p1 = imported.persons.find((p) => p.ten === 'Tổ')!
    expect(p1.ho).toBe('Trần')
    expect(p1.ten_dem).toBe('Văn')
    expect(p1.gender).toBe('male')
    expect(p1.is_alive).toBe(false)
    expect(p1.birth_date?.solar_day).toBe(12)
    expect(p1.birth_date?.solar_month).toBe(3)
    expect(p1.birth_date?.solar_year).toBe(1920)
    expect(p1.death_date?.lunar_day).toBe(15)
    expect(p1.death_date?.lunar_month).toBe(8)
    expect(p1.death_date?.lunar_year).toBe(1998)
    expect(p1.burial_place).toBe('Nghĩa trang xã Mỹ Lộc')
    expect(p1.biography).toBe('Thủy tổ khai lập chi họ, hiền đức.')

    const p2 = imported.persons.find((p) => p.ten === 'Mai')!
    expect(p2.death_date?.lunar_leap_month).toBe(true)
    expect(p2.death_date?.lunar_month).toBe(6)

    const p3 = imported.persons.find((p) => p.ten === 'Hùng')!
    expect(p3.is_alive).toBe(true)
    expect(p3.phone).toBe('0912345678')
    expect(p3.email).toBe('hung@example.com')
  })
})

describe('JSON Backup Export / Validate / Import', () => {
  it('round-trips native family-tree JSON backup cleanly', () => {
    const jsonText = exportLineageJson(lineage, persons, relationships)
    const validation = validateLineageJson(jsonText)

    expect(validation.valid).toBe(true)
    expect(validation.errors).toEqual([])
    expect(validation.warnings).toEqual([])
    expect(validation.payload?.lineage?.name).toBe('Gia Phả Họ Trần')
    expect(validation.payload?.persons).toHaveLength(3)
    expect(validation.payload?.relationships).toHaveLength(3)
    expect(validation.payload?.persons[0].ten_huy).toBe('Phúc Lộc')
    expect(validation.payload?.persons[1].death_date?.lunar_leap_month).toBe(true)
  })

  it('imports amlich-backend `{ data: { ... } }` JSON export format seamlessly', () => {
    const amlichExport = {
      data: {
        lineage: { id: 99, name: 'Họ Phạm Lịch Âm', slug: 'ho-pham' },
        exported_at: '2026-12-20T00:00:00Z',
        persons: [
          { id: 10, tempId: 'I10', ho: 'Phạm', ten: 'Cụ', gender: 'male', is_alive: false, birth_year: 1910, death_year: 1990 },
          { id: 11, tempId: 'I11', ho: 'Phạm', ten: 'Con', gender: 'male', is_alive: true, birth_year: 1945 },
        ],
        relationships: [
          { from_person_id: 10, to_person_id: 11, from_temp: 'I10', to_temp: 'I11', relationship_type: 'biological_parent', type: 'biological_parent' },
        ],
      },
    }

    const parsed = parseLineageJson(amlichExport)
    expect(parsed.lineage?.name).toBe('Họ Phạm Lịch Âm')
    expect(parsed.persons).toHaveLength(2)
    expect(parsed.persons[0].birth_date?.solar_year).toBe(1910)
    expect(parsed.persons[0].death_date?.solar_year).toBe(1990)
    expect(parsed.relationships).toEqual([
      { from_temp: 'I10', to_temp: 'I11', type: 'biological_parent', notes: null },
    ])
  })

  it('rejects malformed JSON with clear validation errors', () => {
    expect(validateLineageJson('{invalid').valid).toBe(false)
    expect(validateLineageJson({ foo: 'bar' }).valid).toBe(false)
  })
})
