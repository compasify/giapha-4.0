import { describe, it, expect } from 'vitest'
import {
  generateAnniversariesIcs,
  resolveAnniversaries,
  type AnniversaryPersonLike,
} from '@/lib/lunar'

const samplePersons: AnniversaryPersonLike[] = [
  {
    id: 1,
    ho: 'Nguyễn',
    ten_dem: 'Văn',
    ten: 'Tổ',
    ten_huy: 'Phúc Đạt',
    gender: 'male',
    is_alive: false,
    generation_number: 1,
    burial_place: 'Nghĩa trang quê nhà',
    death_date: {
      lunar_day: 15,
      lunar_month: 8,
      lunar_year: 1995,
      lunar_leap_month: false,
      calendar_type: 'lunar',
    },
  },
  {
    id: 2,
    ho: 'Trần',
    ten_dem: 'Thị',
    ten: 'An',
    gender: 'female',
    is_alive: false,
    generation_number: 1,
    death_date: {
      // Tháng Chạp ngày 30 (clamps to 29 in 2024 lunar year!)
      lunar_day: 30,
      lunar_month: 12,
      lunar_year: 2002,
      lunar_leap_month: false,
      calendar_type: 'lunar',
    },
  },
  {
    id: 3,
    ho: 'Nguyễn',
    ten_dem: 'Văn',
    ten: 'Khai',
    gender: 'male',
    is_alive: false,
    generation_number: 2,
    death_date: {
      // Solar-only death date: 2023-03-22 = 01/02/2023 ÂL (nhuận) -> observed on 01/02 ÂL regular
      solar_day: 22,
      solar_month: 3,
      solar_year: 2023,
      calendar_type: 'solar',
    },
  },
  {
    id: 4,
    ho: 'Nguyễn',
    ten_dem: 'Văn',
    ten: 'Sống',
    gender: 'male',
    is_alive: true,
    generation_number: 3,
    death_date: null,
  },
]

describe('Anniversary Resolver & RFC 5545 ICS Exporter', () => {
  it('resolves upcoming solar dates, Chính Kỵ, Tiên Thường (T-1), and sorts nearest first', () => {
    // Reference date: 2024-09-16 (1 day before Trung Thu 2024-09-17 = 15/8/2024 ÂL!)
    const resolved = resolveAnniversaries(samplePersons, {
      lineageName: 'Dòng họ Nguyễn',
      referenceDate: { year: 2024, month: 9, day: 16 },
    })

    // Living person (#4) excluded
    expect(resolved.map((r) => r.person_id)).toEqual([1, 2, 3])

    // Person #1: 15/8 ÂL -> 2024-09-17 (tomorrow!), Tiên Thường = 2024-09-16
    const p1 = resolved[0]
    expect(p1.next_solar_date).toBe('2024-09-17')
    expect(p1.next_solar_display).toBe('17/09/2024')
    expect(p1.tien_thuong_solar_date).toBe('2024-09-16')
    expect(p1.tien_thuong_solar_display).toBe('16/09/2024')
    expect(p1.days_until).toBe(1)
    expect(p1.is_tomorrow).toBe(true)
    expect(p1.is_within_7_days).toBe(true)
    expect(p1.upcoming_lunar_year).toBe(2024)
    expect(p1.upcoming_lunar_can_chi).toBe('Giáp Thìn')
    expect(p1.van_khan_url).toContain('/van-khan/cung-gio?')

    // Person #2: 30/12 ÂL in 2024 (29-day Chạp) clamps cleanly to 29/12/2024 ÂL = 2025-01-28
    const p2 = resolved[1]
    expect(p2.next_solar_date).toBe('2025-01-28')
    expect(p2.tien_thuong_solar_date).toBe('2025-01-27')
    expect(p2.upcoming_lunar_year).toBe(2024)

    // Person #3: solar 2023-03-22 auto-converted to 1/2 ÂL (nhuận) -> next regular 1/2/2025 ÂL = 2025-02-28
    const p3 = resolved[2]
    expect(p3.calendar_basis).toBe('lunar')
    expect(p3.lunar_day).toBe(1)
    expect(p3.lunar_month).toBe(2)
    expect(p3.lunar_leap_month).toBe(true)
    expect(p3.next_solar_date).toBe('2025-02-28')
  })

  it('generates valid RFC 5545 .ics with CRLF, multi-year VEVENTs, T-7 & T-1 VALARMs, and <= 75-byte line folding', () => {
    const resolved = resolveAnniversaries(samplePersons.slice(0, 2), {
      lineageName: 'Gia Phả Họ Nguyễn Thái Bình',
      referenceDate: { year: 2024, month: 9, day: 16 },
    })

    const ics = generateAnniversariesIcs('Gia Phả Họ Nguyễn Thái Bình', resolved, 3, {
      lineageId: 42,
      now: new Date('2024-09-16T00:00:00Z'),
    })

    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('VERSION:2.0\r\n')
    expect(ics).toContain('X-WR-TIMEZONE:Asia/Ho_Chi_Minh\r\n')

    // 2 persons × 3 years = 6 VEVENTs
    const veventMatches = ics.match(/BEGIN:VEVENT\r\n/g) ?? []
    expect(veventMatches.length).toBe(6)

    // Each VEVENT has both T-7 and T-1 VALARMs
    expect((ics.match(/TRIGGER:-P7D\r\n/g) ?? []).length).toBe(6)
    expect((ics.match(/TRIGGER:-P1D\r\n/g) ?? []).length).toBe(6)

    // Check 15/8 ÂL for 2024 (20240917), 2025 (20251006), 2026 (20260925)
    expect(ics).toContain('DTSTART;VALUE=DATE:20240917\r\n')
    expect(ics).toContain('DTEND;VALUE=DATE:20240918\r\n')
    expect(ics).toContain('DTSTART;VALUE=DATE:20251006\r\n')
    expect(ics).toContain('DTSTART;VALUE=DATE:20260925\r\n')

    // RFC 5545 Section 3.1: every line <= 75 UTF-8 octets
    const encoder = new TextEncoder()
    const rawLines = ics.split('\r\n').filter(Boolean)
    for (const line of rawLines) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75)
    }
  })
})
