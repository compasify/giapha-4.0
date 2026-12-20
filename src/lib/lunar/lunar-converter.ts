/**
 * Pure TypeScript Vietnamese Lunar Calendar Converter (GMT+7, Hồ Ngọc Đức astronomical algorithm).
 * Zero network / backend dependencies — runs identically in browser, Node.js, and Tauri desktop.
 */

export const HEAVENLY_STEMS = [
  'Giáp',
  'Ất',
  'Bính',
  'Đinh',
  'Mậu',
  'Kỷ',
  'Canh',
  'Tân',
  'Nhâm',
  'Quý',
] as const

export const EARTHLY_BRANCHES = [
  'Tý',
  'Sửu',
  'Dần',
  'Mão',
  'Thìn',
  'Tỵ',
  'Ngọ',
  'Mùi',
  'Thân',
  'Dậu',
  'Tuất',
  'Hợi',
] as const

export const LUNAR_MONTH_BRANCHES = [
  '',
  'Dần',
  'Mão',
  'Thìn',
  'Tỵ',
  'Ngọ',
  'Mùi',
  'Thân',
  'Dậu',
  'Tuất',
  'Hợi',
  'Tý',
  'Sửu',
] as const

export const VIETNAMESE_WEEKDAYS = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
] as const

export interface LunarDateResult {
  day: number
  month: number
  year: number
  isLeap: boolean
  jd: number
  canChiYear: string
  canChiMonth: string
  canChiDay: string
}

export interface SolarDateResult {
  day: number
  month: number
  year: number
  jd: number
}

const PI = Math.PI
const DEG_TO_RAD = PI / 180

function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

/** Check if a Gregorian year is a leap year. */
export function isSolarLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

/** Number of days in a Gregorian month (1..12). */
export function getSolarMonthDays(month: number, year: number): number {
  if (month === 2) return isSolarLeapYear(year) ? 29 : 28
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30
  if (month >= 1 && month <= 12) return 31
  return 0
}

/** Compute Julian Day Number from Gregorian/Julian calendar date. */
export function julianDayFromDate(day: number, month: number, year: number): number {
  const a = Math.floor((14 - month) / 12)
  const y = year + 4800 - a
  const m = month + 12 * a - 3
  let jd =
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  if (jd < 2299161) {
    jd =
      day +
      Math.floor((153 * m + 2) / 5) +
      365 * y +
      Math.floor(y / 4) -
      32083
  }
  return jd
}

/** Convert Julian Day Number back to calendar date. */
export function dateFromJulianDay(jd: number): SolarDateResult {
  let a: number
  let b: number
  let c: number
  if (jd > 2299160) {
    a = jd + 32044
    b = Math.floor((4 * a + 3) / 146097)
    c = a - Math.floor((b * 146097) / 4)
  } else {
    b = 0
    c = jd + 32082
  }
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  const day = e - Math.floor((153 * m + 2) / 5) + 1
  const month = m + 3 - 12 * Math.floor(m / 10)
  const year = b * 100 + d - 4800 + Math.floor(m / 10)
  return { day, month, year, jd }
}

/** Compute the k-th New Moon Julian Day (UT) since 1900-01-01. */
function computeNewMoon(k: number): number {
  const T = k / 1236.85
  const T2 = T * T
  const T3 = T2 * T
  let jd1 =
    2415020.75933 +
    29.53058868 * k +
    0.0001178 * T2 -
    0.000000155 * T3 +
    0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * DEG_TO_RAD)

  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3

  const C1 =
    (0.1734 - 0.000393 * T) * Math.sin(M * DEG_TO_RAD) +
    0.0021 * Math.sin(2 * DEG_TO_RAD * M) -
    0.4068 * Math.sin(Mpr * DEG_TO_RAD) +
    0.0161 * Math.sin(DEG_TO_RAD * 2 * Mpr) -
    0.0004 * Math.sin(DEG_TO_RAD * 3 * Mpr) +
    0.0104 * Math.sin(DEG_TO_RAD * 2 * F) -
    0.0051 * Math.sin(DEG_TO_RAD * (M + Mpr)) -
    0.0074 * Math.sin(DEG_TO_RAD * (M - Mpr)) +
    0.0004 * Math.sin(DEG_TO_RAD * (2 * F + M)) -
    0.0004 * Math.sin(DEG_TO_RAD * (2 * F - M)) -
    0.0006 * Math.sin(DEG_TO_RAD * (2 * F + Mpr)) +
    0.001 * Math.sin(DEG_TO_RAD * (2 * F - Mpr)) +
    0.0005 * Math.sin(DEG_TO_RAD * (2 * Mpr + M))

  const deltat =
    T < -11
      ? 0.001 +
        0.000839 * T +
        0.0002261 * T2 -
        0.00000845 * T3 -
        0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2

  jd1 = jd1 + C1 - deltat
  return jd1
}

