// Local DAL implementation cho Lineage — đọc/ghi SQLite qua Prisma
import crypto from 'crypto'
import { prisma } from '@/lib/db'
import type {
    Lineage,
    LineageSettings,
    CloneLineagePayload,
    CloneLineageResult,
    MergeLineagesPayload,
    MergeLineagesResult,
} from '@/types/lineage'
import type {
    LineageDAL,
    RecalculateGenerationsPayload,
    RecalculateGenerationsResult,
} from '../types'
import { formatPersonFullName } from './person-mapper'

const ACCESS_CODE_LENGTH = 6

const PARENT_TYPES = new Set([
    'biological_parent',
    'adoptive_parent',
    'informal_adoptive',
    'step_parent',
    'foster_parent',
    'surrogate_parent',
    'parent_child',
])

const SPOUSE_TYPES = new Set([
    'spouse_married',
    'spouse_divorced',
    'partner',
    'concubine',
    'spouse',
])

function parseSettings(raw: string | null | undefined): LineageSettings {
    if (!raw) return {}
    try {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            const copy = { ...(parsed as Record<string, unknown>) }
            // Never leak digest into public settings payload
            delete copy.access_code_digest
            return copy as LineageSettings
        }
        return {}
    } catch {
        return {}
    }
}

function hashAccessCode(code: string): string {
    const salt = crypto.randomBytes(16).toString('hex')
    const derived = crypto.scryptSync(code, salt, 32).toString('hex')
    return `scrypt:${salt}:${derived}`
}

function verifyAccessCodeHash(code: string, digest: string): boolean {
    const parts = digest.split(':')
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false
    const [, salt, expectedHex] = parts
    const actual = crypto.scryptSync(code, salt, 32)
    const expected = Buffer.from(expectedHex, 'hex')
    if (actual.length !== expected.length) return false
    return crypto.timingSafeEqual(actual, expected)
}

function mapLineage(record: {
    id: number
    name: string
    description: string | null
    originStory: string | null
    originLocation: string | null
    privacyLevel: number
    settings: string
    accessCodeDigest: string | null
    createdAt: Date
    updatedAt: Date
    _count?: { persons: number }
    branches?: Array<{
        id: number
        name: string
        code: string | null
        founderPersonId: number | null
    }>
    persons?: Array<{ ho: string | null; tenDem: string | null; ten: string }>
}): Lineage {
    const founder = record.persons?.[0]
    return {
        id: record.id,
        name: record.name,
        description: record.description,
        origin_story: record.originStory,
        origin_location: record.originLocation,
        slug: String(record.id),
        privacy_level: record.privacyLevel,
        requires_access_code: Boolean(record.accessCodeDigest),
        avatar: null,
        cover: null,
        members_count: 1,
        persons_count: record._count?.persons ?? 0,
        current_user_role: 'toc_truong',
        branches: record.branches?.map((b) => ({
            id: b.id,
            name: b.name,
            code: b.code,
            parent_id: null,
            founder_person_id: b.founderPersonId,
        })),
        founder_name: founder ? formatPersonFullName(founder) : null,
        settings: parseSettings(record.settings),
        created_at: record.createdAt.toISOString(),
        updated_at: record.updatedAt.toISOString(),
    }
}

const LINEAGE_INCLUDE = {
    _count: { select: { persons: true } },
    branches: {
        select: { id: true, name: true, code: true, founderPersonId: true },
        orderBy: { id: 'asc' as const },
    },
    persons: {
        where: { generationNumber: 1 },
        select: { ho: true, tenDem: true, ten: true },
        orderBy: [{ birthOrder: 'asc' as const }, { id: 'asc' as const }],
        take: 1,
    },
}

