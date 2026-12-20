/**
 * Resolves upcoming solar dates for deceased lineage members' lunar/solar death
 * anniversaries using the pure-TS Vietnamese Lunar Engine, including Chính Kỵ
 * and Tiên Thường (T-1), and exports multi-year RFC 5545 `.ics` calendar files.
 */

import {
  dateFromJulianDay,
  getCanChiYear,
  getSolarMonthDays,
  getVietnameseWeekday,
  julianDayFromDate,
  lunarToSolar,
  solarToLunar,
} from './lunar-converter'

export interface AnniversaryDateLike {
  solar_day?: number | null
  solar_month?: number | null
  solar_year?: number | null
  lunar_day?: number | null
  lunar_month?: number | null
  lunar_year?: number | null
  lunar_leap_month?: boolean | null
  calendar_type?: string | null
  display_string?: string | null
}

export interface AnniversaryPersonLike {
  id: number
  ho?: string | null
  ten_dem?: string | null
  ten: string
  full_name?: string | null
  ten_huy?: string | null
  ten_thuy?: string | null
  gender?: string | null
  avatar?: string | null
  is_alive: boolean
  generation_number?: number | null
  burial_place?: string | null
  death_date?: AnniversaryDateLike | null
}

export interface ResolvedAnniversary {
  person_id: number
  full_name: string
  ho: string | null
  ten_huy: string | null
  ten_thuy: string | null
  gender: string
  avatar: string | null
  generation_number: number | null
  burial_place: string | null
  calendar_basis: 'lunar' | 'solar'
  lunar_day: number | null
  lunar_month: number | null
  lunar_year: number | null
  lunar_leap_month: boolean
  solar_day: number | null
  solar_month: number | null
  solar_year: number | null
  lunar_label: string
  death_lunar_full: string | null
  /** ISO date YYYY-MM-DD of upcoming Chính Kỵ */
  next_solar_date: string
  /** DD/MM/YYYY of upcoming Chính Kỵ */
  next_solar_display: string
  next_weekday: string
  /** ISO date YYYY-MM-DD of Tiên Thường (1 day before Chính Kỵ) */
  tien_thuong_solar_date: string
  /** DD/MM/YYYY of Tiên Thường */
  tien_thuong_solar_display: string
  upcoming_lunar_year: number
  upcoming_lunar_can_chi: string
  days_until: number
  is_today: boolean
  is_tomorrow: boolean
  is_within_7_days: boolean
  van_khan_url: string
}

export interface ResolveAnniversariesOptions {
  lineageName?: string
  /** Reference "today" date (defaults to current local date). */
  referenceDate?: Date | { year: number; month: number; day: number }
  /** Timezone offset in hours (default GMT+7). */
  tz?: number
}

interface SimpleDate {
  year: number
  month: number
  day: number
  jd: number
}

