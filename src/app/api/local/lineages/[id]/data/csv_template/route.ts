// GET /api/local/lineages/:id/data/csv_template — Rails-compatible CSV template download alias
import { NextRequest } from 'next/server'
import { GET as dataGet } from '../route'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, context: RouteParams) {
    const url = new URL(req.url)
    url.searchParams.set('format', 'csv_template')
    const patchedReq = new NextRequest(url.toString(), { method: 'GET' })
    return dataGet(patchedReq, context)
}
