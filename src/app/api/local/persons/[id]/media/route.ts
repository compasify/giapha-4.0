// GET / POST /api/local/persons/:id/media — list & upload person media (multipart/form-data)
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'
import { MediaStorageError } from '@/lib/storage/local-media'
import {
    LOCAL_MEDIA_LIMITS_META,
    parseAndStoreMediaUpload,
} from '@/lib/storage/parse-media-upload'
import type { MediaType } from '@/types/media'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const personId = Number(id)
        const mediaTypeRaw = req.nextUrl.searchParams.get('media_type')
        const media_type: MediaType | undefined =
            mediaTypeRaw === 'audio' || mediaTypeRaw === 'image' ? mediaTypeRaw : undefined

        const dal = await getDAL()
        const person = await dal.persons.get(personId)
        const items = await dal.media.listByPerson(personId, { media_type })

        return NextResponse.json({
            data: {
                person_id: person.id,
                lineage_id: person.lineage_id,
                ...LOCAL_MEDIA_LIMITS_META,
                items,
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
        const personId = Number(id)
        const dal = await getDAL()
        const person = await dal.persons.get(personId)
        const formData = await req.formData()

        const createPayload = await parseAndStoreMediaUpload(formData, {
            lineageId: person.lineage_id,
            mediableType: 'Person',
            mediableId: person.id,
        })

        const media = await dal.media.create(createPayload)
        return NextResponse.json({ success: true, data: media }, { status: 201 })
    } catch (err) {
        if (err instanceof MediaStorageError) {
            return NextResponse.json({ error: err.message }, { status: err.status })
        }
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
