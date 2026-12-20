/**
 * Vietnamese Excel-compatible (UTF-8 BOM) CSV export, downloadable sample template,
 * and tolerant CSV parser with preview + validation warnings.
 * Ported from `amlich-backend/app/services/genealogy/vietnamese_csv_service.rb`.
 */

import {
  PARENT_RELATIONSHIP_TYPES,
  SPOUSE_RELATIONSHIP_TYPES,
  getRelFromId,
  getRelToId,
  type GenealogyDateLike,
  type GenealogyPersonLike,
  type GenealogyRelationshipLike,
  type ImportFlexibleDateInput,
  type ImportPersonPayload,
  type ImportRelationshipPayload,
} from './types'

export const UTF8_BOM = '\uFEFF'

export const VIETNAMESE_CSV_HEADERS = [
  'Mã',
  'Họ',
  'Tên đệm',
  'Tên',
  'Giới tính',
  'Đời',
  'Ngày sinh (Dương)',
  'Ngày sinh (Âm)',
  'Còn sống',
  'Ngày mất (Âm)',
  'Ngày mất (Dương)',
  'Mã Cha',
  'Mã Mẹ',
  'Mã Vợ/Chồng',
  'Thứ tự con',
  'SĐT',
  'Email',
  'Quê quán',
  'Nơi an táng',
  'Tiểu sử',
] as const

export interface VietnameseCsvParseResult {
  persons: ImportPersonPayload[]
  relationships: ImportRelationshipPayload[]
  warnings: string[]
  preview: {
    persons_count: number
    relationships_count: number
    warnings: string[]
    sample_persons: ImportPersonPayload[]
  }
}

