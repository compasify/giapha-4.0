// PATCH / DELETE /api/local/lineages/:id/announcements/:announcementId
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string; announcementId: string }> }

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { announcementId } = await params
        const body = await req.json()
        const payload = body.announcement ?? body
        const dal = await getDAL()
        const announcement = await dal.announcements.update(Number(announcementId), payload)
        return NextResponse.json({ success: true, data: announcement })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 422 })
    }
}

export async function DELETE(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { announcementId } = await params
        const dal = await getDAL()
        await dal.announcements.delete(Number(announcementId))
        return NextResponse.json({ success: true, message: 'Đã xóa thông báo' })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
