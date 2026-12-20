// GET / POST /api/local/lineages/:id/media — list & upload media (multipart/form-data)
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
        const mediaTypeRaw = req.nextUrl.searchParams.get('media_type')
        const media_type: MediaType | undefined =
            mediaTypeRaw === 'audio' || mediaTypeRaw === 'image' ? mediaTypeRaw : undefined

        const dal = await getDAL()
        const items = await dal.media.listByLineage(Number(id), { media_type })
        return NextResponse.json({
            data: items,
            meta: LOCAL_MEDIA_LIMITS_META,
        })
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
        const formData = await req.formData()

        const createPayload = await parseAndStoreMediaUpload(formData, {
            lineageId,
            mediableType: 'Lineage',
            mediableId: lineageId,
        })

        const dal = await getDAL()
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