// Resolvable conflict fields from merge wizard
const MERGE_FIELD_MAP: Record<string, string> = {
    ho: 'ho',
    ten_dem: 'tenDem',
    ten: 'ten',
    gender: 'gender',
    is_alive: 'isAlive',
    generation_number: 'generationNumber',
    biography: 'biography',
    avatar: 'avatar',
    birth_date_json: 'birthDateJson',
    death_date_json: 'deathDateJson',
    birth_place: 'birthPlace',
    death_place: 'deathPlace',
    burial_place: 'burialPlace',
    burial_latitude: 'burialLatitude',
    burial_longitude: 'burialLongitude',
    notes: 'notes',
    phone: 'phone',
    email: 'email',
    address: 'address',
    birth_order: 'birthOrder',
}

export const lineagesLocalDal: LineageDAL = {
    async list() {
        const records = await prisma.lineage.findMany({
            include: LINEAGE_INCLUDE,
            orderBy: { createdAt: 'desc' },
        })
        return records.map(mapLineage)
    },

    async get(id) {
        const record = await prisma.lineage.findUniqueOrThrow({
            where: { id },
            include: LINEAGE_INCLUDE,
        })
        return mapLineage(record)
    },

    async create(payload) {
        const settingsJson = payload.settings ? JSON.stringify(payload.settings) : '{}'
        const record = await prisma.lineage.create({
            data: {
                name: payload.name,
                description: payload.description ?? null,
                originStory: payload.origin_story ?? null,
                originLocation: payload.origin_location ?? null,
                privacyLevel: payload.privacy_level ?? 1,
                settings: settingsJson,
            },
            include: LINEAGE_INCLUDE,
        })
        return mapLineage(record)
    },

    async update(id, payload) {
        const existing = await prisma.lineage.findUniqueOrThrow({ where: { id } })

        let mergedSettingsJson: string | undefined
        if (payload.settings !== undefined) {
            const currentSettings = parseSettings(existing.settings)
            const merged = { ...currentSettings, ...payload.settings }
            mergedSettingsJson = JSON.stringify(merged)
        }

        const record = await prisma.lineage.update({
            where: { id },
            data: {
                ...(payload.name !== undefined && { name: payload.name }),
                ...(payload.description !== undefined && {
                    description: payload.description ?? null,
                }),
                ...(payload.origin_story !== undefined && {
                    originStory: payload.origin_story ?? null,
                }),
                ...(payload.origin_location !== undefined && {
                    originLocation: payload.origin_location ?? null,
                }),
                ...(payload.privacy_level !== undefined && {
                    privacyLevel: payload.privacy_level,
                }),
                ...(mergedSettingsJson !== undefined && { settings: mergedSettingsJson }),
            },
            include: LINEAGE_INCLUDE,
        })
        return mapLineage(record)
    },

    async delete(id) {
        await prisma.lineage.delete({ where: { id } })
    },

    async setAccessCode(id, accessCode) {
        const code = accessCode.trim()
        if (code.length !== ACCESS_CODE_LENGTH) {
            throw new Error(`Mã bảo mật phải có đúng ${ACCESS_CODE_LENGTH} ký tự`)
        }
        const digest = hashAccessCode(code)
        await prisma.lineage.update({
            where: { id },
            data: { accessCodeDigest: digest },
        })
        return { requires_access_code: true }
    },

    async clearAccessCode(id) {
        const existing = await prisma.lineage.findUniqueOrThrow({ where: { id } })
        await prisma.lineage.update({
            where: { id },
            data: {
                accessCodeDigest: null,
                ...(existing.privacyLevel === 2 ? { privacyLevel: 1 } : {}),
            },
        })
        return { requires_access_code: false }
    },

    async verifyAccessCode(id, accessCode) {
        const lineage = await prisma.lineage.findUniqueOrThrow({ where: { id } })
        if (!lineage.accessCodeDigest) {
            throw new Error('Gia phả không yêu cầu mã bảo mật')
        }
        const verified = verifyAccessCodeHash(accessCode.trim(), lineage.accessCodeDigest)
        return { verified }
    },

    async clone(id, payload: CloneLineagePayload = {}): Promise<CloneLineageResult> {
        const source = await prisma.lineage.findUniqueOrThrow({
            where: { id },
            include: { persons: true, branches: true },
        })

        const includeRelationships = payload.include_relationships ?? true
        const removeFromSource = Boolean(payload.remove_from_source)
        const requestedIds = payload.person_ids?.map(Number)

        if (requestedIds) {
            const sourcePersonIdSet = new Set(source.persons.map((p) => p.id))
            const invalid = requestedIds.filter((pid) => !sourcePersonIdSet.has(pid))
            if (invalid.length > 0) {
                throw new Error(`Person IDs not in source lineage: ${invalid.join(', ')}`)
            }
        }

        const personsToClone = requestedIds
            ? source.persons.filter((p) => requestedIds.includes(p.id))
            : source.persons

        const newName = payload.name?.trim() || `${source.name} (bản sao)`

        const result = await prisma.$transaction(async (tx) => {
            const createdLineage = await tx.lineage.create({
                data: {
                    name: newName,
                    description: source.description,
                    originStory: source.originStory,
                    originLocation: source.originLocation,
                    privacyLevel: source.privacyLevel,
                    settings: '{}',
                },
            })

            const branchIdMap = new Map<number, number>()
            for (const b of source.branches) {
                const clonedBranch = await tx.branch.create({
                    data: {
                        lineageId: createdLineage.id,
                        name: b.name,
                        code: b.code,
                        description: b.description,
                    },
                })
                branchIdMap.set(b.id, clonedBranch.id)
            }

            const personIdMap: Record<number, number> = {}
            for (const p of personsToClone) {
                const clonedPerson = await tx.person.create({
                    data: {
                        lineageId: createdLineage.id,
                        ho: p.ho,
                        tenDem: p.tenDem,
                        ten: p.ten,
                        tenThuongGoi: p.tenThuongGoi,
                        tenHuy: p.tenHuy,
                        tenThuy: p.tenThuy,
                        tenHieu: p.tenHieu,
                        hanNomName: p.hanNomName,
                        gender: p.gender,
                        isAlive: p.isAlive,
                        generationNumber: p.generationNumber,
                        branchId: p.branchId ? (branchIdMap.get(p.branchId) ?? null) : null,
                        biography: p.biography,
                        avatar: p.avatar,
                        birthDateJson: p.birthDateJson,
                        deathDateJson: p.deathDateJson,
                        birthPlace: p.birthPlace,
                        deathPlace: p.deathPlace,
                        burialPlace: p.burialPlace,
                        burialLatitude: p.burialLatitude,
                        burialLongitude: p.burialLongitude,
                        coverPhoto: p.coverPhoto,
                        privacyLevel: p.privacyLevel,
                        birthOrder: p.birthOrder,
                        notes: p.notes,
                        phone: p.phone,
                        email: p.email,
                        address: p.address,
                    },
                })
                personIdMap[p.id] = clonedPerson.id
            }

            // Remap branch founderPersonId when founder was cloned
            for (const b of source.branches) {
                if (b.founderPersonId && personIdMap[b.founderPersonId]) {
                    const newBranchId = branchIdMap.get(b.id)
                    if (newBranchId) {
                        await tx.branch.update({
                            where: { id: newBranchId },
                            data: { founderPersonId: personIdMap[b.founderPersonId] },
                        })
                    }
                }
            }

            const clonedOldIds = Object.keys(personIdMap).map(Number)
            if (includeRelationships && clonedOldIds.length > 0) {
                const sourceRels = await tx.relationship.findMany({
                    where: {
                        fromId: { in: clonedOldIds },
                        toId: { in: clonedOldIds },
                    },
                })

                for (const rel of sourceRels) {
                    const newFrom = personIdMap[rel.fromId]
                    const newTo = personIdMap[rel.toId]
                    if (!newFrom || !newTo) continue
                    await tx.relationship.create({
                        data: {
                            fromId: newFrom,
                            toId: newTo,
                            relType: rel.relType,
                            notes: rel.notes,
                        },
                    })
                }
            }

            if (removeFromSource && requestedIds && clonedOldIds.length > 0) {
                await tx.relationship.deleteMany({
                    where: {
                        OR: [{ fromId: { in: clonedOldIds } }, { toId: { in: clonedOldIds } }],
                    },
                })
                await tx.person.deleteMany({
                    where: { id: { in: clonedOldIds }, lineageId: source.id },
                })
            }

            const hydrated = await tx.lineage.findUniqueOrThrow({
                where: { id: createdLineage.id },
                include: LINEAGE_INCLUDE,
            })

            return {
                lineage: mapLineage(hydrated),
                person_id_map: personIdMap,
            }
        })

        return result
    },

    async merge(payload: MergeLineagesPayload): Promise<MergeLineagesResult> {
        const sourceIds = (payload.source_ids ?? []).map(Number).filter((n) => n > 0)
        if (sourceIds.length < 2) {
            throw new Error('Cần ít nhất 2 gia phả để gộp')
        }
        if (!payload.target_id && !payload.target_name?.trim()) {
            throw new Error('Thiếu tên gia phả mới')
        }

        const sources = await prisma.lineage.findMany({
            where: { id: { in: sourceIds } },
            include: { persons: true },
        })
        if (sources.length !== sourceIds.length) {
            const foundIds = new Set(sources.map((s) => s.id))
            const missing = sourceIds.filter((sid) => !foundIds.has(sid))
            throw new Error(`Gia phả không tồn tại: ${missing.join(', ')}`)
        }

        // Preserve requested source ordering so canonical persons are copied first
        const orderedSources = sourceIds
            .map((sid) => sources.find((s) => s.id === sid)!)
            .filter(Boolean)

        const personMappings = payload.person_mappings ?? {}
        const fieldResolutions = payload.field_resolutions ?? {}
        const deleteSources = Boolean(payload.delete_sources)

        return prisma.$transaction(async (tx) => {
            const target = payload.target_id
                ? await tx.lineage.findUniqueOrThrow({ where: { id: payload.target_id } })
                : await tx.lineage.create({
                      data: {
                          name: payload.target_name!.trim(),
                          privacyLevel: 1,
                          settings: '{}',
                      },
                  })

            const stats = { persons_merged: 0, rels_merged: 0, duplicates_resolved: 0 }
            const idMap = new Map<number, number>() // oldPersonId -> targetPersonId

            for (const source of orderedSources) {
                for (const person of source.persons) {
                    const nsId = `${source.id}_${person.id}`
                    const mappingValue = personMappings[nsId]

                    if (mappingValue === 'skip') {
                        stats.duplicates_resolved += 1
                        continue
                    }

                    if (mappingValue && mappingValue !== 'new') {
                        const parts = mappingValue.split('_')
                        const canonicalPersonId = Number(parts[parts.length - 1])
                        const targetPersonId = idMap.get(canonicalPersonId)
                        if (targetPersonId) {
                            idMap.set(person.id, targetPersonId)

                            // Apply field conflict resolutions if user chose 'source'
                            const resolutions =
                                fieldResolutions[String(person.id)] ?? fieldResolutions[nsId]
                            if (resolutions && typeof resolutions === 'object') {
                                const updates: Record<string, unknown> = {}
                                for (const [field, choice] of Object.entries(resolutions)) {
                                    if (choice !== 'source') continue
                                    const prismaKey = MERGE_FIELD_MAP[field]
                                    if (prismaKey && prismaKey in person) {
                                        updates[prismaKey] = (person as Record<string, unknown>)[
                                            prismaKey
                                        ]
                                    }
                                }
                                if (Object.keys(updates).length > 0) {
                                    await tx.person.update({
                                        where: { id: targetPersonId },
                                        data: updates,
                                    })
                                }
                            }

                            stats.duplicates_resolved += 1
                            continue
                        }
                    }

                    // If merging into an existing lineage that is itself one of the sources,
                    // keep its own persons in place rather than duplicating them!
                    if (source.id === target.id) {
                        idMap.set(person.id, person.id)
                        continue
                    }

                    const cloned = await tx.person.create({
                        data: {
                            lineageId: target.id,
                            ho: person.ho,
                            tenDem: person.tenDem,
                            ten: person.ten,
                            tenThuongGoi: person.tenThuongGoi,
                            tenHuy: person.tenHuy,
                            tenThuy: person.tenThuy,
                            tenHieu: person.tenHieu,
                            hanNomName: person.hanNomName,
                            gender: person.gender,
                            isAlive: person.isAlive,
                            generationNumber: person.generationNumber,
                            biography: person.biography,
                            avatar: person.avatar,
                            birthDateJson: person.birthDateJson,
                            deathDateJson: person.deathDateJson,
                            birthPlace: person.birthPlace,
                            deathPlace: person.deathPlace,
                            burialPlace: person.burialPlace,
                            burialLatitude: person.burialLatitude,
                            burialLongitude: person.burialLongitude,
                            coverPhoto: person.coverPhoto,
                            privacyLevel: person.privacyLevel,
                            birthOrder: person.birthOrder,
                            notes: person.notes,
                            phone: person.phone,
                            email: person.email,
                            address: person.address,
                        },
                    })
                    idMap.set(person.id, cloned.id)
                    stats.persons_merged += 1
                }
            }

            // Copy & deduplicate relationships across all sources
            const allSourcePersonIds = orderedSources.flatMap((s) => s.persons.map((p) => p.id))
            if (allSourcePersonIds.length > 0) {
                const sourceRels = await tx.relationship.findMany({
                    where: {
                        fromId: { in: allSourcePersonIds },
                        toId: { in: allSourcePersonIds },
                    },
                })

                const existingTargetRels = await tx.relationship.findMany({
                    where: {
                        from: { lineageId: target.id },
                    },
                    select: { fromId: true, toId: true, relType: true },
                })
                const relKeySet = new Set(
                    existingTargetRels.map((r) => `${r.fromId}:${r.toId}:${r.relType}`),
                )

                for (const rel of sourceRels) {
                    const newFrom = idMap.get(rel.fromId)
                    const newTo = idMap.get(rel.toId)
                    if (!newFrom || !newTo || newFrom === newTo) continue

                    const key = `${newFrom}:${newTo}:${rel.relType}`
                    if (relKeySet.has(key)) continue
                    relKeySet.add(key)

                    await tx.relationship.create({
                        data: {
                            fromId: newFrom,
                            toId: newTo,
                            relType: rel.relType,
                            notes: rel.notes,
                        },
                    })
                    stats.rels_merged += 1
                }
            }

            // Record merge_history in target settings
            const targetSettings = parseSettings(target.settings)
            const mergeHistory = Array.isArray(targetSettings.merge_history)
                ? [...targetSettings.merge_history]
                : []
            mergeHistory.push({
                merged_from: sourceIds,
                merged_at: new Date().toISOString(),
                merged_by: 'local',
                stats,
            })

            await tx.lineage.update({
                where: { id: target.id },
                data: {
                    settings: JSON.stringify({
                        ...targetSettings,
                        merge_history: mergeHistory,
                    }),
                },
            })

            if (deleteSources) {
                const deletableSourceIds = sourceIds.filter((sid) => sid !== target.id)
                if (deletableSourceIds.length > 0) {
                    await tx.lineage.deleteMany({
                        where: { id: { in: deletableSourceIds } },
                    })
                }
            }

            const hydrated = await tx.lineage.findUniqueOrThrow({
                where: { id: target.id },
                include: LINEAGE_INCLUDE,
            })

            return {
                lineage: mapLineage(hydrated),
                stats,
                sources_deleted: deleteSources,
            }
        })
    },

    async recalculateGenerations(
        id,
        payload: RecalculateGenerationsPayload = {},
    ): Promise<RecalculateGenerationsResult> {
        const persons = await prisma.person.findMany({
            where: { lineageId: id },
            orderBy: { id: 'asc' },
        })
        const personById = new Map(persons.map((p) => [p.id, p]))

        // Mode 1: Caller supplied explicit updates array [{ id, generation_number }]
        if (Array.isArray(payload.updates) && payload.updates.length > 0) {
            const inferred: Record<number, number> = {}
            let updatedCount = 0

            await prisma.$transaction(async (tx) => {
                for (const item of payload.updates!) {
                    const person = personById.get(item.id)
                    if (!person) continue
                    const nextGen = Number(item.generation_number)
                    if (!Number.isInteger(nextGen) || nextGen <= 0) continue
                    inferred[person.id] = nextGen
                    if (person.generationNumber !== nextGen) {
                        await tx.person.update({
                            where: { id: person.id },
                            data: { generationNumber: nextGen },
                        })
                        updatedCount += 1
                    }
                }
            })

            return {
                updated_count: updatedCount,
                total_persons: persons.length,
                inferred_generations: inferred,
            }
        }

        // Mode 2: BFS generation inference from root ancestors
        const personIds = persons.map((p) => p.id)
        const relationships =
            personIds.length > 0
                ? await prisma.relationship.findMany({
                      where: {
                          fromId: { in: personIds },
                          toId: { in: personIds },
                      },
                      orderBy: { id: 'asc' },
                  })
                : []

        const childrenOf = new Map<number, number[]>()
        const parentsOf = new Map<number, number[]>()
        const spousesOf = new Map<number, number[]>()
        for (const p of persons) {
            childrenOf.set(p.id, [])
            parentsOf.set(p.id, [])
            spousesOf.set(p.id, [])
        }

        for (const r of relationships) {
            if (PARENT_TYPES.has(r.relType)) {
                childrenOf.get(r.fromId)?.push(r.toId)
                parentsOf.get(r.toId)?.push(r.fromId)
            } else if (SPOUSE_TYPES.has(r.relType)) {
                spousesOf.get(r.fromId)?.push(r.toId)
                spousesOf.get(r.toId)?.push(r.fromId)
            }
        }

        let roots = persons.filter(
            (p) =>
                (parentsOf.get(p.id)?.length ?? 0) === 0 &&
                (spousesOf.get(p.id) ?? []).every((sid) => (parentsOf.get(sid)?.length ?? 0) === 0),
        )
        if (roots.length === 0) {
            roots = persons.filter((p) => (parentsOf.get(p.id)?.length ?? 0) === 0)
        }
        if (roots.length === 0 && persons.length > 0) {
            roots = [persons[0]]
        }

        const inferred: Record<number, number> = {}
        const queue: number[] = []
        for (const root of roots) {
            inferred[root.id] = 1
            queue.push(root.id)
        }

        const maxIters = Math.max(persons.length * 6, 1)
        let iters = 0
        while (queue.length > 0 && iters < maxIters) {
            iters += 1
            const curr = queue.shift()!
            const currGen = inferred[curr]

            for (const sid of spousesOf.get(curr) ?? []) {
                if (inferred[sid] === undefined) {
                    inferred[sid] = currGen
                    queue.push(sid)
                }
            }

            for (const cid of childrenOf.get(curr) ?? []) {
                const nextGen = currGen + 1
                if (inferred[cid] === undefined || inferred[cid] < nextGen) {
                    inferred[cid] = nextGen
                    queue.push(cid)
                }
            }
        }

        for (const p of persons) {
            if (inferred[p.id] === undefined) {
                inferred[p.id] =
                    p.generationNumber && p.generationNumber > 0 ? p.generationNumber : 1
            }
        }

        const onlyMissing = Boolean(payload.only_missing)
        let updatedCount = 0

        await prisma.$transaction(async (tx) => {
            for (const p of persons) {
                const targetGen = inferred[p.id]
                if (!targetGen) continue
                if (onlyMissing && p.generationNumber && p.generationNumber > 0) continue
                if (p.generationNumber === targetGen) continue

                await tx.person.update({
                    where: { id: p.id },
                    data: { generationNumber: targetGen },
                })
                updatedCount += 1
            }
        })

        return {
            updated_count: updatedCount,
            total_persons: persons.length,
            inferred_generations: inferred,
        }
    },
}
