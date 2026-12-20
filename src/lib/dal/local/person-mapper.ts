// Shared Person mapping & snapshot utilities for Local DALs
import type { Person, FlexibleDate, FlexibleDateInput } from '@/types/person'

export interface PrismaPersonRecord {
    id: number
    lineageId: number
    ho: string | null
    tenDem: string | null
    ten: string
    gender: string | null
    isAlive: boolean
    generationNumber: number | null
    biography: string | null
    avatar: string | null
    birthDateJson: string | null
    deathDateJson: string | null
    tenThuongGoi: string | null
    tenHuy: string | null
    tenThuy: string | null
    tenHieu: string | null
    hanNomName: string | null
    notes: string | null
    phone: string | null
    email: string | null
    address: string | null
    birthPlace: string | null
    deathPlace: string | null
    burialPlace: string | null
    burialLatitude: number | null
    burialLongitude: number | null
    coverPhoto: string | null
    privacyLevel: number | null
    birthOrder: number
    branchId: number | null
    createdAt: Date
    updatedAt: Date
}

export interface PersonRelationCounts {
    parents_count: number
    children_count: number
    spouses_count: number
}

export function formatPersonFullName(p: {
    ho: string | null
    tenDem: string | null
    ten: string
}): string {
    return [p.ho, p.tenDem, p.ten].filter(Boolean).join(' ')
}

export function parseFlexibleDate(raw: string | null): FlexibleDate | null {
    if (!raw) return null
    try {
        return JSON.parse(raw) as FlexibleDate
    } catch {
        return null
    }
}

export function buildFlexibleDateDisplayString(input: FlexibleDateInput): string {
    if (typeof input.display_string === 'string' && input.display_string.trim()) {
        return input.display_string.trim()
    }
    const calendar = input.calendar_type ?? 'solar'
    if (calendar === 'lunar' && (input.lunar_day || input.lunar_month || input.lunar_year)) {
        const parts: string[] = []
        if (input.lunar_day) parts.push(String(input.lunar_day).padStart(2, '0'))
        if (input.lunar_month) parts.push(String(input.lunar_month).padStart(2, '0'))
        if (input.lunar_year) parts.push(String(input.lunar_year))
        const leap = input.lunar_leap_month ? ' (nhuận)' : ''
        return `${parts.join('/')}${leap} ÂL`
    }
    const day = input.solar_day ?? input.day
    const month = input.solar_month ?? input.month
    const year = input.solar_year ?? input.year
    const parts: string[] = []
    if (day) parts.push(String(day).padStart(2, '0'))
    if (month) parts.push(String(month).padStart(2, '0'))
    if (year) parts.push(String(year))
    return parts.join('/')
}

export function normalizeFlexibleDateInput(
    input: FlexibleDateInput | null | undefined,
    defaultDateType: string,
): Record<string, unknown> | null {
    if (!input) return null
    if (input._destroy === true || input._destroy === 'true') return null

    const displayString = buildFlexibleDateDisplayString(input)
    return {
        ...input,
        id: input.id ?? 0,
        date_type: input.date_type ?? defaultDateType,
        solar_year: input.solar_year ?? null,
        solar_month: input.solar_month ?? null,
        solar_day: input.solar_day ?? null,
        lunar_year: input.lunar_year ?? null,
        lunar_month: input.lunar_month ?? null,
        lunar_day: input.lunar_day ?? null,
        lunar_leap_month: Boolean(input.lunar_leap_month ?? false),
        date_precision: input.date_precision ?? 0,
        date_qualifier: input.date_qualifier ?? 'exact',
        range_year_start: input.range_year_start ?? null,
        range_year_end: input.range_year_end ?? null,
        date_note: input.date_note ?? null,
        calendar_type: input.calendar_type ?? 'solar',
        display_string: displayString,
    }
}

