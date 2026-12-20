// PATCH / DELETE /api/local/persons/:id/comments/:commentId (Rails-compatible nested path)
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string; commentId: string }> }

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { commentId } = await params
        const body = await req.json()
        const payload = body.comment ?? body
        const normalizedPayload = { ...payload }
        if (payload.action === 'resolve') normalizedPayload.is_resolved = true
        if (payload.action === 'unresolve') normalizedPayload.is_resolved = false
        const dal = await getDAL()
        const comment = await dal.comments.update(Number(commentId), normalizedPayload)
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
        const { commentId } = await params
        const dal = await getDAL()
        await dal.comments.delete(Number(commentId))
        return NextResponse.json({ success: true, message: 'Đã xóa bình luận' })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
