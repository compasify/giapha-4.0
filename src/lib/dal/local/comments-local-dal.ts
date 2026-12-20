// Local DAL implementation cho PersonComment (Bình luận & Góp ý đính chính)
import { prisma } from '@/lib/db'
import type { PersonComment, CommentCategory } from '@/types/portal'
import type { CommentDAL, CommentWritePayload, CommentUpdatePayload } from '../types'

function normalizeCategory(raw: string | undefined): CommentCategory {
    return raw === 'correction' ? 'correction' : 'discussion'
}

function mapComment(record: {
    id: number
    lineageId: number
    personId: number
    parentId: number | null
    category: string
    authorName: string | null
    content: string
    isResolved: boolean
    resolvedAt: Date | null
    createdAt: Date
    updatedAt: Date
}): PersonComment {
    return {
        id: record.id,
        lineage_id: record.lineageId,
        person_id: record.personId,
        parent_id: record.parentId,
        category: record.category as CommentCategory,
        author_name: record.authorName ?? 'Người dùng cục bộ',
        content: record.content,
        body: record.content,
        is_resolved: record.isResolved,
        resolved: record.isResolved,
        resolved_at: record.resolvedAt ? record.resolvedAt.toISOString() : null,
        can_delete: true,
        can_resolve: true,
        created_at: record.createdAt.toISOString(),
        updated_at: record.updatedAt.toISOString(),
    }
}

export const commentsLocalDal: CommentDAL = {
    async listByPerson(personId) {
        const records = await prisma.personComment.findMany({
            where: { personId },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        })
        return records.map(mapComment)
    },

    async get(id) {
        const record = await prisma.personComment.findUniqueOrThrow({ where: { id } })
        return mapComment(record)
    },

    async create(personId, payload: CommentWritePayload) {
        const person = await prisma.person.findUniqueOrThrow({
            where: { id: personId },
            select: { id: true, lineageId: true },
        })

        const content = (payload.content ?? payload.body ?? '').trim()
        if (!content) throw new Error('Nội dung bình luận không được để trống')

        const parentId = payload.parent_id ?? null
        if (parentId !== null) {
            const parent = await prisma.personComment.findFirst({
                where: { id: parentId, personId: person.id },
                select: { id: true },
            })
            if (!parent) {
                throw new Error('Bình luận gốc không hợp lệ')
            }
        }

        const record = await prisma.personComment.create({
            data: {
                lineageId: person.lineageId,
                personId: person.id,
                parentId,
                category: normalizeCategory(payload.category),
                authorName: payload.author_name?.trim() || 'Người dùng cục bộ',
                content,
            },
        })
        return mapComment(record)
    },

    async update(id, payload: CommentUpdatePayload) {
        const content = payload.content !== undefined ? payload.content : payload.body
        const resolvedFlag =
            payload.is_resolved !== undefined ? payload.is_resolved : payload.resolved

        const record = await prisma.personComment.update({
            where: { id },
            data: {
                ...(content !== undefined && { content: content.trim() }),
                ...(payload.category !== undefined && {
                    category: normalizeCategory(payload.category),
                }),
                ...(resolvedFlag !== undefined && {
                    isResolved: Boolean(resolvedFlag),
                    resolvedAt: resolvedFlag ? new Date() : null,
                }),
            },
        })
        return mapComment(record)
    },

    async delete(id) {
        await prisma.$transaction(async (tx) => {
            // Also delete direct child replies so no orphaned thread pointers remain
            await tx.personComment.deleteMany({ where: { parentId: id } })
            await tx.personComment.delete({ where: { id } })
        })
    },
}
