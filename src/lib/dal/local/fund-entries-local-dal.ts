// Local DAL implementation cho LineageFundEntry (Sổ Quỹ Họ)
import { prisma } from '@/lib/db'
import type {
    FundEntry,
    FundEntryCategory,
    FundEntryType,
    FundEntriesResponse,
    HonorRollEntry,
} from '@/types/portal'
import type { FundEntryDAL, FundEntryWritePayload } from '../types'

const VALID_CATEGORIES = new Set<FundEntryCategory>([
    'cong_duc',
    'khuyen_hoc',
    'tu_duong',
    'gio_chap',
    'khac',
])

function normalizeCategory(raw: string | undefined): FundEntryCategory {
    if (raw && VALID_CATEGORIES.has(raw as FundEntryCategory)) {
        return raw as FundEntryCategory
    }
    return 'cong_duc'
}

function normalizeEntryType(raw: string | undefined): FundEntryType {
    return raw === 'expense' ? 'expense' : 'income'
}

function mapFundEntry(record: {
    id: number
    lineageId: number
    entryType: string
    category: string
    amount: number
    entryDate: string
    contributorName: string | null
    description: string | null
    receiptRef: string | null
    createdAt: Date
    updatedAt: Date
}): FundEntry {
    return {
        id: record.id,
        lineage_id: record.lineageId,
        entry_type: record.entryType as FundEntryType,
        category: record.category as FundEntryCategory,
        amount: record.amount,
        entry_date: record.entryDate,
        contributor_name: record.contributorName,
        description: record.description,
        note: record.description,
        receipt_ref: record.receiptRef,
        recorded_by_name: 'Người dùng cục bộ',
        created_at: record.createdAt.toISOString(),
        updated_at: record.updatedAt.toISOString(),
    }
}

export const fundEntriesLocalDal: FundEntryDAL = {
    async listByLineage(lineageId): Promise<FundEntriesResponse> {
        const records = await prisma.lineageFundEntry.findMany({
            where: { lineageId },
            orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        })

        let totalIncome = 0
        let totalExpense = 0
        const contributorTotals = new Map<string, number>()

        for (const r of records) {
            if (r.entryType === 'income') {
                totalIncome += r.amount
                const name = r.contributorName?.trim()
                if (name) {
                    contributorTotals.set(name, (contributorTotals.get(name) ?? 0) + r.amount)
                }
            } else {
                totalExpense += r.amount
            }
        }

        const honorRoll: HonorRollEntry[] = Array.from(contributorTotals.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 15)
            .map(([contributor_name, total_amount]) => ({
                contributor_name,
                total_amount,
            }))

        return {
            can_manage: true,
            summary: {
                total_income: totalIncome,
                total_expense: totalExpense,
                balance: totalIncome - totalExpense,
                entries_count: records.length,
            },
            honor_roll: honorRoll,
            entries: records.slice(0, 200).map(mapFundEntry),
        }
    },

    async get(id) {
        const record = await prisma.lineageFundEntry.findUniqueOrThrow({ where: { id } })
        return mapFundEntry(record)
    },

    async create(lineageId, payload: FundEntryWritePayload) {
        const amount = Math.round(Number(payload.amount))
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new Error('Số tiền phải lớn hơn 0')
        }
        const entryDate = payload.entry_date?.trim() || new Date().toISOString().slice(0, 10)
        const description = (payload.description ?? payload.note)?.trim() || null

        const record = await prisma.lineageFundEntry.create({
            data: {
                lineageId,
                entryType: normalizeEntryType(payload.entry_type),
                category: normalizeCategory(payload.category),
                amount,
                entryDate,
                contributorName: payload.contributor_name?.trim() || null,
                description,
                receiptRef: payload.receipt_ref?.trim() || null,
            },
        })
        return mapFundEntry(record)
    },

    async update(id, payload: Partial<FundEntryWritePayload>) {
        if (payload.amount !== undefined) {
            const amount = Math.round(Number(payload.amount))
            if (!Number.isFinite(amount) || amount <= 0) {
                throw new Error('Số tiền phải lớn hơn 0')
            }
        }
        const description =
            payload.description !== undefined ? payload.description : payload.note

        const record = await prisma.lineageFundEntry.update({
            where: { id },
            data: {
                ...(payload.entry_type !== undefined && {
                    entryType: normalizeEntryType(payload.entry_type),
                }),
                ...(payload.category !== undefined && {
                    category: normalizeCategory(payload.category),
                }),
                ...(payload.amount !== undefined && { amount: Math.round(Number(payload.amount)) }),
                ...(payload.entry_date !== undefined && { entryDate: payload.entry_date.trim() }),
                ...(payload.contributor_name !== undefined && {
                    contributorName: payload.contributor_name?.trim() || null,
                }),
                ...(description !== undefined && { description: description?.trim() || null }),
                ...(payload.receipt_ref !== undefined && {
                    receiptRef: payload.receipt_ref?.trim() || null,
                }),
            },
        })
        return mapFundEntry(record)
    },

    async delete(id) {
        await prisma.lineageFundEntry.delete({ where: { id } })
    },
}
