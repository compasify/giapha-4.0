import { describe, it, expect } from 'vitest'
import {
  dateFromJulianDay,
  formatLunarDate,
  getCanChiDay,
  getCanChiMonth,
  getCanChiYear,
  getLeapMonth,
  getLunarMonthDays,
  getVietnameseWeekday,
  isSolarLeapYear,
  julianDayFromDate,
  lunarToSolar,
  solarToLunar,
} from '@/lib/lunar'

describe('Vietnamese Lunar Converter (Hồ Ngọc Đức GMT+7)', () => {
  it('converts known Vietnamese Tết and festival solar dates (2020-2027) and round-trips', () => {
    const cases: Array<[[number, number, number], [number, number, number, boolean]]> = [
      // [[solarY, solarM, solarD], [lunarY, lunarM, lunarD, isLeap]]
      [[2020, 1, 25], [2020, 1, 1, false]], // Tết Canh Tý
      [[2021, 2, 12], [2021, 1, 1, false]], // Tết Tân Sửu
      [[2022, 2, 1], [2022, 1, 1, false]], // Tết Nhâm Dần
      [[2023, 1, 22], [2023, 1, 1, false]], // Tết Quý Mão
      [[2024, 2, 9], [2023, 12, 30, false]], // Giao thừa Quý Mão (30 ngày)
      [[2024, 2, 10], [2024, 1, 1, false]], // Tết Giáp Thìn
      [[2024, 2, 24], [2024, 1, 15, false]], // Rằm tháng Giêng 2024
      [[2024, 2, 29], [2024, 1, 20, false]], // 29/02/2024 (năm nhuận dương lịch)
      [[2024, 4, 18], [2024, 3, 10, false]], // Giỗ Tổ Hùng Vương 2024
      [[2024, 9, 17], [2024, 8, 15, false]], // Tết Trung Thu 2024
      [[2025, 1, 28], [2024, 12, 29, false]], // Giao thừa Giáp Thìn (29 ngày)
      [[2025, 1, 29], [2025, 1, 1, false]], // Tết Ất Tỵ
      [[2026, 2, 17], [2026, 1, 1, false]], // Tết Bính Ngọ
      [[2027, 2, 6], [2027, 1, 1, false]], // Tết Đinh Mùi
    ]

    for (const [[sy, sm, sd], [ly, lm, ld, isLeap]] of cases) {
      const lunar = solarToLunar(sd, sm, sy)
      expect([lunar.year, lunar.month, lunar.day, lunar.isLeap]).toEqual([ly, lm, ld, isLeap])

      const back = lunarToSolar(ld, lm, ly, isLeap)
      expect(back).not.toBeNull()
      expect([back!.year, back!.month, back!.day]).toEqual([sy, sm, sd])
    }
  })

  it('handles Vietnamese lunar leap months accurately (2020, 2023, 2025)', () => {
    expect(getLeapMonth(2020)).toBe(4)
    expect(getLeapMonth(2021)).toBeNull()
    expect(getLeapMonth(2023)).toBe(2)
    expect(getLeapMonth(2024)).toBeNull()
    expect(getLeapMonth(2025)).toBe(6)

    const leapCases: Array<[[number, number, number], [number, number, number, boolean]]> = [
      // 2020: nhuận tháng 4
      [[2020, 5, 22], [2020, 4, 30, false]],
      [[2020, 5, 23], [2020, 4, 1, true]],
      [[2020, 6, 20], [2020, 4, 29, true]],
      [[2020, 6, 21], [2020, 5, 1, false]],
      // 2023: nhuận tháng 2
      [[2023, 3, 21], [2023, 2, 30, false]],
      [[2023, 3, 22], [2023, 2, 1, true]],
      [[2023, 4, 19], [2023, 2, 29, true]],
      [[2023, 4, 20], [2023, 3, 1, false]],
      // 2025: nhuận tháng 6
      [[2025, 7, 24], [2025, 6, 30, false]],
      [[2025, 7, 25], [2025, 6, 1, true]],
      [[2025, 8, 22], [2025, 6, 29, true]],
      [[2025, 8, 23], [2025, 7, 1, false]],
    ]

    for (const [[sy, sm, sd], [ly, lm, ld, isLeap]] of leapCases) {
      const lunar = solarToLunar(sd, sm, sy)
      expect([lunar.year, lunar.month, lunar.day, lunar.isLeap]).toEqual([ly, lm, ld, isLeap])

      const back = lunarToSolar(ld, lm, ly, isLeap)
      expect(back).not.toBeNull()
      expect([back!.year, back!.month, back!.day]).toEqual([sy, sm, sd])
    }

    // Non-existent leap months return null
    expect(lunarToSolar(1, 5, 2023, true)).toBeNull()
    expect(lunarToSolar(1, 3, 2025, true)).toBeNull()
    expect(lunarToSolar(1, 4, 2024, true)).toBeNull()
    expect(getLunarMonthDays(5, 2023, true)).toBe(0)
  })

  it('safely clamps day 30 to day 29 on 29-day lunar months', () => {
    // Tháng Chạp 2024 (Giáp Thìn) chỉ có 29 ngày (29/12/2024 ÂL = 28/01/2025 DL)
    expect(getLunarMonthDays(12, 2024, false)).toBe(29)
    expect(getLunarMonthDays(12, 2023, false)).toBe(30)

    const clamped = lunarToSolar(30, 12, 2024, false)
    expect(clamped).not.toBeNull()
    expect([clamped!.year, clamped!.month, clamped!.day]).toEqual([2025, 1, 28])

    // Verify clamped date maps back to 29/12/2024 ÂL
    const check = solarToLunar(clamped!.day, clamped!.month, clamped!.year)
    expect([check.year, check.month, check.day]).toEqual([2024, 12, 29])
  })

  it('round-trips every day across 3 full years (2023-2025, >1000 days)', () => {
    const startJd = julianDayFromDate(1, 1, 2023)
    const endJd = julianDayFromDate(31, 12, 2025)
    let count = 0

    for (let jd = startJd; jd <= endJd; jd++) {
      const solar = dateFromJulianDay(jd)
      const lunar = solarToLunar(solar.day, solar.month, solar.year)
      expect(lunar.month).toBeGreaterThanOrEqual(1)
      expect(lunar.month).toBeLessThanOrEqual(12)
      expect(lunar.day).toBeGreaterThanOrEqual(1)
      expect(lunar.day).toBeLessThanOrEqual(30)

      const back = lunarToSolar(lunar.day, lunar.month, lunar.year, lunar.isLeap)
      expect(back).not.toBeNull()
      expect(back!.jd).toBe(jd)
      expect([back!.year, back!.month, back!.day]).toEqual([solar.year, solar.month, solar.day])
      count++
    }

    expect(count).toBe(1096) // 365 + 366 (2024) + 365
  })

  it('computes Can Chi for year, month, day and verifies 60-day Sexagenary cycle', () => {
    const tet2024 = solarToLunar(10, 2, 2024)
    expect(tet2024.canChiYear).toBe('Giáp Thìn')
    expect(tet2024.canChiMonth).toBe('Bính Dần')
    expect(tet2024.canChiDay).toBe('Giáp Thìn')

    const tet2025 = solarToLunar(29, 1, 2025)
    expect(tet2025.canChiYear).toBe('Ất Tỵ')
    expect(tet2025.canChiMonth).toBe('Mậu Dần')
    expect(tet2025.canChiDay).toBe('Mậu Tuất')

    const tet2026 = solarToLunar(17, 2, 2026)
    expect(tet2026.canChiYear).toBe('Bính Ngọ')
    expect(tet2026.canChiMonth).toBe('Canh Dần')
    expect(tet2026.canChiDay).toBe('Nhâm Tuất')

    expect(getCanChiYear(2027)).toBe('Đinh Mùi')
    expect(getCanChiMonth(1, 2027)).toBe('Nhâm Dần')
    expect(getCanChiMonth(1, 2028)).toBe('Giáp Dần')

    // 60-day Sexagenary cycle invariant
    const cycle = new Set<string>()
    for (let offset = 0; offset < 60; offset++) {
      cycle.add(getCanChiDay(tet2024.jd + offset))
    }
    expect(cycle.size).toBe(60)
    expect(getCanChiDay(tet2024.jd + 60)).toBe(tet2024.canChiDay)
  })

  it('computes weekdays, solar leap years, and formats lunar dates cleanly', () => {
    expect(isSolarLeapYear(2024)).toBe(true)
    expect(isSolarLeapYear(2000)).toBe(true)
    expect(isSolarLeapYear(1900)).toBe(false)
    expect(isSolarLeapYear(2025)).toBe(false)

    // 2024-02-05 is Monday
    const monJd = julianDayFromDate(5, 2, 2024)
    expect(getVietnameseWeekday(monJd)).toBe('Thứ Hai')
    expect(getVietnameseWeekday(monJd + 6)).toBe('Chủ Nhật')

    expect(formatLunarDate(15, 8, 2024, false, { includeCanChi: true })).toBe(
      '15/8/2024 ÂL (Giáp Thìn)',
    )
    expect(formatLunarDate(1, 6, 2025, true, { padZero: true })).toBe(
      '01/06/2025 ÂL (nhuận)',
    )
  })
})