function escapeCsvCell(value: string): string {
  const needsQuote = /[",\r\n;]/.test(value)
  if (!needsQuote) return value
  return `"${value.replace(/"/g, '""')}"`
}

function buildCsv(rows: string[][]): string {
  const lines = [
    VIETNAMESE_CSV_HEADERS.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map((cell) => escapeCsvCell(cell ?? '')).join(',')),
  ]
  return `${UTF8_BOM}${lines.join('\r\n')}\r\n`
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function pad4(n: number): string {
  return String(n).padStart(4, '0')
}

function formatSolar(d: GenealogyDateLike | null | undefined): string {
  if (!d) return ''
  if (d.solar_day && d.solar_month && d.solar_year) {
    return `${pad2(d.solar_day)}/${pad2(d.solar_month)}/${pad4(d.solar_year)}`
  }
  if (d.solar_day && d.solar_month) {
    return `${pad2(d.solar_day)}/${pad2(d.solar_month)}`
  }
  if (d.solar_month && d.solar_year) {
    return `${pad2(d.solar_month)}/${pad4(d.solar_year)}`
  }
  if (d.solar_year) return String(d.solar_year)
  return ''
}

function formatLunar(d: GenealogyDateLike | null | undefined): string {
  if (!d) return ''
  const suffix = d.lunar_leap_month ? ' (nhuận)' : ''
  if (d.lunar_day && d.lunar_month && d.lunar_year) {
    return `${pad2(d.lunar_day)}/${pad2(d.lunar_month)}/${pad4(d.lunar_year)}${suffix}`
  }
  if (d.lunar_day && d.lunar_month) {
    return `${pad2(d.lunar_day)}/${pad2(d.lunar_month)}${suffix}`
  }
  if (d.lunar_month && d.lunar_year) {
    return `${pad2(d.lunar_month)}/${pad4(d.lunar_year)}${suffix}`
  }
  if (d.lunar_year) return String(d.lunar_year)
  return ''
}

function genderLabel(gender: string): string {
  if (gender === 'male') return 'Nam'
  if (gender === 'female') return 'Nữ'
  return ''
}

/** Generate a downloadable UTF-8 BOM Vietnamese CSV sample template. */
export function generateVietnameseCsvTemplate(): string {
  const rows: string[][] = [
    ['GP1', 'Nguyễn', 'Văn', 'Tổ', 'Nam', '1', '1920', '', 'Không', '15/08/1995', '', '', '', 'GP2', '1', '', '', 'Thái Bình', 'Nghĩa trang quê nhà', 'Cụ thủy tổ khai lập chi họ'],
    ['GP2', 'Trần', 'Thị', 'An', 'Nữ', '1', '1924', '', 'Không', '03/03/2002', '', '', '', 'GP1', '1', '', '', 'Thái Bình', 'Nghĩa trang quê nhà', 'Cụ bà đảm đang, hiền hậu'],
    ['GP3', 'Nguyễn', 'Văn', 'Trưởng', 'Nam', '2', '10/05/1948', '', 'Có', '', '', 'GP1', 'GP2', '', '1', '0912345678', '', 'Hà Nội', '', 'Con trưởng đời thứ 2'],
  ]
  return buildCsv(rows)
}

/** Export lineage persons & relationships into an Excel-compatible UTF-8 BOM Vietnamese CSV. */
export function exportVietnameseCsv(
  persons: GenealogyPersonLike[],
  relationships: GenealogyRelationshipLike[],
): string {
  const sorted = [...persons].sort((a, b) => {
    const ga = a.generation_number ?? Number.MAX_SAFE_INTEGER
    const gb = b.generation_number ?? Number.MAX_SAFE_INTEGER
    return ga !== gb ? ga - gb : a.id - b.id
  })
  const personsById = new Map(sorted.map((p) => [p.id, p]))

  const fatherOf = new Map<number, string>()
  const motherOf = new Map<number, string>()
  const spousesOf = new Map<number, string[]>()

  for (const r of relationships) {
    const fromId = getRelFromId(r)
    const toId = getRelToId(r)
    if (fromId == null || toId == null) continue

    if (PARENT_RELATIONSHIP_TYPES.has(r.relationship_type)) {
      const parent = personsById.get(fromId)
      if (!parent) continue
      if (parent.gender === 'female') {
        if (!motherOf.has(toId)) motherOf.set(toId, `P${parent.id}`)
      } else if (!fatherOf.has(toId)) {
        fatherOf.set(toId, `P${parent.id}`)
      }
    } else if (SPOUSE_RELATIONSHIP_TYPES.has(r.relationship_type)) {
      const a = spousesOf.get(fromId) ?? []
      if (!a.includes(`P${toId}`)) a.push(`P${toId}`)
      spousesOf.set(fromId, a)
      const b = spousesOf.get(toId) ?? []
      if (!b.includes(`P${fromId}`)) b.push(`P${fromId}`)
      spousesOf.set(toId, b)
    }
  }

  const rows = sorted.map((p) => [
    `P${p.id}`,
    p.ho ?? '',
    p.ten_dem ?? '',
    p.ten ?? '',
    genderLabel(p.gender),
    p.generation_number != null ? String(p.generation_number) : '',
    formatSolar(p.birth_date),
    formatLunar(p.birth_date),
    p.is_alive ? 'Có' : 'Không',
    formatLunar(p.death_date),
    formatSolar(p.death_date),
    fatherOf.get(p.id) ?? '',
    motherOf.get(p.id) ?? '',
    (spousesOf.get(p.id) ?? []).join('; '),
    p.birth_order && p.birth_order > 0 ? String(p.birth_order) : '',
    p.phone ?? '',
    p.email ?? '',
    p.birth_place ?? '',
    p.burial_place ?? '',
    p.biography ?? '',
  ])

  return buildCsv(rows)
}

type CanonicalField =
  | 'code'
  | 'full_name'
  | 'ho'
  | 'ten_dem'
  | 'ten'
  | 'gender'
  | 'generation'
  | 'birth_solar'
  | 'birth_lunar'
  | 'is_alive'
  | 'death_lunar'
  | 'death_solar'
  | 'father'
  | 'mother'
  | 'spouse'
  | 'birth_order'
  | 'phone'
  | 'email'
  | 'birth_place'
  | 'burial_place'
  | 'biography'

const HEADER_ALIASES: Record<string, CanonicalField> = {
  'mã': 'code',
  ma: 'code',
  id: 'code',
  code: 'code',
  'mã tv': 'code',
  'ma tv': 'code',
  'họ và tên': 'full_name',
  'ho va ten': 'full_name',
  'họ tên': 'full_name',
  'ho ten': 'full_name',
  full_name: 'full_name',
  fullname: 'full_name',
  'họ': 'ho',
  ho: 'ho',
  'tên đệm': 'ten_dem',
  'ten dem': 'ten_dem',
  'đệm': 'ten_dem',
  dem: 'ten_dem',
  ten_dem: 'ten_dem',
  'tên': 'ten',
  ten: 'ten',
  'tên gọi': 'ten',
  name: 'ten',
  'giới tính': 'gender',
  'gioi tinh': 'gender',
  gender: 'gender',
  sex: 'gender',
  'đời': 'generation',
  doi: 'generation',
  'thế hệ': 'generation',
  'the he': 'generation',
  generation: 'generation',
  generation_number: 'generation',
  'ngày sinh (dương)': 'birth_solar',
  'ngay sinh (duong)': 'birth_solar',
  'ngày sinh': 'birth_solar',
  'ngay sinh': 'birth_solar',
  'năm sinh': 'birth_solar',
  'nam sinh': 'birth_solar',
  birth_date: 'birth_solar',
  birth_year: 'birth_solar',
  'ngày sinh (âm)': 'birth_lunar',
  'ngay sinh (am)': 'birth_lunar',
  'ngày sinh âm': 'birth_lunar',
  'ngay sinh am': 'birth_lunar',
  birth_lunar: 'birth_lunar',
  'còn sống': 'is_alive',
  'con song': 'is_alive',
  'trạng thái': 'is_alive',
  'trang thai': 'is_alive',
  is_alive: 'is_alive',
  'ngày mất (âm)': 'death_lunar',
  'ngay mat (am)': 'death_lunar',
  'ngày giỗ': 'death_lunar',
  'ngay gio': 'death_lunar',
  'ngày giỗ (âm)': 'death_lunar',
  'ngay gio (am)': 'death_lunar',
  'ngày mất': 'death_lunar',
  'ngay mat': 'death_lunar',
  death_lunar: 'death_lunar',
  'ngày mất (dương)': 'death_solar',
  'ngay mat (duong)': 'death_solar',
  'năm mất': 'death_solar',
  'nam mat': 'death_solar',
  death_solar: 'death_solar',
  death_year: 'death_solar',
  'mã cha': 'father',
  'ma cha': 'father',
  cha: 'father',
  'tên cha': 'father',
  'ten cha': 'father',
  'bố': 'father',
  bo: 'father',
  father: 'father',
  'mã mẹ': 'mother',
  'ma me': 'mother',
  'mẹ': 'mother',
  me: 'mother',
  'tên mẹ': 'mother',
  'ten me': 'mother',
  mother: 'mother',
  'mã vợ/chồng': 'spouse',
  'ma vo/chong': 'spouse',
  'vợ/chồng': 'spouse',
  'vo/chong': 'spouse',
  'vợ chồng': 'spouse',
  'vo chong': 'spouse',
  spouse: 'spouse',
  'thứ tự con': 'birth_order',
  'thu tu con': 'birth_order',
  'con thứ': 'birth_order',
  'con thu': 'birth_order',
  birth_order: 'birth_order',
  'sđt': 'phone',
  sdt: 'phone',
  'điện thoại': 'phone',
  'dien thoai': 'phone',
  phone: 'phone',
  email: 'email',
  'quê quán': 'birth_place',
  'que quan': 'birth_place',
  'nơi sinh': 'birth_place',
  'noi sinh': 'birth_place',
  birth_place: 'birth_place',
  'nơi an táng': 'burial_place',
  'noi an tang': 'burial_place',
  'mộ phần': 'burial_place',
  'mo phan': 'burial_place',
  burial_place: 'burial_place',
  'tiểu sử': 'biography',
  'tieu su': 'biography',
  'ghi chú': 'biography',
  'ghi chu': 'biography',
  biography: 'biography',
  notes: 'biography',
}

function detectSeparator(text: string): ',' | ';' {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const semicolons = (firstLine.match(/;/g) ?? []).length
  const commas = (firstLine.match(/,/g) ?? []).length
  return semicolons > commas ? ';' : ','
}

/** RFC-4180 compliant CSV matrix parser supporting quoted fields & embedded newlines. */
function parseCsvMatrix(text: string, sep: ',' | ';'): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === sep) {
      row.push(field)
      field = ''
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''))
}

