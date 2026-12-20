// GET /api/local/lineages/:id/audit_logs
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const limitRaw = req.nextUrl.searchParams.get('limit')
        const limit = limitRaw ? Math.min(Math.max(Number(limitRaw), 1), 500) : 100
        const dal = await getDAL()
        const audit_logs = await dal.auditLogs.listByLineage(Number(id), { limit })
        return NextResponse.json({
            data: {
                can_rollback: true,
                audit_logs,
            },
        })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