/** Local Julian Day Number of the k-th New Moon day in the given timezone. */
function getNewMoonDay(k: number, tz: number): number {
  return Math.floor(computeNewMoon(k) + 0.5 + tz / 24)
}

/** Sun's ecliptic longitude in degrees [0, 360) at Julian Day jdn (UT). */
function computeSunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525.0
  const T2 = T * T
  const M =
    357.5291 +
    35999.0503 * T -
    0.0001559 * T2 -
    0.00000048 * T * T2
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2
  const DL =
    (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(DEG_TO_RAD * M) +
    (0.019993 - 0.000101 * T) * Math.sin(DEG_TO_RAD * 2 * M) +
    0.00029 * Math.sin(DEG_TO_RAD * 3 * M)
  let L = L0 + DL
  L = L - 360 * Math.floor(L / 360)
  return L
}

/** Sun's ecliptic longitude at local midnight of Julian Day jdn in timezone tz. */
function getSunLongitude(jdn: number, tz: number): number {
  return computeSunLongitude(jdn - 0.5 - tz / 24)
}

/** Find the New Moon day starting Lunar Month 11 (containing Winter Solstice) of year yy. */
function getLunarMonth11(yy: number, tz: number): number {
  const off = julianDayFromDate(31, 12, yy) - 2415021.076998695
  const k = Math.floor(off / 29.530588853)
  let nm = getNewMoonDay(k, tz)
  const sunLong = Math.floor(getSunLongitude(nm, tz) / 30)
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, tz)
  }
  return nm
}

/** Find the offset (1..13) of the leap month after Lunar Month 11 starting at a11. */
function getLeapMonthOffset(a11: number, tz: number): number {
  const k = Math.floor(0.5 + (a11 - 2415021.076998695) / 29.530588853)
  let last = 0
  let i = 1
  let arc = Math.floor(getSunLongitude(getNewMoonDay(k + i, tz), tz) / 30)
  do {
    last = arc
    i += 1
    arc = Math.floor(getSunLongitude(getNewMoonDay(k + i, tz), tz) / 30)
  } while (arc !== last && i < 14)
  return i - 1
}

/** Can Chi of a lunar/solar year (e.g. 2024 → "Giáp Thìn"). */
export function getCanChiYear(year: number): string {
  if (!Number.isFinite(year)) return ''
  const can = HEAVENLY_STEMS[mod(year + 6, 10)]
  const chi = EARTHLY_BRANCHES[mod(year + 8, 12)]
  return `${can} ${chi}`
}

/** Can Chi of a lunar month in a given lunar year (Ngũ Hổ Độn). */
export function getCanChiMonth(lunarMonth: number, lunarYear: number): string {
  if (lunarMonth < 1 || lunarMonth > 12 || !Number.isFinite(lunarYear)) return ''
  const can = HEAVENLY_STEMS[mod(lunarYear * 12 + lunarMonth + 3, 10)]
  const chi = LUNAR_MONTH_BRANCHES[lunarMonth]
  return `${can} ${chi}`
}

/** Can Chi of a day from its Julian Day Number. */
export function getCanChiDay(jd: number): string {
  const can = HEAVENLY_STEMS[mod(jd + 9, 10)]
  const chi = EARTHLY_BRANCHES[mod(jd + 1, 12)]
  return `${can} ${chi}`
}

/** Vietnamese weekday name from Julian Day Number ("Thứ Hai" .. "Chủ Nhật"). */
export function getVietnameseWeekday(jd: number): string {
  return VIETNAMESE_WEEKDAYS[mod(jd, 7)]
}

/**
 * Convert a Gregorian solar date to Vietnamese Lunar date (default GMT+7).
 */
export function solarToLunar(
  day: number,
  month: number,
  year: number,
  tz = 7,
): LunarDateResult {
  const jd = julianDayFromDate(day, month, year)
  const k = Math.floor((jd - 2415021.076998695) / 29.530588853)
  let monthStart = getNewMoonDay(k + 1, tz)
  if (monthStart > jd) {
    monthStart = getNewMoonDay(k, tz)
  }

  let a11 = getLunarMonth11(year, tz)
  let b11 = a11
  let lunarYear: number
  if (a11 >= monthStart) {
    lunarYear = year
    a11 = getLunarMonth11(year - 1, tz)
  } else {
    lunarYear = year + 1
    b11 = getLunarMonth11(year + 1, tz)
  }

  const lunarDay = jd - monthStart + 1
  const diff = Math.floor((monthStart - a11) / 29)
  let isLeap = false
  let lunarMonth = diff + 11

  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, tz)
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10
      if (diff === leapMonthDiff) {
        isLeap = true
      }
    }
  }

  if (lunarMonth > 12) {
    lunarMonth -= 12
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1
  }

  return {
    day: lunarDay,
    month: lunarMonth,
    year: lunarYear,
    isLeap,
    jd,
    canChiYear: getCanChiYear(lunarYear),
    canChiMonth: getCanChiMonth(lunarMonth, lunarYear),
    canChiDay: getCanChiDay(jd),
  }
}

