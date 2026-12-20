// Local DAL implementation cho LineageAnnouncement (Bảng Tin Dòng Họ)
import { prisma } from '@/lib/db'
import type { LineageAnnouncement, AnnouncementCategory } from '@/types/portal'
import type { AnnouncementDAL, AnnouncementWritePayload } from '../types'

const VALID_CATEGORIES = new Set<AnnouncementCategory>([
    'hop_ho',
    'tin_vui',
    'cao_pho',
    'thong_bao',
])

function normalizeCategory(raw: string | undefined): AnnouncementCategory {
    if (raw && VALID_CATEGORIES.has(raw as AnnouncementCategory)) {
        return raw as AnnouncementCategory
    }
    return 'thong_bao'
}

function mapAnnouncement(record: {
    id: number
    lineageId: number
    title: string
    content: string
    category: string
    isPinned: boolean
    authorName: string | null
    publishedAt: Date
    createdAt: Date
    updatedAt: Date
}): LineageAnnouncement {
    return {
        id: record.id,
        lineage_id: record.lineageId,
        title: record.title,
        content: record.content,
        body: record.content,
        category: record.category as AnnouncementCategory,
        is_pinned: record.isPinned,
        pinned: record.isPinned,
        author_name: record.authorName ?? 'Người dùng cục bộ',
        published_at: record.publishedAt.toISOString(),
        created_at: record.createdAt.toISOString(),
        updated_at: record.updatedAt.toISOString(),
    }
}

export const announcementsLocalDal: AnnouncementDAL = {
    async listByLineage(lineageId) {
        const records = await prisma.lineageAnnouncement.findMany({
            where: { lineageId },
            orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }, { id: 'desc' }],
            take: 100,
        })
        return records.map(mapAnnouncement)
    },

    async get(id) {
        const record = await prisma.lineageAnnouncement.findUniqueOrThrow({ where: { id } })
        return mapAnnouncement(record)
    },

    async create(lineageId, payload: AnnouncementWritePayload) {
        const title = payload.title?.trim()
        const content = (payload.content ?? payload.body ?? '').trim()
        if (!title) throw new Error('Tiêu đề thông báo không được để trống')
        if (!content) throw new Error('Nội dung thông báo không được để trống')

        const isPinned = Boolean(payload.is_pinned ?? payload.pinned ?? false)
        const publishedAt = payload.published_at ? new Date(payload.published_at) : new Date()

        const record = await prisma.lineageAnnouncement.create({
            data: {
                lineageId,
                title,
                content,
                category: normalizeCategory(payload.category),
                isPinned,
                authorName: payload.author_name?.trim() || 'Người dùng cục bộ',
                publishedAt: Number.isNaN(publishedAt.getTime()) ? new Date() : publishedAt,
            },
        })
        return mapAnnouncement(record)
    },

    async update(id, payload: Partial<AnnouncementWritePayload>) {
        const content = payload.content !== undefined ? payload.content : payload.body
        const isPinned = payload.is_pinned !== undefined ? payload.is_pinned : payload.pinned

        const record = await prisma.lineageAnnouncement.update({
            where: { id },
            data: {
                ...(payload.title !== undefined && { title: payload.title.trim() }),
                ...(content !== undefined && { content: content.trim() }),
                ...(payload.category !== undefined && {
                    category: normalizeCategory(payload.category),
                }),
                ...(isPinned !== undefined && { isPinned: Boolean(isPinned) }),
                ...(payload.author_name !== undefined && {
                    authorName: payload.author_name?.trim() || null,
                }),
            },
        })
        return mapAnnouncement(record)
    },

    async delete(id) {
        await prisma.lineageAnnouncement.delete({ where: { id } })
    },
}
