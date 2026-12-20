// Local DAL implementation cho Person — FlexibleDate lưu dạng JSON string trong SQLite
import { prisma } from '@/lib/db'
import type { FlexibleDateInput } from '@/types/person'
import type { PersonDAL, PersonWritePayload } from '../types'
import {
    buildPersonSnapshot,
    formatPersonFullName,
    mapPersonRecord,
    normalizeFlexibleDateInput,
    type PersonRelationCounts,
} from './person-mapper'

const DEFAULT_PER_PAGE = 20

const PARENT_REL_TYPES = new Set([
    'biological_parent',
    'adoptive_parent',
    'informal_adoptive',
    'step_parent',
    'foster_parent',
    'surrogate_parent',
    'godparent',
    'parent_child',
])

const SPOUSE_REL_TYPES = new Set([
    'spouse_married',
    'spouse_divorced',
    'partner',
    'concubine',
    'spouse',
])

function buildPaginationMeta(total: number, page: number, perPage: number) {
    return {
        total_entries: total,
        current_page: page,
        per_page: perPage,
        total_pages: Math.ceil(total / perPage),
    }
}

/**
 * Extract birth & death FlexibleDate JSON from either:
 * - `birth_date_attributes` / `death_date_attributes`, OR
 * - `flexible_dates_attributes` (array sent by tree-view-helpers / Rails forms).
 */
function resolveFlexibleDatePayloads(payload: PersonWritePayload): {
    hasBirth: boolean
    birthJson: string | null
    hasDeath: boolean
    deathJson: string | null
} {
    let hasBirth = false
    let birthInput: FlexibleDateInput | null = null
    let hasDeath = false
    let deathInput: FlexibleDateInput | null = null

    if (payload.birth_date_attributes !== undefined) {
        hasBirth = true
        birthInput = payload.birth_date_attributes
    }
    if (payload.death_date_attributes !== undefined) {
        hasDeath = true
        deathInput = payload.death_date_attributes
    }

    if (Array.isArray(payload.flexible_dates_attributes)) {
        for (const item of payload.flexible_dates_attributes) {
            if (!item || typeof item !== 'object') continue
            const dt = String(item.date_type ?? '').toLowerCase()
            if (dt === 'birth') {
                hasBirth = true
                birthInput = item
            } else if (dt === 'death') {
                hasDeath = true
                deathInput = item
            }
        }
    }

    const normalizedBirth = hasBirth ? normalizeFlexibleDateInput(birthInput, 'birth') : null
    const normalizedDeath = hasDeath ? normalizeFlexibleDateInput(deathInput, 'death') : null

    return {
        hasBirth,
        birthJson: normalizedBirth ? JSON.stringify(normalizedBirth) : null,
        hasDeath,
        deathJson: normalizedDeath ? JSON.stringify(normalizedDeath) : null,
    }
}

async function computeRelationCounts(personIds: number[]): Promise<Map<number, PersonRelationCounts>> {
    const counts = new Map<number, PersonRelationCounts>()
    if (personIds.length === 0) return counts

    for (const id of personIds) {
        counts.set(id, { parents_count: 0, children_count: 0, spouses_count: 0 })
    }

    const rels = await prisma.relationship.findMany({
        where: {
            OR: [{ fromId: { in: personIds } }, { toId: { in: personIds } }],
        },
        select: { fromId: true, toId: true, relType: true },
    })

    for (const rel of rels) {
        if (PARENT_REL_TYPES.has(rel.relType)) {
            const fromEntry = counts.get(rel.fromId)
            if (fromEntry) fromEntry.children_count += 1
            const toEntry = counts.get(rel.toId)
            if (toEntry) toEntry.parents_count += 1
        } else if (SPOUSE_REL_TYPES.has(rel.relType)) {
            const fromEntry = counts.get(rel.fromId)
            if (fromEntry) fromEntry.spouses_count += 1
            const toEntry = counts.get(rel.toId)
            if (toEntry) toEntry.spouses_count += 1
        }
    }

    return counts
}

