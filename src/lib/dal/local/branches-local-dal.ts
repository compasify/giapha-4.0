// Local DAL implementation cho Branch (Chi / Phái trong dòng họ)
import { prisma } from '@/lib/db'
import type { Branch } from '@/types/lineage'
import type { BranchDAL } from '../types'

function mapBranch(
    record: {
        id: number
        lineageId: number
        name: string
        code: string | null
        description: string | null
        founderPersonId: number | null
        createdAt: Date
        updatedAt: Date
    },
    personsCount = 0,
): Branch {
    return {
        id: record.id,
        lineage_id: record.lineageId,
        name: record.name,
        code: record.code,
        description: record.description,
        founder_person_id: record.founderPersonId,
        parent_id: null,
        persons_count: personsCount,
        created_at: record.createdAt.toISOString(),
        updated_at: record.updatedAt.toISOString(),
    }
}

export const branchesLocalDal: BranchDAL = {
    async listByLineage(lineageId) {
        const [branches, counts] = await Promise.all([
            prisma.branch.findMany({
                where: { lineageId },
                orderBy: [{ id: 'asc' }],
            }),
            prisma.person.groupBy({
                by: ['branchId'],
                where: { lineageId, branchId: { not: null } },
                _count: { _all: true },
            }),
        ])

        const countMap = new Map<number, number>()
        for (const c of counts) {
            if (c.branchId !== null) countMap.set(c.branchId, c._count._all)
        }

        return branches.map((b) => mapBranch(b, countMap.get(b.id) ?? 0))
    },

    async get(id) {
        const record = await prisma.branch.findUniqueOrThrow({ where: { id } })
        const count = await prisma.person.count({ where: { branchId: record.id } })
        return mapBranch(record, count)
    },

    async create(lineageId, payload) {
        const name = payload.name.trim()
        if (!name) throw new Error('Tên chi/nhánh không được để trống')

        const record = await prisma.branch.create({
            data: {
                lineageId,
                name,
                code: payload.code?.trim() || null,
                description: payload.description?.trim() || null,
                founderPersonId: payload.founder_person_id ?? null,
            },
        })
        return mapBranch(record, 0)
    },

    async update(id, payload) {
        const record = await prisma.branch.update({
            where: { id },
            data: {
                ...(payload.name !== undefined && { name: payload.name.trim() }),
                ...(payload.code !== undefined && { code: payload.code?.trim() || null }),
                ...(payload.description !== undefined && {
                    description: payload.description?.trim() || null,
                }),
                ...(payload.founder_person_id !== undefined && {
                    founderPersonId: payload.founder_person_id,
                }),
            },
        })
        const count = await prisma.person.count({ where: { branchId: record.id } })
        return mapBranch(record, count)
    },

    async delete(id) {
        await prisma.$transaction(async (tx) => {
            // Unlink persons referencing this branch rather than leaving stale branchId
            await tx.person.updateMany({
                where: { branchId: id },
                data: { branchId: null },
            })
            await tx.branch.delete({ where: { id } })
        })
    },
}
