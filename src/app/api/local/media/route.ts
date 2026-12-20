// POST /api/local/media — Rails-compatible polymorphic media upload (medium[mediable_type], medium[mediable_id], medium[file])
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'
import { MediaStorageError } from '@/lib/storage/local-media'
import {
    extractMediableFromFormData,
    parseAndStoreMediaUpload,
} from '@/lib/storage/parse-media-upload'

export async function POST(req: NextRequest) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const formData = await req.formData()
        const { mediableType, mediableId } = extractMediableFromFormData(formData)
        if (!mediableType || !mediableId) {
            return NextResponse.json(
                { error: 'Thiếu mediable_type hoặc mediable_id hợp lệ' },
                { status: 400 },
            )
        }

        const dal = await getDAL()
        let lineageId: number
        if (mediableType === 'Lineage') {
            const lineage = await dal.lineages.get(mediableId)
            lineageId = lineage.id
        } else if (mediableType === 'Person') {
            const person = await dal.persons.get(mediableId)
            lineageId = person.lineage_id
        } else {
            const event = await dal.events.get(mediableId)
            lineageId = event.lineage_id
        }

        const createPayload = await parseAndStoreMediaUpload(formData, {
            lineageId,
            mediableType,
            mediableId,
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