export function mapPersonRecord(
    record: PrismaPersonRecord,
    counts?: PersonRelationCounts,
): Person {
    const birth = parseFlexibleDate(record.birthDateJson)
    const death = parseFlexibleDate(record.deathDateJson)

    return {
        id: record.id,
        lineage_id: record.lineageId,
        branch_id: record.branchId,
        ho: record.ho,
        ten_dem: record.tenDem,
        ten: record.ten,
        ten_thuong_goi: record.tenThuongGoi,
        ten_huy: record.tenHuy,
        ten_thuy: record.tenThuy,
        ten_hieu: record.tenHieu,
        han_nom_name: record.hanNomName,
        gender: (record.gender ?? 'unknown') as Person['gender'],
        is_alive: record.isAlive,
        generation_number: record.generationNumber,
        biography: record.biography,
        avatar: record.avatar,
        birth_date: birth,
        death_date: death,
        full_name: formatPersonFullName(record),
        created_at: record.createdAt.toISOString(),
        updated_at: record.updatedAt.toISOString(),
        notes: record.notes,
        phone: record.phone,
        email: record.email,
        address: record.address,
        birth_place: record.birthPlace,
        death_place: record.deathPlace,
        burial_place: record.burialPlace,
        burial_latitude: record.burialLatitude,
        burial_longitude: record.burialLongitude,
        cover_photo: record.coverPhoto,
        privacy_level: record.privacyLevel,
        birth_order: record.birthOrder,
        parents_count: counts?.parents_count ?? 0,
        children_count: counts?.children_count ?? 0,
        spouses_count: counts?.spouses_count ?? 0,
    }
}

/** Build a snake_case snapshot of all restorable Person fields for LineageAuditLog. */
export function buildPersonSnapshot(record: PrismaPersonRecord): Record<string, unknown> {
    return {
        ho: record.ho,
        ten_dem: record.tenDem,
        ten: record.ten,
        ten_thuong_goi: record.tenThuongGoi,
        ten_huy: record.tenHuy,
        ten_thuy: record.tenThuy,
        ten_hieu: record.tenHieu,
        han_nom_name: record.hanNomName,
        gender: record.gender ?? 'unknown',
        is_alive: record.isAlive,
        generation_number: record.generationNumber,
        branch_id: record.branchId,
        biography: record.biography,
        avatar: record.avatar,
        birth_date_json: record.birthDateJson,
        death_date_json: record.deathDateJson,
        birth_place: record.birthPlace,
        death_place: record.deathPlace,
        burial_place: record.burialPlace,
        burial_latitude: record.burialLatitude,
        burial_longitude: record.burialLongitude,
        cover_photo: record.coverPhoto,
        privacy_level: record.privacyLevel,
        birth_order: record.birthOrder,
        notes: record.notes,
        phone: record.phone,
        email: record.email,
        address: record.address,
    }
}

/** Convert a stored snapshot back into Prisma Person update/create field values. */
export function snapshotToPrismaPersonData(snapshot: Record<string, unknown>) {
    return {
        ho: (snapshot.ho as string | null | undefined) ?? null,
        tenDem: (snapshot.ten_dem as string | null | undefined) ?? null,
        ten: String(snapshot.ten ?? 'Không rõ'),
        tenThuongGoi: (snapshot.ten_thuong_goi as string | null | undefined) ?? null,
        tenHuy: (snapshot.ten_huy as string | null | undefined) ?? null,
        tenThuy: (snapshot.ten_thuy as string | null | undefined) ?? null,
        tenHieu: (snapshot.ten_hieu as string | null | undefined) ?? null,
        hanNomName: (snapshot.han_nom_name as string | null | undefined) ?? null,
        gender: (snapshot.gender as string | null | undefined) ?? 'unknown',
        isAlive: typeof snapshot.is_alive === 'boolean' ? snapshot.is_alive : true,
        generationNumber:
            typeof snapshot.generation_number === 'number' ? snapshot.generation_number : null,
        branchId: typeof snapshot.branch_id === 'number' ? snapshot.branch_id : null,
        biography: (snapshot.biography as string | null | undefined) ?? null,
        avatar: (snapshot.avatar as string | null | undefined) ?? null,
        birthDateJson: (snapshot.birth_date_json as string | null | undefined) ?? null,
        deathDateJson: (snapshot.death_date_json as string | null | undefined) ?? null,
        birthPlace: (snapshot.birth_place as string | null | undefined) ?? null,
        deathPlace: (snapshot.death_place as string | null | undefined) ?? null,
        burialPlace: (snapshot.burial_place as string | null | undefined) ?? null,
        burialLatitude:
            typeof snapshot.burial_latitude === 'number' ? snapshot.burial_latitude : null,
        burialLongitude:
            typeof snapshot.burial_longitude === 'number' ? snapshot.burial_longitude : null,
        coverPhoto: (snapshot.cover_photo as string | null | undefined) ?? null,
        privacyLevel:
            typeof snapshot.privacy_level === 'number' ? snapshot.privacy_level : 1,
        birthOrder: typeof snapshot.birth_order === 'number' ? snapshot.birth_order : 0,
        notes: (snapshot.notes as string | null | undefined) ?? null,
        phone: (snapshot.phone as string | null | undefined) ?? null,
        email: (snapshot.email as string | null | undefined) ?? null,
        address: (snapshot.address as string | null | undefined) ?? null,
    }
}
