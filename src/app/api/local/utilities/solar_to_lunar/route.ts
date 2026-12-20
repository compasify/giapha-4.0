// GET / POST /api/local/utilities/solar_to_lunar — pure-TS Vietnamese GMT+7 solar → lunar converter
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { solarToLunar } from '@/lib/lunar/lunar-converter'

function pad2(n: number): string {
    return String(n).padStart(2, '0')
}

function parseSolarParams(input: Record<string, unknown>): {
    year: number
    month: number
    day: number
} | null {
    if (typeof input.date === 'string' && /^\d{4}-\d{1,2}-\d{1,2}$/.test(input.date.trim())) {
        const [y, m, d] = input.date.trim().split('-').map(Number)
        return { year: y, month: m, day: d }
    }
    const year = Number(input.solar_year ?? input.year)
    const month = Number(input.solar_month ?? input.month)
    const day = Number(input.solar_day ?? input.day)
    if (
        !Number.isInteger(year) ||
        !Number.isInteger(month) ||
        !Number.isInteger(day) ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > 31
    ) {
        return null
    }
    return { year, month, day }
}

function convertAndRespond(input: Record<string, unknown>) {
    const parsed = parseSolarParams(input)
    if (!parsed) {
        return NextResponse.json(
            { error: 'Ngày dương lịch không hợp lệ (cần solar_year, solar_month, solar_day)' },
            { status: 400 },
        )
    }

    const res = solarToLunar(parsed.day, parsed.month, parsed.year)
    const solarDate = `${parsed.year}-${pad2(parsed.month)}-${pad2(parsed.day)}`

    return NextResponse.json({
        data: {
            solar_date: solarDate,
            solar_year: parsed.year,
            solar_month: parsed.month,
            solar_day: parsed.day,
            lunar_year: res.year,
            lunar_month: res.month,
            lunar_day: res.day,
            is_leap_month: res.isLeap,
            lunar_leap_month: res.isLeap,
            can_chi_year: res.canChiYear,
            can_chi_month: res.canChiMonth,
            can_chi_day: res.canChiDay,
            jd: res.jd,
        },
    })
}

export async function GET(req: NextRequest) {
    const guard = requireLocalMode()
    if (guard) return guard

    const sp = req.nextUrl.searchParams
    return convertAndRespond({
        date: sp.get('date') ?? undefined,
        solar_year: sp.get('solar_year') ?? sp.get('year') ?? undefined,
        solar_month: sp.get('solar_month') ?? sp.get('month') ?? undefined,
        solar_day: sp.get('solar_day') ?? sp.get('day') ?? undefined,
    })
}

export async function POST(req: NextRequest) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const body = await req.json()
        return convertAndRespond(body ?? {})
    } catch {
        return NextResponse.json({ error: 'JSON không hợp lệ' }, { status: 400 })
    }
}
