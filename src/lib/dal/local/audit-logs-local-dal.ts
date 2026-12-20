// Local DAL implementation cho LineageAuditLog — kèm khôi phục 1-click (rollback)
import { prisma } from '@/lib/db'
import type { LineageAuditLog, AuditEntityType, AuditAction } from '@/types/portal'
import type { AuditLogDAL, AuditLogRecordPayload, RollbackResult } from '../types'
import {
    buildPersonSnapshot,
    formatPersonFullName,
    mapPersonRecord,
    snapshotToPrismaPersonData,
} from './person-mapper'

function parseSnapshot(raw: string | null): Record<string, unknown> | null {
    if (!raw) return null
    try {
        const parsed = JSON.parse(raw)
        return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
    } catch {
        return null
    }
}

function isRollbackable(record: {
    entityType: string
    action: string
    beforeSnapshot: string | null
    rolledBackAt: Date | null
}): boolean {
    if (record.entityType !== 'Person') return false
    if (record.rolledBackAt) return false
    if (record.action !== 'update' && record.action !== 'delete') return false
    const snap = parseSnapshot(record.beforeSnapshot)
    return Boolean(snap && Object.keys(snap).length > 0)
}

export function mapAuditLog(record: {
    id: number
    lineageId: number
    entityType: string
    entityId: number
    action: string
    actorName: string | null
    beforeSnapshot: string | null
    afterSnapshot: string | null
    summary: string | null
    rolledBackAt: Date | null
    createdAt: Date
}): LineageAuditLog {
    const entityType = record.entityType as AuditEntityType
    const actorName = record.actorName ?? 'Người dùng cục bộ'
    return {
        id: record.id,
        lineage_id: record.lineageId,
        entity_type: entityType,
        entity_id: record.entityId,
        auditable_type: entityType,
        auditable_id: record.entityId,
        action: record.action as AuditAction,
        actor_name: actorName,
        user_name: actorName,
        before_snapshot: parseSnapshot(record.beforeSnapshot),
        after_snapshot: parseSnapshot(record.afterSnapshot),
        summary: record.summary,
        rollbackable: isRollbackable(record),
        rolled_back_at: record.rolledBackAt ? record.rolledBackAt.toISOString() : null,
        created_at: record.createdAt.toISOString(),
    }
}

export const auditLogsLocalDal: AuditLogDAL = {
    async listByLineage(lineageId, params = {}) {
        const limit = params.limit ?? 100
        const records = await prisma.lineageAuditLog.findMany({
            where: { lineageId },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: limit,
        })
        return records.map(mapAuditLog)
    },

    async get(id) {
        const record = await prisma.lineageAuditLog.findUniqueOrThrow({ where: { id } })
        return mapAuditLog(record)
    },

    async record(payload: AuditLogRecordPayload) {
        const record = await prisma.lineageAuditLog.create({
            data: {
                lineageId: payload.lineage_id,
                entityType: payload.entity_type,
                entityId: payload.entity_id,
                action: payload.action,
                actorName: payload.actor_name ?? 'Người dùng cục bộ',
                beforeSnapshot: payload.before_snapshot
                    ? JSON.stringify(payload.before_snapshot)
                    : null,
                afterSnapshot: payload.after_snapshot
                    ? JSON.stringify(payload.after_snapshot)
                    : null,
                summary: payload.summary ?? null,
            },
        })
        return mapAuditLog(record)
    },

    async rollback(lineageId: number, auditLogId: number): Promise<RollbackResult> {
        const log = await prisma.lineageAuditLog.findFirst({
            where: { id: auditLogId, lineageId },
        })
        if (!log) {
            throw new Error('Không tìm thấy bản ghi lịch sử')
        }
        if (!isRollbackable(log)) {
            throw new Error('Bản ghi này không hỗ trợ khôi phục hoặc đã khôi phục rồi')
        }

        const beforeSnapshot = parseSnapshot(log.beforeSnapshot)
        if (!beforeSnapshot || Object.keys(beforeSnapshot).length === 0) {
            throw new Error('Không có dữ liệu snapshot để khôi phục')
        }

        const restoreData = snapshotToPrismaPersonData(beforeSnapshot)

        return prisma.$transaction(async (tx) => {
            const existing = await tx.person.findFirst({
                where: { id: log.entityId, lineageId },
            })

            let restoredRecord
            let currentBefore: Record<string, unknown> = {}
            let summary: string

            if (existing) {
                currentBefore = buildPersonSnapshot(existing)
                restoredRecord = await tx.person.update({
                    where: { id: existing.id },
                    data: restoreData,
                })
                summary = `Khôi phục hồ sơ ${formatPersonFullName(restoredRecord)} về phiên bản trước (từ log #${log.id})`
            } else {
                restoredRecord = await tx.person.create({
                    data: {
                        lineageId,
                        ...restoreData,
                    },
                })
                summary = `Khôi phục thành viên đã xóa: ${formatPersonFullName(restoredRecord)} (từ log #${log.id})`
            }

            const updatedLog = await tx.lineageAuditLog.update({
                where: { id: log.id },
                data: { rolledBackAt: new Date() },
            })

            await tx.lineageAuditLog.create({
                data: {
                    lineageId,
                    entityType: 'Person',
                    entityId: restoredRecord.id,
                    action: 'rollback',
                    actorName: 'Người dùng cục bộ',
                    beforeSnapshot: JSON.stringify(currentBefore),
                    afterSnapshot: JSON.stringify(buildPersonSnapshot(restoredRecord)),
                    summary,
                },
            })

            const mappedPerson = mapPersonRecord(restoredRecord)
            return {
                person: mappedPerson,
                person_id: mappedPerson.id,
                person_name: mappedPerson.full_name,
                audit_log: mapAuditLog(updatedLog),
            }
        })
    },
}