function toSimpleDate(
  ref?: Date | { year: number; month: number; day: number },
): SimpleDate {
  if (!ref) {
    const now = new Date()
    const y = now.getFullYear()
    const m = now.getMonth() + 1
    const d = now.getDate()
    return { year: y, month: m, day: d, jd: julianDayFromDate(d, m, y) }
  }
  if (ref instanceof Date) {
    const y = ref.getFullYear()
    const m = ref.getMonth() + 1
    const d = ref.getDate()
    return { year: y, month: m, day: d, jd: julianDayFromDate(d, m, y) }
  }
  return {
    year: ref.year,
    month: ref.month,
    day: ref.day,
    jd: julianDayFromDate(ref.day, ref.month, ref.year),
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function pad4(n: number): string {
  return String(n).padStart(4, '0')
}

function formatIso(d: SimpleDate): string {
  return `${pad4(d.year)}-${pad2(d.month)}-${pad2(d.day)}`
}

function formatDmy(d: SimpleDate): string {
  return `${pad2(d.day)}/${pad2(d.month)}/${pad4(d.year)}`
}

function formatIcsDate(d: SimpleDate): string {
  return `${pad4(d.year)}${pad2(d.month)}${pad2(d.day)}`
}

function parseIsoDate(iso: string): SimpleDate | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  return { year, month, day, jd: julianDayFromDate(day, month, year) }
}

function fullNameOf(person: AnniversaryPersonLike): string {
  if (person.full_name?.trim()) return person.full_name.trim()
  return [person.ho, person.ten_dem, person.ten]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(' ')
}

function extractAnniversaryDate(
  dd: AnniversaryDateLike,
  tz: number,
): {
  lunarDay: number | null
  lunarMonth: number | null
  lunarYear: number | null
  lunarLeap: boolean
  calendarBasis: 'lunar' | 'solar'
} {
  if (dd.lunar_day && dd.lunar_month) {
    return {
      lunarDay: Math.trunc(dd.lunar_day),
      lunarMonth: Math.trunc(dd.lunar_month),
      lunarYear: dd.lunar_year ? Math.trunc(dd.lunar_year) : null,
      lunarLeap: Boolean(dd.lunar_leap_month),
      calendarBasis: 'lunar',
    }
  }

  if (dd.solar_day && dd.solar_month && dd.solar_year) {
    const maxDay = getSolarMonthDays(dd.solar_month, dd.solar_year)
    if (maxDay > 0 && dd.solar_day >= 1 && dd.solar_day <= maxDay) {
      const lunar = solarToLunar(dd.solar_day, dd.solar_month, dd.solar_year, tz)
      return {
        lunarDay: lunar.day,
        lunarMonth: lunar.month,
        lunarYear: lunar.year,
        lunarLeap: lunar.isLeap,
        calendarBasis: 'lunar',
      }
    }
  }

  return {
    lunarDay: null,
    lunarMonth: null,
    lunarYear: null,
    lunarLeap: false,
    calendarBasis: 'solar',
  }
}

function safeLunarToSolarDate(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  tz: number,
): SimpleDate | null {
  // Per Vietnamese tradition, death anniversaries are observed in the regular (non-leap) month.
  // lunarToSolar automatically clamps day 30 → 29 for 29-day lunar months.
  const solar = lunarToSolar(lunarDay, lunarMonth, lunarYear, false, tz)
  if (!solar) return null
  return solar
}

function nextLunarOccurrence(
  lunarDay: number,
  lunarMonth: number,
  today: SimpleDate,
  tz: number,
): { solarDate: SimpleDate; lunarYear: number } | null {
  const candidateYears = [today.year - 1, today.year, today.year + 1, today.year + 2]
  let best: { solarDate: SimpleDate; lunarYear: number } | null = null

  for (const ly of candidateYears) {
    const solar = safeLunarToSolarDate(lunarDay, lunarMonth, ly, tz)
    if (!solar || solar.jd < today.jd) continue
    if (!best || solar.jd < best.solarDate.jd) {
      best = { solarDate: solar, lunarYear: ly }
    }
  }

  return best
}

function nextSolarOccurrence(
  day: number,
  month: number,
  today: SimpleDate,
): SimpleDate {
  const clamp = (y: number) => Math.min(day, getSolarMonthDays(month, y) || 28)
  const dCurr = clamp(today.year)
  const jdCurr = julianDayFromDate(dCurr, month, today.year)
  if (jdCurr >= today.jd) {
    return { year: today.year, month, day: dCurr, jd: jdCurr }
  }
  const nextYear = today.year + 1
  const dNext = clamp(nextYear)
  return {
    year: nextYear,
    month,
    day: dNext,
    jd: julianDayFromDate(dNext, month, nextYear),
  }
}

function formatDeathLunarFull(
  ld: number | null,
  lm: number | null,
  ly: number | null,
  leap: boolean,
  dd: AnniversaryDateLike,
): string | null {
  if (ld && lm) {
    const base = `ngày ${ld} tháng ${lm}${leap ? ' nhuận' : ''}`
    return ly ? `${base} năm ${getCanChiYear(ly)} (${ly})` : `${base} âm lịch`
  }
  if (dd.solar_day && dd.solar_month) {
    return dd.solar_year
      ? `ngày ${dd.solar_day}/${dd.solar_month}/${dd.solar_year} dương lịch`
      : `ngày ${dd.solar_day}/${dd.solar_month} dương lịch`
  }
  return null
}

function buildVanKhanUrl(params: {
  person: AnniversaryPersonLike
  fullName: string
  lineageName: string
  deathLunarFull: string | null
  upcomingLunarPhrase: string
}): string {
  const { person, fullName, lineageName, deathLunarFull, upcomingLunarPhrase } = params
  const displayName = person.ten_huy?.trim()
    ? `cụ ${fullName} (tên húy ${person.ten_huy.trim()})`
    : `cụ ${fullName}`
  const vaiVe = person.generation_number
    ? `Tiên tổ đời thứ ${person.generation_number}`
    : 'Tiên tổ'
  const ho =
    person.ho?.trim() ||
    lineageName.replace(/^(Gia phả|Gia tộc|Dòng họ)\s+/i, '').trim()

  const search = new URLSearchParams()
  search.set('source', 'gia_pha_events')
  search.set('loai_gio', 'Chính Kỵ (Giỗ thường)')
  search.set('vai_ve_nguoi_mat', vaiVe)
  search.set('ten_nguoi_mat', displayName)
  if (ho) search.set('ho_gia_tien', ho)
  if (deathLunarFull) search.set('ngay_mat', deathLunarFull)
  if (person.burial_place?.trim()) search.set('noi_an_tang', person.burial_place.trim())
  if (upcomingLunarPhrase) search.set('ngay_am', upcomingLunarPhrase)

  return `/van-khan/cung-gio?${search.toString()}`
}

/**
 * Resolve upcoming death anniversaries for all deceased members with a death date,
 * sorted with nearest upcoming dates first.
 */
export function resolveAnniversaries(
  persons: AnniversaryPersonLike[],
  options: ResolveAnniversariesOptions = {},
): ResolvedAnniversary[] {
  const today = toSimpleDate(options.referenceDate)
  const tz = options.tz ?? 7
  const lineageName = options.lineageName ?? 'Gia Phả'

  const items: ResolvedAnniversary[] = []

  for (const person of persons) {
    if (person.is_alive) continue
    const dd = person.death_date
    if (!dd) continue

    const { lunarDay, lunarMonth, lunarYear, lunarLeap, calendarBasis } =
      extractAnniversaryDate(dd, tz)

    if (!(lunarDay && lunarMonth) && !(dd.solar_day && dd.solar_month)) {
      continue
    }

    let solarDate: SimpleDate
    let upcomingLunarYear: number
    let lunarLabel: string
    let upcomingLunarPhrase: string

    if (calendarBasis === 'lunar' && lunarDay && lunarMonth) {
      const occ = nextLunarOccurrence(lunarDay, lunarMonth, today, tz)
      if (!occ) continue
      solarDate = occ.solarDate
      upcomingLunarYear = occ.lunarYear
      lunarLabel = `${lunarDay}/${lunarMonth} ÂL${lunarLeap ? ' (nhuận)' : ''}`
      upcomingLunarPhrase = `ngày ${lunarDay} tháng ${lunarMonth}${lunarLeap ? ' nhuận' : ''} năm ${getCanChiYear(upcomingLunarYear)}`
    } else if (dd.solar_day && dd.solar_month) {
      solarDate = nextSolarOccurrence(dd.solar_day, dd.solar_month, today)
      upcomingLunarYear = solarDate.year
      lunarLabel = `${dd.solar_day}/${dd.solar_month} DL`
      upcomingLunarPhrase = `ngày ${solarDate.day} tháng ${solarDate.month} năm ${solarDate.year} dương lịch`
    } else {
      continue
    }

    const tienThuong = dateFromJulianDay(solarDate.jd - 1)
    const daysUntil = solarDate.jd - today.jd
    const fullName = fullNameOf(person)
    const deathLunarFull = formatDeathLunarFull(
      lunarDay,
      lunarMonth,
      lunarYear,
      lunarLeap,
      dd,
    )

    items.push({
      person_id: person.id,
      full_name: fullName,
      ho: person.ho ?? null,
      ten_huy: person.ten_huy ?? null,
      ten_thuy: person.ten_thuy ?? null,
      gender: person.gender ?? 'unknown',
      avatar: person.avatar ?? null,
      generation_number: person.generation_number ?? null,
      burial_place: person.burial_place ?? null,
      calendar_basis: calendarBasis,
      lunar_day: lunarDay,
      lunar_month: lunarMonth,
      lunar_year: lunarYear,
      lunar_leap_month: lunarLeap,
      solar_day: dd.solar_day ?? null,
      solar_month: dd.solar_month ?? null,
      solar_year: dd.solar_year ?? null,
      lunar_label: lunarLabel,
      death_lunar_full: deathLunarFull,
      next_solar_date: formatIso(solarDate),
      next_solar_display: formatDmy(solarDate),
      next_weekday: getVietnameseWeekday(solarDate.jd),
      tien_thuong_solar_date: formatIso(tienThuong),
      tien_thuong_solar_display: formatDmy(tienThuong),
      upcoming_lunar_year: upcomingLunarYear,
      upcoming_lunar_can_chi: getCanChiYear(upcomingLunarYear),
      days_until: daysUntil,
      is_today: daysUntil === 0,
      is_tomorrow: daysUntil === 1,
      is_within_7_days: daysUntil >= 0 && daysUntil <= 7,
      van_khan_url: buildVanKhanUrl({
        person,
        fullName,
        lineageName,
        deathLunarFull,
        upcomingLunarPhrase,
      }),
    })
  }

  items.sort((a, b) => {
    if (a.days_until !== b.days_until) return a.days_until - b.days_until
    const mA = a.lunar_month ?? a.solar_month ?? 99
    const mB = b.lunar_month ?? b.solar_month ?? 99
    if (mA !== mB) return mA - mB
    const dA = a.lunar_day ?? a.solar_day ?? 99
    const dB = b.lunar_day ?? b.solar_day ?? 99
    return dA - dB
  })

  return items
}

function icsEscape(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n/g, '\\n')
    .replace(/\n/g, '\\n')
}

