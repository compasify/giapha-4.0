// Local DAL implementation cho GenealogyMedia (ảnh & ghi âm ký ức dòng họ)
import { prisma } from '@/lib/db'
import { buildLocalMediaUrl, deleteMediaFile } from '@/lib/storage/local-media'
import type {
    GenealogyMedia,
    MediaPrivacyLevel,
    MediaType,
    MediableType,
} from '@/types/media'
import type { MediaDAL, MediaCreatePayload, MediaUpdatePayload } from '../types'

const VALID_PRIVACY_LEVELS = new Set<MediaPrivacyLevel>([
    'lineage_default',
    'members_only',
    'editors_only',
])

function normalizePrivacy(raw: string | undefined): MediaPrivacyLevel {
    if (raw && VALID_PRIVACY_LEVELS.has(raw as MediaPrivacyLevel)) {
        return raw as MediaPrivacyLevel
    }
    return 'lineage_default'
}

function normalizeMediableType(raw: string): MediableType {
    if (raw === 'GenealogyEvent' || raw === 'Event') return 'Event'
    if (raw === 'Person') return 'Person'
    return 'Lineage'
}

function parseMetadata(raw: string | null | undefined): Record<string, unknown> {
    if (!raw) return {}
    try {
        const parsed = JSON.parse(raw)
        return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
    } catch {
        return {}
    }
}

function mapMedia(record: {
    id: number
    lineageId: number
    mediableType: string
    mediableId: number
    mediaType: string
    title: string | null
    description: string | null
    filePath: string
    originalFilename: string | null
    mimeType: string
    fileSizeBytes: number
    durationSeconds: number | null
    privacyLevel: string
    speakerName: string | null
    recordedAt: string | null
    transcript: string | null
    metadata: string
    createdAt: Date
    updatedAt: Date
}): GenealogyMedia {
    return {
        id: record.id,
        lineage_id: record.lineageId,
        mediable_type: record.mediableType as MediableType,
        mediable_id: record.mediableId,
        media_type: record.mediaType as MediaType,
        title: record.title,
        description: record.description,
        caption: record.description,
        file_path: record.filePath,
        file_url: buildLocalMediaUrl(record.filePath),
        original_filename: record.originalFilename,
        mime_type: record.mimeType,
        file_size_bytes: record.fileSizeBytes,
        duration_seconds: record.durationSeconds,
        privacy_level: normalizePrivacy(record.privacyLevel),
        speaker_name: record.speakerName,
        recorded_at: record.recordedAt,
        transcript: record.transcript,
        metadata: parseMetadata(record.metadata),
        uploaded_by_name: 'Người dùng cục bộ',
        can_manage: true,
        created_at: record.createdAt.toISOString(),
        updated_at: record.updatedAt.toISOString(),
    }
}

export const mediaLocalDal: MediaDAL = {
    async listByLineage(lineageId, params = {}) {
        const records = await prisma.genealogyMedia.findMany({
            where: {
                lineageId,
                ...(params.media_type ? { mediaType: params.media_type } : {}),
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 200,
        })
        return records.map(mapMedia)
    },

    async listByPerson(personId, params = {}) {
        const records = await prisma.genealogyMedia.findMany({
            where: {
                mediableType: 'Person',
                mediableId: personId,
                ...(params.media_type ? { mediaType: params.media_type } : {}),
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 200,
        })
        return records.map(mapMedia)
    },

    async get(id) {
        const record = await prisma.genealogyMedia.findUniqueOrThrow({ where: { id } })
        return mapMedia(record)
    },

    async create(payload: MediaCreatePayload) {
        const description = payload.description ?? payload.caption ?? null
        const record = await prisma.genealogyMedia.create({
            data: {
                lineageId: payload.lineage_id,
                mediableType: normalizeMediableType(payload.mediable_type),
                mediableId: payload.mediable_id,
                mediaType: payload.media_type,
                title: payload.title?.trim() || null,
                description: description?.trim() || null,
                filePath: payload.file_path,
                originalFilename: payload.original_filename ?? null,
                mimeType: payload.mime_type,
                fileSizeBytes: payload.file_size_bytes,
                durationSeconds: payload.duration_seconds ?? null,
                privacyLevel: normalizePrivacy(payload.privacy_level),
                speakerName: payload.speaker_name?.trim() || null,
                recordedAt: payload.recorded_at?.trim() || null,
                transcript: payload.transcript ?? null,
                metadata: payload.metadata ? JSON.stringify(payload.metadata) : '{}',
            },
        })
        return mapMedia(record)
    },

    async update(id, payload: MediaUpdatePayload) {
        const description =
            payload.description !== undefined ? payload.description : payload.caption

        const record = await prisma.genealogyMedia.update({
            where: { id },
            data: {
                ...(payload.title !== undefined && { title: payload.title?.trim() || null }),
                ...(description !== undefined && { description: description?.trim() || null }),
                ...(payload.privacy_level !== undefined && {
                    privacyLevel: normalizePrivacy(payload.privacy_level),
                }),
                ...(payload.speaker_name !== undefined && {
                    speakerName: payload.speaker_name?.trim() || null,
                }),
                ...(payload.recorded_at !== undefined && {
                    recordedAt: payload.recorded_at?.trim() || null,
                }),
                ...(payload.transcript !== undefined && { transcript: payload.transcript }),
                ...(payload.duration_seconds !== undefined && {
                    durationSeconds: payload.duration_seconds,
                }),
                ...(payload.metadata !== undefined && {
                    metadata: JSON.stringify(payload.metadata),
                }),
            },
        })
        return mapMedia(record)
    },

    async delete(id) {
        const existing = await prisma.genealogyMedia.findUniqueOrThrow({ where: { id } })
        await prisma.genealogyMedia.delete({ where: { id } })
        await deleteMediaFile(existing.filePath)
    },
}
