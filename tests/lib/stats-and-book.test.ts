import { describe, it, expect } from 'vitest'
import {
  bookToPlainText,
  computeFamilyStats,
  generateFamilyBook,
  getConGiap,
  getConGiapShort,
  getWesternZodiac,
  type GenealogyPersonLike,
  type GenealogyRelationshipLike,
} from '@/lib/genealogy'
import {
  HERITAGE_TEMPLATE_ORDER,
  PAPER_SIZE_ORDER,
  buildFamilyBookPrintHtml,
  getPaperDimensionsMm,
} from '@/lib/export'
import {
  TREE_DISPLAY_MODE_ORDER,
  isChartDisplayMode,
  resolveCardStyle,
} from '@/lib/tree'

const samplePersons: GenealogyPersonLike[] = [
  {
    id: 1,
    ho: 'Nguyễn',
    ten_dem: 'Văn',
    ten: 'Tổ',
    ten_huy: 'Đức Minh',
    gender: 'male',
    is_alive: false,
    generation_number: 1,
    birth_order: 1,
    birth_date: { solar_year: 1924, solar_month: 5, solar_day: 10 }, // Tý
    death_date: { lunar_day: 15, lunar_month: 8, lunar_year: 2004 }, // 80 tuổi thọ
    burial_place: 'Nghĩa trang quê nhà',
    biography: 'Cụ thủy tổ khai lập chi họ.',
  },
  {
    id: 2,
    ho: 'Lê',
    ten_dem: 'Thị',
    ten: 'Hoa',
    gender: 'female',
    is_alive: false,
    generation_number: 1,
    birth_order: 1,
    birth_date: { solar_year: 1928, solar_month: 12, solar_day: 25 }, // Thìn, Ma Kết
    death_date: { lunar_day: 2, lunar_month: 2, lunar_year: 2018 }, // 90 tuổi thọ
  },
  {
    id: 3,
    ho: 'Nguyễn',
    ten_dem: 'Văn',
    ten: 'Hùng',
    gender: 'male',
    is_alive: true,
    generation_number: null, // Inferred as gen 2
    birth_order: 1,
    phone: '0901234567',
    email: 'hung@example.com',
    birth_date: { solar_year: 1956, solar_month: 8, solar_day: 15 }, // Thân, Sư Tử
  },
  {
    id: 4,
    ho: 'Nguyễn',
    ten_dem: 'Thị',
    ten: 'Lan',
    gender: 'female',
    is_alive: true,
    generation_number: 2,
    birth_order: 2,
    birth_date: { solar_year: 1960, solar_month: 1, solar_day: 25 }, // Tý, Bảo Bình
  },
]

const sampleRels: GenealogyRelationshipLike[] = [
  { relationship_type: 'spouse_married', from_person_id: 1, to_person_id: 2 },
  { relationship_type: 'biological_parent', from_person_id: 1, to_person_id: 3 },
  { relationship_type: 'biological_parent', from_person_id: 2, to_person_id: 3 },
  { relationship_type: 'biological_parent', from_person_id: 1, to_person_id: 4 },
]

