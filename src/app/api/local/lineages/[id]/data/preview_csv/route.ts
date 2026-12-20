// POST /api/local/lineages/:id/data/preview_csv — Rails-compatible CSV preview alias
import { NextRequest } from 'next/server'
import { POST as dataPost } from '../route'

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, context: RouteParams) {
    const body = await req.json().catch(() => ({}))
    const patchedReq = new NextRequest(req.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            format: 'csv',
            content: body.content ?? '',
            preview: true,
        }),
    })
    return dataPost(patchedReq, context)
}
