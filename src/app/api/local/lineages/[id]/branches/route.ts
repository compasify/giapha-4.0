// GET /api/local/lineages/:id/branches
// POST /api/local/lineages/:id/branches
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const dal = await getDAL()
        const branches = await dal.branches.listByLineage(Number(id))
        return NextResponse.json({ data: branches })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const body = await req.json()
        const payload = body.branch ?? body
        const dal = await getDAL()
        const branch = await dal.branches.create(Number(id), payload)
        return NextResponse.json({ success: true, data: branch }, { status: 201 })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 422 })
    }
}
