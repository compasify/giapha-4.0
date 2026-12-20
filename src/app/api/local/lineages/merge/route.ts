// POST /api/local/lineages/merge — merge N source lineages into a target lineage
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

export async function POST(req: NextRequest) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const body = await req.json()
        const dal = await getDAL()
        const result = await dal.lineages.merge({
            source_ids: body.source_ids ?? [],
            target_id: body.target_id !== undefined ? Number(body.target_id) : undefined,
            target_name: body.target_name,
            person_mappings: body.person_mappings ?? {},
            field_resolutions: body.field_resolutions ?? {},
            delete_sources: Boolean(body.delete_sources),
        })
        return NextResponse.json({ status: 'success', data: result }, { status: 201 })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ status: 'error', error: message, message }, { status: 422 })
    }
}
