// GET / POST /api/local/lineages/:id/health — consistency audit & 1-click BFS generation recalculation
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'
import {
    checkLineageConsistency,
    computeBfsGenerations,
} from '@/lib/genealogy/consistency-checker'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const lineageId = Number(id)
        const dal = await getDAL()
        await dal.lineages.get(lineageId)

        const [personsRes, relsRes] = await Promise.all([
            dal.persons.listByLineage(lineageId, { page: 1, per_page: 10000 }),
            dal.relationships.listByLineage(lineageId, { per_page: 10000 }),
        ])

        const report = checkLineageConsistency(personsRes.data, relsRes.data)
        return NextResponse.json({ data: report })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const lineageId = Number(id)
        const body = await req.json().catch(() => ({}))
        const onlyMissing = body.only_missing === true || body.only_missing === 'true'

        const dal = await getDAL()
        await dal.lineages.get(lineageId)

        const [personsRes, relsRes] = await Promise.all([
            dal.persons.listByLineage(lineageId, { page: 1, per_page: 10000 }),
            dal.relationships.listByLineage(lineageId, { per_page: 10000 }),
        ])

        const bfs = computeBfsGenerations(personsRes.data, relsRes.data, { onlyMissing })

        let updatedCount = 0
        if (bfs.updates.length > 0) {
            const recalc = await dal.lineages.recalculateGenerations(lineageId, {
                updates: bfs.updates.map((u) => ({
                    id: u.personId,
                    generation_number: u.newGeneration,
                })),
            })
            updatedCount = recalc.updated_count
        }

        const refreshedPersons = await dal.persons.listByLineage(lineageId, {
            page: 1,
            per_page: 10000,
        })
        const health = checkLineageConsistency(refreshedPersons.data, relsRes.data)

        return NextResponse.json({
            success: true,
            data: {
                updated_count: updatedCount,
                total_persons: refreshedPersons.data.length,
                inferred_generations: bfs.inferred,
                health,
            },
        })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