describe('12 Con Giáp, Western Zodiac & Family Stats', () => {
  it('computes 12 Con Giáp and Western zodiac accurately', () => {
    expect(getConGiap(2024)).toBe('Thìn (Rồng)')
    expect(getConGiapShort(2024)).toBe('Thìn')
    expect(getConGiap(2025)).toBe('Tỵ (Rắn)')
    expect(getConGiap(1900)).toBe('Tý (Chuột)')
    expect(getConGiap(null)).toBeNull()

    expect(getWesternZodiac(12, 25)).toBe('Ma Kết')
    expect(getWesternZodiac(1, 15)).toBe('Ma Kết')
    expect(getWesternZodiac(8, 15)).toBe('Sư Tử')
    expect(getWesternZodiac(null, 15)).toBeNull()
  })

  it('computes complete demographics, longevity, con giáp, and surname breakdown', () => {
    const stats = computeFamilyStats(samplePersons, sampleRels, 2026)

    expect(stats.total).toBe(4)
    expect(stats.male).toBe(2)
    expect(stats.female).toBe(2)
    expect(stats.alive).toBe(2)
    expect(stats.deceased).toBe(2)
    expect(stats.married).toBe(2)
    expect(stats.unmarried).toBe(2)
    expect(stats.withPhone).toBe(1)
    expect(stats.withEmail).toBe(1)
    expect(stats.firstBorn).toBe(3)

    // Con Giáp: 1924 & 1960 are both Tý (Chuột) -> count 2
    expect(stats.conGiapBreakdown[0]).toEqual({ name: 'Tý (Chuột)', count: 2 })

    // Surnames: Nguyễn (3), Lê (1)
    expect(stats.surnameBreakdown).toEqual([
      { surname: 'Nguyễn', count: 3 },
      { surname: 'Lê', count: 1 },
    ])

    // Longevity: living ages = 70 (1956) and 66 (1960) -> avg 68; deceased = 80 and 90 -> avg 85
    expect(stats.longevity.averageLivingAge).toBe(68)
    expect(stats.longevity.averageDeceasedLifespan).toBe(85)
    expect(stats.longevity.oldestLiving?.fullName).toBe('Nguyễn Văn Hùng')
    expect(stats.longevity.oldestLiving?.age).toBe(70)
    expect(stats.longevity.longestLived?.fullName).toBe('Lê Thị Hoa')
    expect(stats.longevity.longestLived?.age).toBe(90)
  })
})

describe('Family Book Generator, HTML Print & Tree/Heritage Configs', () => {
  it('generates structured chapters with inferred generations, preface, Giỗ appendix, and plain text', () => {
    const book = generateFamilyBook(samplePersons, sampleRels, 'Họ Nguyễn', {
      originStory: 'Khởi nguồn từ vùng đồng bằng Bắc Bộ.',
      originLocation: 'Thái Bình',
    })

    expect(book.totalGenerations).toBe(2)
    expect(book.chapters[0].generation).toBe(1)
    expect(book.chapters[0].entries).toHaveLength(2)
    expect(book.chapters[1].generation).toBe(2)
    expect(book.chapters[1].entries).toHaveLength(2) // includes person #3 whose gen was inferred!
    expect(book.gioAppendix).toHaveLength(2)

    const txt = bookToPlainText(book)
    expect(txt).toContain('Sách gia phả — Họ Nguyễn')
    expect(txt).toContain('PHẢ KÝ & LỜI NÓI ĐẦU')
    expect(txt).toContain('Đức Minh')
    expect(txt).toContain('PHỤ LỤC NGÀY GIỖ')

    // Build A5 Sơn Son HTML print book
    const html = buildFamilyBookPrintHtml({
      lineageName: 'Họ Nguyễn',
      originLocation: 'Thái Bình',
      originStory: book.preface,
      totalPersons: book.totalPersons,
      chapters: book.chapters,
      anniversaries: book.gioAppendix,
      paperSize: 'A5',
      coverTheme: 'son-son',
      includeAvatars: true,
      includeToc: true,
      includeGioAppendix: true,
    })
    expect(html).toContain('<!DOCTYPE html>')
    expect(html).toContain('size: A5 portrait;')
    expect(html).toContain('Mục lục các thế hệ')
    expect(html).toContain('Bảng Tổng Hợp Ngày Giỗ Âm Trong Năm')
    expect(html).toContain('data:image/svg+xml;charset=utf-8,')
  })

  it('exposes all 8 tree display modes, 6 heritage templates, and paper dimensions', () => {
    expect(TREE_DISPLAY_MODE_ORDER).toEqual([
      'list',
      'standard',
      'compact',
      'couple',
      'heritage',
      'mindmap',
      'bubble',
      'fan',
    ])
    expect(isChartDisplayMode('standard')).toBe(true)
    expect(isChartDisplayMode('fan')).toBe(false)
    expect(resolveCardStyle('auto', 'son-son')).toBe('imperial-red')
    expect(resolveCardStyle('auto', 'hoang-kim')).toBe('parchment-gold')

    expect(HERITAGE_TEMPLATE_ORDER).toHaveLength(6)
    expect(PAPER_SIZE_ORDER).toContain('POSTER_60x90')
    expect(getPaperDimensionsMm('POSTER_60x90', 'landscape')).toEqual({
      widthMm: 900,
      heightMm: 600,
    })
    expect(getPaperDimensionsMm('A4', 'portrait')).toEqual({
      widthMm: 210,
      heightMm: 297,
    })
  })
})
