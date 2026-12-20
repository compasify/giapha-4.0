// POST /api/local/lineages/:id/recalculate_generations
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const body = await req.json().catch(() => ({}))
        const dal = await getDAL()
        const result = await dal.lineages.recalculateGenerations(Number(id), {
            updates: Array.isArray(body.updates) ? body.updates : undefined,
            only_missing: body.only_missing === true || body.only_missing === 'true',
        })
        return NextResponse.json({ success: true, data: result })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
