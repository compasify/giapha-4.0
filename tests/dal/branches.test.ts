// Test cho Branches Local DAL
import { describe, it, expect, beforeEach } from 'vitest'
import { branchesLocalDal } from '@/lib/dal/local/branches-local-dal'
import { personsLocalDal } from '@/lib/dal/local/persons-local-dal'
import { cleanDatabase, seedLineage, seedPerson } from '../helpers'

describe('branchesLocalDal', () => {
    let lineageId: number

    beforeEach(async () => {
        await cleanDatabase()
        const lineage = await seedLineage('Họ Lê')
        lineageId = lineage.id
    })

    it('CRUD branches và đếm số thành viên theo chi', async () => {
        const founder = await seedPerson(lineageId, { ten: 'Khởi' })

        const branch = await branchesLocalDal.create(lineageId, {
            name: 'Chi Giáp',
            code: 'CHI-1',
            description: 'Chi trưởng đời thứ 2',
            founder_person_id: founder.id,
        })

        expect(branch.id).toBeGreaterThan(0)
        expect(branch.name).toBe('Chi Giáp')
        expect(branch.code).toBe('CHI-1')
        expect(branch.founder_person_id).toBe(founder.id)

        await personsLocalDal.update(founder.id, { branch_id: branch.id })

        const list = await branchesLocalDal.listByLineage(lineageId)
        expect(list).toHaveLength(1)
        expect(list[0].persons_count).toBe(1)

        const updated = await branchesLocalDal.update(branch.id, {
            name: 'Chi Giáp (Trưởng)',
            code: 'C1',
        })
        expect(updated.name).toBe('Chi Giáp (Trưởng)')
        expect(updated.code).toBe('C1')

        // Deleting a branch unlinks persons cleanly instead of leaving stale branch_id
        await branchesLocalDal.delete(branch.id)
        const afterDelete = await branchesLocalDal.listByLineage(lineageId)
        expect(afterDelete).toHaveLength(0)

        const founderAfter = await personsLocalDal.get(founder.id)
        expect(founderAfter.branch_id).toBeNull()
    })
})