interface ParsedDateParts {
  day: number | null
  month: number | null
  year: number | null
  leap: boolean
}

function parseDateParts(raw: string | undefined): ParsedDateParts | null {
  const s = (raw ?? '').trim()
  if (!s) return null

  const lower = s.toLowerCase()
  const leap = lower.includes('nhuận') || lower.includes('nhuan')
  const cleaned = s.replace(/\(.*?\)|nhuận|nhuan|âl|dl/gi, '').trim()

  let m = cleaned.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{3,4})$/)
  if (m) {
    return { day: Number(m[1]), month: Number(m[2]), year: Number(m[3]), leap }
  }
  m = cleaned.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/)
  if (m) {
    return { day: Number(m[3]), month: Number(m[2]), year: Number(m[1]), leap }
  }
  m = cleaned.match(/^(\d{1,2})[/.-](\d{1,2})$/)
  if (m) {
    return { day: Number(m[1]), month: Number(m[2]), year: null, leap }
  }
  m = cleaned.match(/^(\d{1,2})[/.-](\d{4})$/)
  if (m) {
    return { day: null, month: Number(m[1]), year: Number(m[2]), leap }
  }
  m = cleaned.match(/^(\d{4})$/)
  if (m) {
    return { day: null, month: null, year: Number(m[1]), leap }
  }
  return null
}

