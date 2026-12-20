// PATCH / DELETE /api/local/comments/:id — supports edit, resolve, unresolve & delete
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string }> }

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const body = await req.json()
        const payload = body.comment ?? body

        // Support action shorthand: { action: 'resolve' | 'unresolve' }
        const normalizedPayload = { ...payload }
        if (payload.action === 'resolve') normalizedPayload.is_resolved = true
        if (payload.action === 'unresolve') normalizedPayload.is_resolved = false

        const dal = await getDAL()
        const comment = await dal.comments.update(Number(id), normalizedPayload)
        return NextResponse.json({ success: true, data: comment })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 422 })
    }
}

export async function DELETE(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const dal = await getDAL()
        await dal.comments.delete(Number(id))
        return NextResponse.json({ success: true, message: 'Đã xóa bình luận' })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