const utf8Encoder = new TextEncoder()

/** Fold an ICS content line to <= 75 UTF-8 octets per RFC 5545 Section 3.1. */
function foldIcsLine(line: string): string {
  if (utf8Encoder.encode(line).length <= 75) return line

  let out = ''
  let current = ''
  let currentBytes = 0
  let limit = 75

  for (const ch of line) {
    const chBytes = utf8Encoder.encode(ch).length
    if (currentBytes + chBytes > limit) {
      out += current + '\r\n '
      current = ch
      currentBytes = chBytes
      limit = 74 // leading space takes 1 octet
    } else {
      current += ch
      currentBytes += chBytes
    }
  }
  out += current
  return out
}

function occurrencesForEntry(
  entry: ResolvedAnniversary,
  count: number,
  tz: number,
): SimpleDate[] {
  const out: SimpleDate[] = []
  if (entry.calendar_basis === 'lunar' && entry.lunar_day && entry.lunar_month) {
    const startLy = entry.upcoming_lunar_year
    for (let offset = 0; offset < count; offset++) {
      const solar = safeLunarToSolarDate(
        entry.lunar_day,
        entry.lunar_month,
        startLy + offset,
        tz,
      )
      if (solar) out.push(solar)
    }
  } else if (entry.solar_day && entry.solar_month) {
    const first = parseIsoDate(entry.next_solar_date)
    if (first) {
      for (let offset = 0; offset < count; offset++) {
        const y = first.year + offset
        const d = Math.min(entry.solar_day, getSolarMonthDays(entry.solar_month, y) || 28)
        out.push({ year: y, month: entry.solar_month, day: d, jd: julianDayFromDate(d, entry.solar_month, y) })
      }
    }
  }
  return out
}