function buildFlexibleDateInput(
  solar: ParsedDateParts | null,
  lunar: ParsedDateParts | null,
): ImportFlexibleDateInput | null {
  if (!solar && !lunar) return null
  return {
    solar_day: solar?.day ?? null,
    solar_month: solar?.month ?? null,
    solar_year: solar?.year ?? null,
    lunar_day: lunar?.day ?? null,
    lunar_month: lunar?.month ?? null,
    lunar_year: lunar?.year ?? null,
    lunar_leap_month: lunar?.leap ?? false,
    calendar_type: lunar && !solar ? 'lunar' : 'solar',
  }
}

function parseGender(val: string | undefined): ImportPersonPayload['gender'] {
  switch ((val ?? '').toLowerCase().trim()) {
    case 'nam':
    case 'male':
    case 'm':
    case 'trai':
    case '1':
      return 'male'
    case 'nữ':
    case 'nu':
    case 'female':
    case 'f':
    case 'gái':
    case 'gai':
    case '2':
      return 'female'
    default:
      return 'unknown'
  }
}

const DEAD_TOKENS = new Set(['không', 'khong', 'k', 'mất', 'mat', 'đã mất', 'da mat', 'false', '0', 'no', 'n'])
const ALIVE_TOKENS = new Set(['có', 'co', 'c', 'sống', 'song', 'còn sống', 'con song', 'true', '1', 'yes', 'y'])

function parseAlive(val: string | undefined, hasDeathDate: boolean): boolean {
  const s = (val ?? '').toLowerCase().trim()
  if (DEAD_TOKENS.has(s)) return false
  if (ALIVE_TOKENS.has(s)) return true
  return !hasDeathDate
}

function parsePositiveInt(val: string | undefined): number | null {
  const digits = (val ?? '').replace(/[^\d]/g, '')
  if (!digits) return null
  const n = Number(digits)
  return Number.isFinite(n) && n > 0 ? n : null
}

function resolveNameParts(
  normalized: Partial<Record<CanonicalField, string>>,
): [string | null, string | null, string | null] {
  if (normalized.ten?.trim()) {
    return [
      normalized.ho?.trim() || null,
      normalized.ten_dem?.trim() || null,
      normalized.ten.trim(),
    ]
  }
  if (normalized.full_name?.trim()) {
    const parts = normalized.full_name.trim().split(/\s+/)
    if (parts.length === 1) return [null, null, parts[0]]
    if (parts.length === 2) return [parts[0], null, parts[1]]
    return [parts[0], parts.slice(1, -1).join(' '), parts[parts.length - 1]]
  }
  return [null, null, null]
}

/**
 * Parse a Vietnamese CSV text (comma or semicolon separated, optional UTF-8 BOM)
 * into a tolerant import payload + preview summary + Vietnamese warnings.
 */
