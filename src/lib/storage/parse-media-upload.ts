// Helper to parse multipart/form-data uploads for GenealogyMedia (flat & Rails medium[...] keys)
import {
    MAX_AUDIO_BYTES,
    MAX_IMAGE_BYTES,
    MediaStorageError,
    saveMediaFile,
} from './local-media'
import type { MediaPrivacyLevel, MediaType, MediableType, MediaLimitsMeta } from '@/types/media'
import type { MediaCreatePayload } from '@/lib/dal/types'

export const LOCAL_MEDIA_LIMITS_META: MediaLimitsMeta = {
    can_upload: true,
    hidden_count: 0,
    max_audio_mb: Math.round(MAX_AUDIO_BYTES / (1024 * 1024)),
    max_image_mb: Math.round(MAX_IMAGE_BYTES / (1024 * 1024)),
    max_record_seconds: 300,
}

function getFormField(formData: FormData, key: string): string | null {
    const direct = formData.get(key)
    if (typeof direct === 'string') return direct
    const bracketed = formData.get(`medium[${key}]`)
    if (typeof bracketed === 'string') return bracketed
    return null
}

function getFormFile(formData: FormData): File | null {
    const candidates = [formData.get('file'), formData.get('medium[file]')]
    for (const c of candidates) {
        if (c && typeof c === 'object' && 'arrayBuffer' in c) {
            return c as File
        }
    }
    return null
}

export async function parseAndStoreMediaUpload(
    formData: FormData,
    defaults: {
        lineageId: number
        mediableType: MediableType
        mediableId: number
    },
): Promise<MediaCreatePayload> {
    const file = getFormFile(formData)
    if (!file) {
        throw new MediaStorageError('Thiếu tệp tải lên (file)', 400)
    }

    const expectedMediaTypeRaw = getFormField(formData, 'media_type')?.trim()
    const expectedMediaType: MediaType | undefined =
        expectedMediaTypeRaw === 'audio' || expectedMediaTypeRaw === 'image'
            ? expectedMediaTypeRaw
            : undefined

    const buffer = Buffer.from(await file.arrayBuffer())
    const saved = await saveMediaFile({
        lineageId: defaults.lineageId,
        buffer,
        mimeType: file.type || '',
        originalFilename: file.name || null,
        expectedMediaType,
    })

    const durationRaw = getFormField(formData, 'duration_seconds')
    const durationNum = durationRaw !== null && durationRaw !== '' ? Number(durationRaw) : null

    const privacyRaw = getFormField(formData, 'privacy_level')?.trim() as
        | MediaPrivacyLevel
        | undefined

    return {
        lineage_id: defaults.lineageId,
        mediable_type: defaults.mediableType,
        mediable_id: defaults.mediableId,
        media_type: saved.mediaType,
        title: getFormField(formData, 'title'),
        description: getFormField(formData, 'description') ?? getFormField(formData, 'caption'),
        file_path: saved.relativePath,
        original_filename: saved.originalFilename,
        mime_type: saved.mimeType,
        file_size_bytes: saved.fileSizeBytes,
        duration_seconds:
            durationNum !== null && Number.isFinite(durationNum) ? durationNum : null,
        privacy_level: privacyRaw || 'lineage_default',
        speaker_name: getFormField(formData, 'speaker_name'),
        recorded_at: getFormField(formData, 'recorded_at'),
        transcript: getFormField(formData, 'transcript'),
    }
}

export function extractMediableFromFormData(formData: FormData): {
    mediableType: MediableType | null
    mediableId: number | null
} {
    const rawType = getFormField(formData, 'mediable_type')?.trim()
    const rawId = getFormField(formData, 'mediable_id')?.trim()
    const id = rawId ? Number(rawId) : null

    let mediableType: MediableType | null = null
    if (rawType === 'Lineage' || rawType === 'Person' || rawType === 'Event') {
        mediableType = rawType
    } else if (rawType === 'GenealogyEvent') {
        mediableType = 'Event'
    }

    return {
        mediableType,
        mediableId: id && Number.isInteger(id) && id > 0 ? id : null,
    }
}