interface LunarMonthBounds {
  startJd: number
  days: number
}

function resolveLunarMonthBounds(
  month: number,
  year: number,
  isLeap: boolean,
  tz: number,
): LunarMonthBounds | null {
  if (month < 1 || month > 12 || !Number.isInteger(month) || !Number.isInteger(year)) {
    return null
  }

  let a11: number
  let b11: number
  if (month < 11) {
    a11 = getLunarMonth11(year - 1, tz)
    b11 = getLunarMonth11(year, tz)
  } else {
    a11 = getLunarMonth11(year, tz)
    b11 = getLunarMonth11(year + 1, tz)
  }

  const k = Math.floor(0.5 + (a11 - 2415021.076998695) / 29.530588853)
  let off = month - 11
  if (off < 0) off += 12

  if (b11 - a11 > 365) {
    const leapOff = getLeapMonthOffset(a11, tz)
    let leapMonth = leapOff - 2
    if (leapMonth <= 0) leapMonth += 12
    if (isLeap && month !== leapMonth) {
      return null
    }
    if (isLeap || off >= leapOff) {
      off += 1
    }
  } else if (isLeap) {
    return null
  }

  const startJd = getNewMoonDay(k + off, tz)
  const nextStartJd = getNewMoonDay(k + off + 1, tz)
  return { startJd, days: nextStartJd - startJd }
}

/**
 * Return the leap month number (1..12) of a lunar year, or null if the lunar year has no leap month.
 */
export function getLeapMonth(year: number, tz = 7): number | null {
  // Check months 1..10 (between a11 of year-1 and a11 of year)
  const a11Prev = getLunarMonth11(year - 1, tz)
  const a11Curr = getLunarMonth11(year, tz)
  if (a11Curr - a11Prev > 365) {
    const leapOff = getLeapMonthOffset(a11Prev, tz)
    let leapMonth = leapOff - 2
    if (leapMonth <= 0) leapMonth += 12
    if (leapMonth >= 1 && leapMonth <= 10) return leapMonth
  }

  // Check months 11..12 (between a11 of year and a11 of year+1)
  const a11Next = getLunarMonth11(year + 1, tz)
  if (a11Next - a11Curr > 365) {
    const leapOff = getLeapMonthOffset(a11Curr, tz)
    let leapMonth = leapOff - 2
    if (leapMonth <= 0) leapMonth += 12
    if (leapMonth >= 11) return leapMonth
  }

  return null
}

/**
 * Return the number of days (29 or 30) in a specific Vietnamese lunar month,
 * or 0 if the requested leap month does not exist in that year.
 */
export function getLunarMonthDays(
  month: number,
  year: number,
  isLeap = false,
  tz = 7,
): number {
  const bounds = resolveLunarMonthBounds(month, year, isLeap, tz)
  return bounds ? bounds.days : 0
}

/**
 * Convert a Vietnamese Lunar date to Gregorian solar date (default GMT+7).
 * Safely clamps day (e.g. day 30 requested on a 29-day lunar month → day 29).
 * Returns null if `isLeap` is true for a month that is not a leap month in that year.
 */
export function lunarToSolar(
  day: number,
  month: number,
  year: number,
  isLeap = false,
  tz = 7,
): SolarDateResult | null {
  const bounds = resolveLunarMonthBounds(month, year, isLeap, tz)
  if (!bounds) return null

  const clampedDay = Math.max(1, Math.min(Math.trunc(day), bounds.days))
  return dateFromJulianDay(bounds.startJd + clampedDay - 1)
}

export interface FormatLunarOptions {
  includeYear?: boolean
  includeCanChi?: boolean
  padZero?: boolean
  suffix?: string
}

/**
 * Format a lunar date into standard Vietnamese display text.
 */
export function formatLunarDate(
  day: number | null | undefined,
  month: number | null | undefined,
  year?: number | null,
  isLeap = false,
  options: FormatLunarOptions = {},
): string {
  const {
    includeYear = true,
    includeCanChi = false,
    padZero = false,
    suffix = 'ÂL',
  } = options

  const fmt = (n: number) => (padZero ? String(n).padStart(2, '0') : String(n))
  const leapLabel = isLeap ? ' (nhuận)' : ''

  const parts: string[] = []
  if (day != null && day > 0) parts.push(fmt(day))
  if (month != null && month > 0) parts.push(fmt(month))
  if (includeYear && year != null && year > 0) parts.push(String(year))

  if (parts.length === 0) return ''

  let out = parts.join('/')
  if (suffix) out += ` ${suffix}`
  out += leapLabel
  if (includeCanChi && year != null && year > 0) {
    out += ` (${getCanChiYear(year)})`
  }
  return out
}