export function parseVietnameseCsv(csvText: string): VietnameseCsvParseResult {
  const cleaned = String(csvText ?? '').replace(/^\uFEFF/, '').trim()
  if (!cleaned) {
    const warnings = ['Nội dung CSV trống']
    return {
      persons: [],
      relationships: [],
      warnings,
      preview: { persons_count: 0, relationships_count: 0, warnings, sample_persons: [] },
    }
  }

  const sep = detectSeparator(cleaned)
  const matrix = parseCsvMatrix(cleaned, sep)
  if (matrix.length < 2) {
    const warnings = ['Không tìm thấy dòng dữ liệu nào']
    return {
      persons: [],
      relationships: [],
      warnings,
      preview: { persons_count: 0, relationships_count: 0, warnings, sample_persons: [] },
    }
  }

  const headerFields: Array<CanonicalField | null> = matrix[0].map((raw) => {
    const key = raw.toLowerCase().replace(/\s+/g, ' ').trim()
    return HEADER_ALIASES[key] ?? null
  })

  const persons: ImportPersonPayload[] = []
  const rawLinks: Array<{
    rowNum: number
    childTemp: string
    fatherRef?: string
    motherRef?: string
    spouseRefs?: string
  }> = []
  const warnings: string[] = []
  const codeByName = new Map<string, string>()
  const seenCodes = new Set<string>()

  for (let i = 1; i < matrix.length; i++) {
    const rowNum = i + 1
    const cells = matrix[i]
    const normalized: Partial<Record<CanonicalField, string>> = {}
    for (let c = 0; c < headerFields.length; c++) {
      const field = headerFields[c]
      if (field) normalized[field] = (cells[c] ?? '').trim()
    }

    const [ho, tenDem, ten] = resolveNameParts(normalized)
    if (!ten) {
      warnings.push(`Dòng ${rowNum}: Thiếu Tên, đã bỏ qua.`)
      continue
    }

    let tempId = normalized.code?.trim() || `ROW${rowNum}`
    if (seenCodes.has(tempId)) {
      const renamed = `${tempId}_${rowNum}`
      warnings.push(`Dòng ${rowNum}: Trùng mã '${tempId}', tự đổi thành '${renamed}'.`)
      tempId = renamed
    }
    seenCodes.add(tempId)

    const fullName = [ho, tenDem, ten].filter(Boolean).join(' ')
    const lowerName = fullName.toLowerCase()
    if (!codeByName.has(lowerName)) codeByName.set(lowerName, tempId)

    const birthSolar = parseDateParts(normalized.birth_solar)
    const birthLunar = parseDateParts(normalized.birth_lunar)
    const deathLunar = parseDateParts(normalized.death_lunar)
    const deathSolar = parseDateParts(normalized.death_solar)
    const isAlive = parseAlive(normalized.is_alive, Boolean(deathLunar || deathSolar))

    persons.push({
      tempId,
      ho,
      ten_dem: tenDem,
      ten,
      gender: parseGender(normalized.gender),
      is_alive: isAlive,
      generation_number: parsePositiveInt(normalized.generation),
      birth_order: parsePositiveInt(normalized.birth_order) ?? 0,
      phone: normalized.phone || null,
      email: normalized.email || null,
      birth_place: normalized.birth_place || null,
      burial_place: normalized.burial_place || null,
      biography: normalized.biography || null,
      birth_date: buildFlexibleDateInput(birthSolar, birthLunar),
      death_date: buildFlexibleDateInput(deathSolar, deathLunar),
      birth_year: birthSolar?.year ?? birthLunar?.year ?? null,
      death_year: deathSolar?.year ?? deathLunar?.year ?? null,
    })

    rawLinks.push({
      rowNum,
      childTemp: tempId,
      fatherRef: normalized.father,
      motherRef: normalized.mother,
      spouseRefs: normalized.spouse,
    })
  }

  const resolveRef = (ref: string): string | null => {
    const key = ref.trim()
    if (seenCodes.has(key)) return key
    return codeByName.get(key.toLowerCase()) ?? null
  }

  const relationships: ImportRelationshipPayload[] = []
  const seenRel = new Set<string>()

  for (const link of rawLinks) {
    for (const parentRef of [link.fatherRef, link.motherRef]) {
      if (!parentRef?.trim()) continue
      const parentCode = resolveRef(parentRef)
      if (!parentCode) {
        warnings.push(`Dòng ${link.rowNum}: Không tìm thấy Cha/Mẹ '${parentRef}' trong file CSV.`)
        continue
      }
      if (parentCode === link.childTemp) continue

      const key = `parent:${parentCode}:${link.childTemp}`
      if (seenRel.has(key)) continue
      seenRel.add(key)
      relationships.push({
        from_temp: parentCode,
        to_temp: link.childTemp,
        type: 'biological_parent',
      })
    }

    if (!link.spouseRefs?.trim()) continue
    const refs = link.spouseRefs
      .split(/[;|]/)
      .map((s) => s.trim())
      .filter(Boolean)

    for (const sref of refs) {
      const spouseCode = resolveRef(sref)
      if (!spouseCode) {
        warnings.push(`Dòng ${link.rowNum}: Không tìm thấy Vợ/Chồng '${sref}' trong file CSV.`)
        continue
      }
      if (spouseCode === link.childTemp) continue

      const pair = [link.childTemp, spouseCode].sort()
      const key = `spouse:${pair[0]}:${pair[1]}`
      if (seenRel.has(key)) continue
      seenRel.add(key)
      relationships.push({
        from_temp: pair[0],
        to_temp: pair[1],
        type: 'spouse_married',
      })
    }
  }

  return {
    persons,
    relationships,
    warnings,
    preview: {
      persons_count: persons.length,
      relationships_count: relationships.length,
      warnings,
      sample_persons: persons.slice(0, 25),
    },
  }
}
