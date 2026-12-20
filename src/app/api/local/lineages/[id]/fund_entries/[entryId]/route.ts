// PATCH / DELETE /api/local/lineages/:id/fund_entries/:entryId
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string; entryId: string }> }

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { entryId } = await params
        const body = await req.json()
        const payload = body.fund_entry ?? body
        const dal = await getDAL()
        const entry = await dal.fundEntries.update(Number(entryId), payload)
        return NextResponse.json({ success: true, data: entry })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 422 })
    }
}

export async function DELETE(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { entryId } = await params
        const dal = await getDAL()
        await dal.fundEntries.delete(Number(entryId))
        return NextResponse.json({ success: true, message: 'Đã xóa khoản ghi thu/chi' })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
