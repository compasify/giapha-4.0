// GET /api/local/lineages/:id/anniversaries — Smart lunar death anniversaries, Cầu Đương 5-yr schedule & .ics calendar feed
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'
import {
    generateAnniversariesIcs,
    resolveAnniversaries,
} from '@/lib/lunar/anniversary-resolver'
import { buildCauDuongSchedule } from '@/lib/lunar/cau-duong-scheduler'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const lineageId = Number(id)
        const sp = req.nextUrl.searchParams
        const format = (sp.get('format') ?? sp.get('file_format') ?? 'json').toLowerCase()

        const dal = await getDAL()
        const [lineage, branches, personsRes, relsRes] = await Promise.all([
            dal.lineages.get(lineageId),
            dal.branches.listByLineage(lineageId),
            dal.persons.listByLineage(lineageId, { page: 1, per_page: 10000 }),
            dal.relationships.listByLineage(lineageId, { per_page: 10000 }),
        ])

        const anniversaries = resolveAnniversaries(personsRes.data, {
            lineageName: lineage.name,
        })

        if (format === 'ics') {
            const yearsParam = Number(sp.get('years') ?? '3')
            const yearsCount =
                Number.isInteger(yearsParam) && yearsParam >= 1 && yearsParam <= 10
                    ? yearsParam
                    : 3
            const icsContent = generateAnniversariesIcs(lineage.name, anniversaries, yearsCount)
            return new NextResponse(icsContent, {
                status: 200,
                headers: {
                    'Content-Type': 'text/calendar; charset=utf-8',
                    'Content-Disposition': `attachment; filename="lich-gio-${lineage.id}.ics"`,
                },
            })
        }

        const configuredStartYear =
            typeof lineage.settings?.cau_duong_start_year === 'number'
                ? lineage.settings.cau_duong_start_year
                : null

        const cau_duong = buildCauDuongSchedule({
            branches,
            persons: personsRes.data,
            relationships: relsRes.data,
            startYear: configuredStartYear,
            years: 5,
        })

        const today = new Date().toISOString().slice(0, 10)

        return NextResponse.json({
            data: {
                lineage_id: lineage.id,
                lineage_name: lineage.name,
                today,
                anniversaries,
                cau_duong,
            },
        })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
