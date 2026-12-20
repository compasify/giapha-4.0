// POST /api/local/lineages/:id/audit_logs/:logId/rollback
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string; logId: string }> }

export async function POST(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id, logId } = await params
        const dal = await getDAL()
        const result = await dal.auditLogs.rollback(Number(id), Number(logId))
        return NextResponse.json({
            success: true,
            data: {
                person_id: result.person_id,
                person_name: result.person_name,
                person: result.person,
                audit_log: result.audit_log,
            },
        })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 422 })
    }
}
