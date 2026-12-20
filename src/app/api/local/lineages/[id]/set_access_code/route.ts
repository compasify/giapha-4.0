// POST /api/local/lineages/:id/set_access_code
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const body = await req.json()
        const code = String(body.access_code ?? '')
        const dal = await getDAL()
        const result = await dal.lineages.setAccessCode(Number(id), code)
        return NextResponse.json({
            success: true,
            data: { message: 'Đã cập nhật mã truy cập', ...result },
        })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message, message }, { status: 422 })
    }
}
