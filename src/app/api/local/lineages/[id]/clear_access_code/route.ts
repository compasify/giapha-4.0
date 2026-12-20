// POST /api/local/lineages/:id/clear_access_code
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const dal = await getDAL()
        const result = await dal.lineages.clearAccessCode(Number(id))
        return NextResponse.json({
            success: true,
            data: { message: 'Đã tắt mã truy cập', ...result },
        })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message, message }, { status: 422 })
    }
}