export const personsLocalDal: PersonDAL = {
    async list(params) {
        return personsLocalDal.listByLineage(params.lineageId, params)
    },

    async get(id) {
        const record = await prisma.person.findUniqueOrThrow({ where: { id } })
        const counts = await computeRelationCounts([record.id])
        return mapPersonRecord(record, counts.get(record.id))
    },

    async listByLineage(lineageId, params = {}) {
        const page = params.page ?? 1
        const perPage = params.per_page ?? DEFAULT_PER_PAGE
        const skip = (page - 1) * perPage

        const where = {
            lineageId,
            ...(params.gender ? { gender: params.gender } : {}),
            ...(params.branch_id !== undefined ? { branchId: params.branch_id } : {}),
            ...(params.name
                ? {
                    OR: [
                        { ho: { contains: params.name } },
                        { tenDem: { contains: params.name } },
                        { ten: { contains: params.name } },
                    ],
                }
                : {}),
        }

        const [records, total] = await Promise.all([
            prisma.person.findMany({
                where,
                skip,
                take: perPage,
                orderBy: [{ birthOrder: 'asc' }, { id: 'asc' }],
            }),
            prisma.person.count({ where }),
        ])

        const counts = await computeRelationCounts(records.map((r) => r.id))

        return {
            data: records.map((r) => mapPersonRecord(r, counts.get(r.id))),
            meta: buildPaginationMeta(total, page, perPage),
        }
    },

    async create(lineageId, payload) {
        const dates = resolveFlexibleDatePayloads(payload)

        const record = await prisma.$transaction(async (tx) => {
            const created = await tx.person.create({
                data: {
                    lineageId,
                    ho: payload.ho ?? null,
                    tenDem: payload.ten_dem ?? null,
                    ten: payload.ten,
                    gender: payload.gender ?? 'unknown',
                    isAlive: payload.is_alive ?? true,
                    generationNumber: payload.generation_number ?? null,
                    branchId: payload.branch_id ?? null,
                    tenThuongGoi: payload.ten_thuong_goi ?? null,
                    tenHuy: payload.ten_huy ?? null,
                    tenThuy: payload.ten_thuy ?? null,
                    tenHieu: payload.ten_hieu ?? null,
                    hanNomName: payload.han_nom_name ?? null,
                    biography: payload.biography ?? null,
                    avatar: payload.avatar ?? null,
                    coverPhoto: payload.cover_photo ?? null,
                    birthOrder: payload.birth_order ?? 0,
                    privacyLevel: payload.privacy_level ?? 1,
                    notes: payload.notes ?? null,
                    address: payload.address ?? null,
                    phone: payload.phone ?? null,
                    email: payload.email ?? null,
                    birthPlace: payload.birth_place ?? null,
                    deathPlace: payload.death_place ?? null,
                    burialPlace: payload.burial_place ?? null,
                    burialLatitude: payload.burial_latitude ?? null,
                    burialLongitude: payload.burial_longitude ?? null,
                    birthDateJson: dates.hasBirth ? dates.birthJson : null,
                    deathDateJson: dates.hasDeath ? dates.deathJson : null,
                },
            })

            await tx.lineageAuditLog.create({
                data: {
                    lineageId,
                    entityType: 'Person',
                    entityId: created.id,
                    action: 'create',
                    actorName: 'Người dùng cục bộ',
                    beforeSnapshot: JSON.stringify({}),
                    afterSnapshot: JSON.stringify(buildPersonSnapshot(created)),
                    summary: `Thêm thành viên ${formatPersonFullName(created)}`,
                },
            })

            return created
        })

        return mapPersonRecord(record)
    },

    async update(id, payload) {
        const dates = resolveFlexibleDatePayloads(payload)

        const record = await prisma.$transaction(async (tx) => {
            const existing = await tx.person.findUniqueOrThrow({ where: { id } })
            const before = buildPersonSnapshot(existing)

            const updated = await tx.person.update({
                where: { id },
                data: {
                    ...(payload.ho !== undefined && { ho: payload.ho }),
                    ...(payload.ten_dem !== undefined && { tenDem: payload.ten_dem }),
                    ...(payload.ten !== undefined && { ten: payload.ten }),
                    ...(payload.gender !== undefined && { gender: payload.gender }),
                    ...(payload.is_alive !== undefined && { isAlive: payload.is_alive }),
                    ...(payload.generation_number !== undefined && {
                        generationNumber: payload.generation_number,
                    }),
                    ...(payload.branch_id !== undefined && { branchId: payload.branch_id }),
                    ...(payload.ten_thuong_goi !== undefined && {
                        tenThuongGoi: payload.ten_thuong_goi,
                    }),
                    ...(payload.ten_huy !== undefined && { tenHuy: payload.ten_huy }),
                    ...(payload.ten_thuy !== undefined && { tenThuy: payload.ten_thuy }),
                    ...(payload.ten_hieu !== undefined && { tenHieu: payload.ten_hieu }),
                    ...(payload.han_nom_name !== undefined && { hanNomName: payload.han_nom_name }),
                    ...(payload.biography !== undefined && { biography: payload.biography }),
                    ...(payload.avatar !== undefined && { avatar: payload.avatar }),
                    ...(payload.cover_photo !== undefined && { coverPhoto: payload.cover_photo }),
                    ...(payload.birth_order !== undefined && {
                        birthOrder: payload.birth_order ?? 0,
                    }),
                    ...(payload.privacy_level !== undefined && {
                        privacyLevel: payload.privacy_level,
                    }),
                    ...(payload.notes !== undefined && { notes: payload.notes }),
                    ...(payload.address !== undefined && { address: payload.address }),
                    ...(payload.phone !== undefined && { phone: payload.phone }),
                    ...(payload.email !== undefined && { email: payload.email }),
                    ...(payload.birth_place !== undefined && { birthPlace: payload.birth_place }),
                    ...(payload.death_place !== undefined && { deathPlace: payload.death_place }),
                    ...(payload.burial_place !== undefined && {
                        burialPlace: payload.burial_place,
                    }),
                    ...(payload.burial_latitude !== undefined && {
                        burialLatitude: payload.burial_latitude,
                    }),
                    ...(payload.burial_longitude !== undefined && {
                        burialLongitude: payload.burial_longitude,
                    }),
                    ...(dates.hasBirth && { birthDateJson: dates.birthJson }),
                    ...(dates.hasDeath && { deathDateJson: dates.deathJson }),
                },
            })

            await tx.lineageAuditLog.create({
                data: {
                    lineageId: updated.lineageId,
                    entityType: 'Person',
                    entityId: updated.id,
                    action: 'update',
                    actorName: 'Người dùng cục bộ',
                    beforeSnapshot: JSON.stringify(before),
                    afterSnapshot: JSON.stringify(buildPersonSnapshot(updated)),
                    summary: `Cập nhật hồ sơ ${formatPersonFullName(updated)}`,
                },
            })

            return updated
        })

        const counts = await computeRelationCounts([record.id])
        return mapPersonRecord(record, counts.get(record.id))
    },

    async delete(id) {
        await prisma.$transaction(async (tx) => {
            const existing = await tx.person.findUniqueOrThrow({ where: { id } })
            const before = buildPersonSnapshot(existing)

            await tx.person.delete({ where: { id } })

            await tx.lineageAuditLog.create({
                data: {
                    lineageId: existing.lineageId,
                    entityType: 'Person',
                    entityId: existing.id,
                    action: 'delete',
                    actorName: 'Người dùng cục bộ',
                    beforeSnapshot: JSON.stringify(before),
                    afterSnapshot: JSON.stringify({}),
                    summary: `Xóa thành viên ${formatPersonFullName(existing)}`,
                },
            })
        })
    },
}
