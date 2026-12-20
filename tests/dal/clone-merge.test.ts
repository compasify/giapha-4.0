// Test cho Clone, Merge & BFS Recalculate Generations
import { describe, it, expect, beforeEach } from 'vitest'
import { lineagesLocalDal } from '@/lib/dal/local/lineages-local-dal'
import { personsLocalDal } from '@/lib/dal/local/persons-local-dal'
import { relationshipsLocalDal } from '@/lib/dal/local/relationships-local-dal'
import { cleanDatabase, seedLineage, seedPerson, seedRelationship } from '../helpers'

describe('lineagesLocalDal — clone, merge & recalculateGenerations', () => {
    beforeEach(async () => {
        await cleanDatabase()
    })

    it('clone toàn bộ gia phả và tách nhánh (remove_from_source)', async () => {
        const src = await seedLineage('Họ Nguyễn Gốc')
        const father = await seedPerson(src.id, { ten: 'Cha', generationNumber: 1 })
        const child1 = await seedPerson(src.id, { ten: 'Con 1', generationNumber: 2 })
        const child2 = await seedPerson(src.id, { ten: 'Con 2', generationNumber: 2 })
        await seedRelationship(father.id, child1.id, 'biological_parent')
        await seedRelationship(father.id, child2.id, 'biological_parent')

        // Full clone
        const fullClone = await lineagesLocalDal.clone(src.id, { name: 'Bản sao đầy đủ' })
        expect(fullClone.lineage.name).toBe('Bản sao đầy đủ')
        expect(fullClone.lineage.persons_count).toBe(3)
        expect(Object.keys(fullClone.person_id_map)).toHaveLength(3)

        const clonedRels = await relationshipsLocalDal.listByLineage(fullClone.lineage.id)
        expect(clonedRels.data).toHaveLength(2)

        // Partial split/move removing child2 from source
        const split = await lineagesLocalDal.clone(src.id, {
            name: 'Nhánh tách riêng',
            person_ids: [child2.id],
            remove_from_source: true,
        })
        expect(split.lineage.persons_count).toBe(1)

        const remainingSrc = await personsLocalDal.listByLineage(src.id)
        expect(remainingSrc.meta.total_entries).toBe(2)
    })

    it('merge 2 gia phả với person_mappings, field_resolutions và deduplicate relationships', async () => {
        const l1 = await seedLineage('Nhánh Nội')
        const l2 = await seedLineage('Nhánh Ngoại')

        const p1Father = await seedPerson(l1.id, { ho: 'Trần', ten: 'Tổ', generationNumber: 1 })
        const p1Child = await seedPerson(l1.id, { ho: 'Trần', ten: 'An', generationNumber: 2 })
        await seedRelationship(p1Father.id, p1Child.id, 'biological_parent')

        // Same ancestor appears in l2 with extra notes, plus a second child
        const p2Father = await seedPerson(l2.id, { ho: 'Trần', ten: 'Tổ', generationNumber: 1 })
        await personsLocalDal.update(p2Father.id, { notes: 'Ghi chú chi tiết từ nhánh 2' })
        const p2Child = await seedPerson(l2.id, { ho: 'Trần', ten: 'Bình', generationNumber: 2 })
        await seedRelationship(p2Father.id, p2Child.id, 'biological_parent')

        const merged = await lineagesLocalDal.merge({
            source_ids: [l1.id, l2.id],
            target_name: 'Họ Trần Hợp Nhất',
            person_mappings: {
                [`${l2.id}_${p2Father.id}`]: `${l1.id}_${p1Father.id}`,
            },
            field_resolutions: {
                [String(p2Father.id)]: { notes: 'source' },
            },
            delete_sources: false,
        })

        expect(merged.lineage.name).toBe('Họ Trần Hợp Nhất')
        expect(merged.stats.persons_merged).toBe(3) // p1Father, p1Child, p2Child
        expect(merged.stats.duplicates_resolved).toBe(1) // p2Father mapped to p1Father
        expect(merged.stats.rels_merged).toBe(2)
        expect(merged.lineage.settings.merge_history).toHaveLength(1)

        const targetPersons = await personsLocalDal.listByLineage(merged.lineage.id)
        const canonicalFather = targetPersons.data.find((p) => p.ten === 'Tổ')
        expect(canonicalFather?.notes).toBe('Ghi chú chi tiết từ nhánh 2')
    })

    it('recalculateGenerations bằng BFS và bằng danh sách updates tường minh', async () => {
        const l = await seedLineage('Họ Hoàng BFS')
        const grand = await seedPerson(l.id, { ten: 'Ông', generationNumber: null })
        const spouse = await seedPerson(l.id, { ten: 'Bà', gender: 'female', generationNumber: null })
        const dad = await seedPerson(l.id, { ten: 'Cha', generationNumber: null })
        const son = await seedPerson(l.id, { ten: 'Con', generationNumber: null })

        await seedRelationship(grand.id, spouse.id, 'spouse_married')
        await seedRelationship(grand.id, dad.id, 'biological_parent')
        await seedRelationship(dad.id, son.id, 'biological_parent')

        const bfsRes = await lineagesLocalDal.recalculateGenerations(l.id)
        expect(bfsRes.updated_count).toBe(4)
        expect(bfsRes.inferred_generations[grand.id]).toBe(1)
        expect(bfsRes.inferred_generations[spouse.id]).toBe(1)
        expect(bfsRes.inferred_generations[dad.id]).toBe(2)
        expect(bfsRes.inferred_generations[son.id]).toBe(3)

        // Explicit updates override
        const explicitRes = await lineagesLocalDal.recalculateGenerations(l.id, {
            updates: [{ id: son.id, generation_number: 4 }],
        })
        expect(explicitRes.updated_count).toBe(1)
        const reloadedSon = await personsLocalDal.get(son.id)
        expect(reloadedSon.generation_number).toBe(4)
    })
})
