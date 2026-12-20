// GET / PATCH / DELETE /api/local/lineages/:id/branches/:branchId
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string; branchId: string }> }

export async function GET(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { branchId } = await params
        const dal = await getDAL()
        const branch = await dal.branches.get(Number(branchId))
        return NextResponse.json({ data: branch })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 404 })
    }
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { branchId } = await params
        const body = await req.json()
        const payload = body.branch ?? body
        const dal = await getDAL()
        const branch = await dal.branches.update(Number(branchId), payload)
        return NextResponse.json({ success: true, data: branch })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 422 })
    }
}

export async function DELETE(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { branchId } = await params
        const dal = await getDAL()
        await dal.branches.delete(Number(branchId))
        return new NextResponse(null, { status: 204 })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
