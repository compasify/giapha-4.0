// GET / POST /api/local/utilities/lunar_to_solar — pure-TS Vietnamese GMT+7 lunar → solar converter
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { lunarToSolar } from '@/lib/lunar/lunar-converter'

function pad2(n: number): string {
    return String(n).padStart(2, '0')
}

function parseBool(val: unknown): boolean {
    return val === true || val === 'true' || val === '1' || val === 1
}

function convertAndRespond(input: Record<string, unknown>) {
    const year = Number(input.lunar_year ?? input.year)
    const month = Number(input.lunar_month ?? input.month)
    const day = Number(input.lunar_day ?? input.day)
    const isLeap = parseBool(input.is_leap_month ?? input.lunar_leap_month ?? input.is_leap)

    if (
        !Number.isInteger(year) ||
        !Number.isInteger(month) ||
        !Number.isInteger(day) ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > 30
    ) {
        return NextResponse.json(
            { error: 'Ngày âm lịch không hợp lệ (cần lunar_year, lunar_month, lunar_day)' },
            { status: 400 },
        )
    }

    const res = lunarToSolar(day, month, year, isLeap)
    if (!res) {
        return NextResponse.json(
            { error: `Tháng ${month}${isLeap ? ' nhuận' : ''} năm ${year} không tồn tại trong lịch âm` },
            { status: 422 },
        )
    }

    const solarDate = `${res.year}-${pad2(res.month)}-${pad2(res.day)}`

    return NextResponse.json({
        data: {
            solar_date: solarDate,
            solar_year: res.year,
            solar_month: res.month,
            solar_day: res.day,
            lunar_year: year,
            lunar_month: month,
            lunar_day: day,
            is_leap_month: isLeap,
            jd: res.jd,
        },
    })
}

export async function GET(req: NextRequest) {
    const guard = requireLocalMode()
    if (guard) return guard

    const sp = req.nextUrl.searchParams
    return convertAndRespond({
        lunar_year: sp.get('lunar_year') ?? sp.get('year') ?? undefined,
        lunar_month: sp.get('lunar_month') ?? sp.get('month') ?? undefined,
        lunar_day: sp.get('lunar_day') ?? sp.get('day') ?? undefined,
        is_leap_month:
            sp.get('is_leap_month') ?? sp.get('lunar_leap_month') ?? sp.get('is_leap') ?? undefined,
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