function formatUtcStamp(date: Date): string {
  return (
    `${pad4(date.getUTCFullYear())}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  )
}

/**
 * Generate a valid RFC 5545 `.ics` calendar string for resolved death anniversaries,
 * including multi-year occurrences and T-7 / T-1 (Tiên Thường) VALARM reminders.
 */
export function generateAnniversariesIcs(
  lineageName: string,
  items: ResolvedAnniversary[],
  yearsCount = 3,
  options: { lineageId?: number | string; now?: Date; tz?: number } = {},
): string {
  const years = Math.max(1, Math.min(10, Math.trunc(yearsCount)))
  const tz = options.tz ?? 7
  const lineageIdPart = options.lineageId != null ? String(options.lineageId) : 'local'
  const nowStamp = formatUtcStamp(options.now ?? new Date())

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gia Pha 365//Lich Gio//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    foldIcsLine(`X-WR-CALNAME:${icsEscape(`Lịch Giỗ - ${lineageName}`)}`),
    'X-WR-TIMEZONE:Asia/Ho_Chi_Minh',
  ]

  for (const entry of items) {
    const occurrences = occurrencesForEntry(entry, years, tz)
    for (const solarDate of occurrences) {
      const nextDay = dateFromJulianDay(solarDate.jd + 1)
      const uid = `gio-lineage-${lineageIdPart}-person-${entry.person_id}-${formatIcsDate(solarDate)}@giapha365.vn`
      const summary = `Ngày giỗ ${entry.full_name} (${entry.lunar_label})`
      const descParts = [
        `Gia phả: ${lineageName}`,
        entry.generation_number ? `Đời thứ ${entry.generation_number}` : null,
        entry.death_lunar_full ? `Ngày mất: ${entry.death_lunar_full}` : null,
        entry.burial_place ? `Nơi an táng: ${entry.burial_place}` : null,
      ].filter((v): v is string => Boolean(v))

      lines.push('BEGIN:VEVENT')
      lines.push(`UID:${uid}`)
      lines.push(`DTSTAMP:${nowStamp}`)
      lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(solarDate)}`)
      lines.push(`DTEND;VALUE=DATE:${formatIcsDate(nextDay)}`)
      lines.push(foldIcsLine(`SUMMARY:${icsEscape(summary)}`))
      lines.push(foldIcsLine(`DESCRIPTION:${icsEscape(descParts.join('\n'))}`))
      lines.push('BEGIN:VALARM')
      lines.push('ACTION:DISPLAY')
      lines.push('TRIGGER:-P7D')
      lines.push(
        foldIcsLine(
          `DESCRIPTION:${icsEscape(`Còn 7 ngày tới ngày giỗ ${entry.full_name}`)}`,
        ),
      )
      lines.push('END:VALARM')
      lines.push('BEGIN:VALARM')
      lines.push('ACTION:DISPLAY')
      lines.push('TRIGGER:-P1D')
      lines.push(
        foldIcsLine(
          `DESCRIPTION:${icsEscape(`Ngày mai là ngày giỗ ${entry.full_name} (hôm nay làm lễ Tiên Thường)`)}`,
        ),
      )
      lines.push('END:VALARM')
      lines.push('END:VEVENT')
    }
  }

  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}
