// Test cho Clan Portal DALs: Fund Entries, Announcements, Person Comments, Audit Logs & Rollback
import { describe, it, expect, beforeEach } from 'vitest'
import { fundEntriesLocalDal } from '@/lib/dal/local/fund-entries-local-dal'
import { announcementsLocalDal } from '@/lib/dal/local/announcements-local-dal'
import { commentsLocalDal } from '@/lib/dal/local/comments-local-dal'
import { auditLogsLocalDal } from '@/lib/dal/local/audit-logs-local-dal'
import { personsLocalDal } from '@/lib/dal/local/persons-local-dal'
import { cleanDatabase, seedLineage, seedPerson } from '../helpers'

describe('Clan Portal DALs (Fund, Announcements, Comments, Audit + Rollback)', () => {
    let lineageId: number
    let personId: number

    beforeEach(async () => {
        await cleanDatabase()
        const lineage = await seedLineage('Họ Đỗ Portal')
        lineageId = lineage.id
        const person = await seedPerson(lineageId, { ho: 'Đỗ', tenDem: 'Văn', ten: 'Hùng' })
        personId = person.id
    })

    describe('fundEntriesLocalDal', () => {
        it('tính chính xác total_income, total_expense, balance và honor_roll', async () => {
            const e1 = await fundEntriesLocalDal.create(lineageId, {
                entry_type: 'income',
                category: 'cong_duc',
                amount: 5_000_000,
                entry_date: '2026-01-10',
                contributor_name: 'Ông Đỗ A',
                description: 'Công đức tu sửa từ đường',
            })
            await fundEntriesLocalDal.create(lineageId, {
                entry_type: 'income',
                category: 'khuyen_hoc',
                amount: 2_000_000,
                entry_date: '2026-01-12',
                contributor_name: 'Ông Đỗ A',
            })
            const e3 = await fundEntriesLocalDal.create(lineageId, {
                entry_type: 'expense',
                category: 'gio_chap',
                amount: 1_500_000,
                entry_date: '2026-01-15',
                description: 'Mua lễ vật giỗ tổ',
            })

            const result = await fundEntriesLocalDal.listByLineage(lineageId)
            expect(result.summary).toEqual({
                total_income: 7_000_000,
                total_expense: 1_500_000,
                balance: 5_500_000,
                entries_count: 3,
            })
            expect(result.honor_roll).toEqual([
                { contributor_name: 'Ông Đỗ A', total_amount: 7_000_000 },
            ])

            const updated = await fundEntriesLocalDal.update(e1.id, { amount: 6_000_000 })
            expect(updated.amount).toBe(6_000_000)

            await fundEntriesLocalDal.delete(e3.id)
            const after = await fundEntriesLocalDal.listByLineage(lineageId)
            expect(after.summary.balance).toBe(8_000_000)
        })
    })

    describe('announcementsLocalDal', () => {
        it('sắp xếp tin ghim (is_pinned) lên đầu và hỗ trợ update/delete', async () => {
            const a1 = await announcementsLocalDal.create(lineageId, {
                title: 'Thông báo thường',
                content: 'Nội dung 1',
                category: 'thong_bao',
                is_pinned: false,
            })
            const a2 = await announcementsLocalDal.create(lineageId, {
                title: 'Họp họ đầu xuân',
                content: 'Mời bà con về dự lễ giỗ tổ',
                category: 'hop_ho',
                is_pinned: true,
            })

            const list = await announcementsLocalDal.listByLineage(lineageId)
            expect(list).toHaveLength(2)
            expect(list[0].id).toBe(a2.id)
            expect(list[0].is_pinned).toBe(true)

            const updated = await announcementsLocalDal.update(a1.id, {
                is_pinned: true,
                title: 'Thông báo đã ghim',
            })
            expect(updated.is_pinned).toBe(true)
            expect(updated.title).toBe('Thông báo đã ghim')

            await announcementsLocalDal.delete(a2.id)
            const remaining = await announcementsLocalDal.listByLineage(lineageId)
            expect(remaining).toHaveLength(1)
        })
    })

    describe('commentsLocalDal', () => {
        it('hỗ trợ bình luận trả lời (parent_id) và đánh dấu đã giải quyết (resolve/unresolve)', async () => {
            const root = await commentsLocalDal.create(personId, {
                category: 'correction',
                author_name: 'Cháu Minh',
                content: 'Năm sinh của cụ là 1920 chứ không phải 1922',
            })
            const reply = await commentsLocalDal.create(personId, {
                parent_id: root.id,
                category: 'discussion',
                author_name: 'Bác Trưởng',
                content: 'Đã kiểm tra gia phả cũ, đúng là 1920',
            })

            const list = await commentsLocalDal.listByPerson(personId)
            expect(list).toHaveLength(2)
            expect(list[1].id).toBe(reply.id)
            expect(list[1].parent_id).toBe(root.id)

            const resolved = await commentsLocalDal.update(root.id, { is_resolved: true })
            expect(resolved.is_resolved).toBe(true)
            expect(resolved.resolved_at).toBeTruthy()

            const unresolved = await commentsLocalDal.update(root.id, { is_resolved: false })
            expect(unresolved.is_resolved).toBe(false)
            expect(unresolved.resolved_at).toBeNull()

            // Deleting root comment also cleans up child reply
            await commentsLocalDal.delete(root.id)
            const after = await commentsLocalDal.listByPerson(personId)
            expect(after).toHaveLength(0)
        })
    })

    describe('auditLogsLocalDal & 1-click rollback', () => {
        it('tự động ghi audit log khi create/update/delete Person và khôi phục 1-click thành công', async () => {
            const created = await personsLocalDal.create(lineageId, {
                ho: 'Đỗ',
                ten_dem: 'Minh',
                ten: 'Tâm',
                gender: 'male',
                biography: 'Tiểu sử gốc',
                birth_order: 1,
            })

            await personsLocalDal.update(created.id, {
                ten: 'Tâm (Sửa nhầm)',
                biography: 'Nội dung sai',
            })

            let logs = await auditLogsLocalDal.listByLineage(lineageId)
            const updateLog = logs.find((l) => l.action === 'update' && l.entity_id === created.id)
            expect(updateLog).toBeDefined()
            expect(updateLog!.rollbackable).toBe(true)

            // 1-click rollback on update restores original ten & biography
            const rollbackUpdate = await auditLogsLocalDal.rollback(lineageId, updateLog!.id)
            expect(rollbackUpdate.person.ten).toBe('Tâm')
            expect(rollbackUpdate.person.biography).toBe('Tiểu sử gốc')
            expect(rollbackUpdate.audit_log.rollbackable).toBe(false)
            expect(rollbackUpdate.audit_log.rolled_back_at).toBeTruthy()

            // Cannot rollback same log twice
            await expect(auditLogsLocalDal.rollback(lineageId, updateLog!.id)).rejects.toThrow()

            // Delete person, then 1-click rollback recreates them!
            await personsLocalDal.delete(created.id)
            await expect(personsLocalDal.get(created.id)).rejects.toThrow()

            logs = await auditLogsLocalDal.listByLineage(lineageId)
            const deleteLog = logs.find((l) => l.action === 'delete' && l.entity_id === created.id)
            expect(deleteLog).toBeDefined()
            expect(deleteLog!.rollbackable).toBe(true)

            const rollbackDelete = await auditLogsLocalDal.rollback(lineageId, deleteLog!.id)
            expect(rollbackDelete.person.ten).toBe('Tâm')
            expect(rollbackDelete.person.biography).toBe('Tiểu sử gốc')

            const recreated = await personsLocalDal.get(rollbackDelete.person_id)
            expect(recreated.full_name).toBe('Đỗ Minh Tâm')
        })
    })
})
