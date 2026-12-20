// POST /api/local/lineages/:id/clone — deep-clone lineage or subset of persons
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const body = await req.json().catch(() => ({}))
        const dal = await getDAL()
        const result = await dal.lineages.clone(Number(id), {
            name: body.name,
            person_ids: body.person_ids,
            include_relationships: body.include_relationships ?? true,
            remove_from_source: body.remove_from_source === true || body.remove_from_source === 'true',
        })
        return NextResponse.json({ status: 'success', data: result }, { status: 201 })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ status: 'error', error: message, message }, { status: 422 })
    }
}
