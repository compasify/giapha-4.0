// GET / POST /api/local/persons/:id/comments
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const personId = Number(id)
        const dal = await getDAL()
        const person = await dal.persons.get(personId)
        const comments = await dal.comments.listByPerson(personId)
        return NextResponse.json({
            data: {
                person_id: person.id,
                lineage_id: person.lineage_id,
                can_comment: true,
                can_moderate: true,
                comments,
            },
        })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 404 })
    }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const body = await req.json()
        const payload = body.comment ?? body
        const dal = await getDAL()
        const comment = await dal.comments.create(Number(id), payload)
        return NextResponse.json({ success: true, data: comment }, { status: 201 })
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 422 })
    }
}
