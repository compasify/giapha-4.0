// Integration tests for local compute API routes (lunar, health, anniversaries, data import/export)
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { cleanDatabase, seedLineage, seedPerson, seedRelationship } from '../helpers'
import { personsLocalDal } from '@/lib/dal/local/persons-local-dal'
import { relationshipsLocalDal } from '@/lib/dal/local/relationships-local-dal'
import { branchesLocalDal } from '@/lib/dal/local/branches-local-dal'

import {
    GET as solarToLunarGet,
    POST as solarToLunarPost,
} from '@/app/api/local/utilities/solar_to_lunar/route'
import {
    GET as lunarToSolarGet,
    POST as lunarToSolarPost,
} from '@/app/api/local/utilities/lunar_to_solar/route'
import {
    GET as healthGet,
    POST as healthPost,
} from '@/app/api/local/lineages/[id]/health/route'
import { GET as anniversariesGet } from '@/app/api/local/lineages/[id]/anniversaries/route'
import {
    GET as dataGet,
    POST as dataPost,
} from '@/app/api/local/lineages/[id]/data/route'

describe('Local Compute API Routes', () => {
    beforeEach(async () => {
        vi.stubEnv('DATA_MODE', 'local')
        await cleanDatabase()
    })

    describe('utilities/solar_to_lunar & lunar_to_solar', () => {
        it('chuyển đổi chính xác Tết Nguyên Đán 2026 (17/02/2026 ↔ 01/01/2026 ÂL)', async () => {
            const postReq = new NextRequest('http://localhost:3000/api/local/utilities/solar_to_lunar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ solar_year: 2026, solar_month: 2, solar_day: 17 }),
            })
            const postRes = await solarToLunarPost(postReq)
            expect(postRes.status).toBe(200)
            const body = await postRes.json()
            expect(body.data).toMatchObject({
                solar_date: '2026-02-17',
                lunar_year: 2026,
                lunar_month: 1,
                lunar_day: 1,
                is_leap_month: false,
            })

            const getReq = new NextRequest(
                'http://localhost:3000/api/local/utilities/solar_to_lunar?solar_year=2026&solar_month=2&solar_day=17',
            )
            const getRes = await solarToLunarGet(getReq)
            expect(getRes.status).toBe(200)
            const getBody = await getRes.json()
            expect(getBody.data.lunar_day).toBe(1)

            // Reverse lunar -> solar
            const revReq = new NextRequest('http://localhost:3000/api/local/utilities/lunar_to_solar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    lunar_year: 2026,
                    lunar_month: 1,
                    lunar_day: 1,
                    is_leap_month: false,
                }),
            })
            const revRes = await lunarToSolarPost(revReq)
            expect(revRes.status).toBe(200)
            const revBody = await revRes.json()
            expect(revBody.data).toMatchObject({
                solar_date: '2026-02-17',
                solar_year: 2026,
                solar_month: 2,
                solar_day: 17,
            })

            // GET lunar_to_solar with non-existent leap month -> 422
            const badLeapReq = new NextRequest(
                'http://localhost:3000/api/local/utilities/lunar_to_solar?lunar_year=2026&lunar_month=5&lunar_day=1&is_leap_month=true',
            )
            const badLeapRes = await lunarToSolarGet(badLeapReq)
            expect(badLeapRes.status).toBe(422)
        })
    })

    describe('lineages/[id]/health', () => {
        it('GET audit consistency và POST recalculate generations bằng BFS', async () => {
            const lineage = await seedLineage('Họ Nguyễn Health')
            const father = await seedPerson(lineage.id, { ten: 'Cha', generationNumber: null })
            const child = await seedPerson(lineage.id, { ten: 'Con', generationNumber: null })
            await seedRelationship(father.id, child.id, 'biological_parent')

            const getRes = await healthGet(
                new NextRequest(`http://localhost:3000/api/local/lineages/${lineage.id}/health`),
                { params: Promise.resolve({ id: String(lineage.id) }) },
            )
            expect(getRes.status).toBe(200)
            const report = (await getRes.json()).data
            expect(report.summary.missing_generations_count).toBe(2)

            const postRes = await healthPost(
                new NextRequest(`http://localhost:3000/api/local/lineages/${lineage.id}/health`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ only_missing: false }),
                }),
                { params: Promise.resolve({ id: String(lineage.id) }) },
            )
            expect(postRes.status).toBe(200)
            const postData = (await postRes.json()).data
            expect(postData.updated_count).toBe(2)
            expect(postData.health.summary.missing_generations_count).toBe(0)

            const updatedFather = await personsLocalDal.get(father.id)
            const updatedChild = await personsLocalDal.get(child.id)
            expect(updatedFather.generation_number).toBe(1)
            expect(updatedChild.generation_number).toBe(2)
        })
    })

    describe('lineages/[id]/anniversaries', () => {
        it('trả JSON anniversaries + cau_duong và xuất file .ics hợp lệ', async () => {
            const lineage = await seedLineage('Họ Trần Giỗ')
            await branchesLocalDal.create(lineage.id, { name: 'Chi Nhất' })
            await branchesLocalDal.create(lineage.id, { name: 'Chi Nhì' })

            await seedPerson(lineage.id, {
                ho: 'Trần',
                tenDem: 'Thủ',
                ten: 'Độ',
                isAlive: false,
                generationNumber: 1,
                deathDateJson: JSON.stringify({
                    date_type: 'death',
                    lunar_day: 15,
                    lunar_month: 8,
                    lunar_year: 1990,
                    lunar_leap_month: false,
                    calendar_type: 'lunar',
                }),
            })

            const jsonRes = await anniversariesGet(
                new NextRequest(`http://localhost:3000/api/local/lineages/${lineage.id}/anniversaries`),
                { params: Promise.resolve({ id: String(lineage.id) }) },
            )
            expect(jsonRes.status).toBe(200)
            const jsonBody = await jsonRes.json()
            expect(jsonBody.data.anniversaries).toHaveLength(1)
            expect(jsonBody.data.anniversaries[0].lunar_day).toBe(15)
            expect(jsonBody.data.anniversaries[0].lunar_month).toBe(8)
            expect(jsonBody.data.cau_duong.unit_source).toBe('branches')
            expect(jsonBody.data.cau_duong.schedule).toHaveLength(5)

            const icsRes = await anniversariesGet(
                new NextRequest(
                    `http://localhost:3000/api/local/lineages/${lineage.id}/anniversaries?format=ics&years=2`,
                ),
                { params: Promise.resolve({ id: String(lineage.id) }) },
            )
            expect(icsRes.status).toBe(200)
            expect(icsRes.headers.get('content-type')).toContain('text/calendar')
            const icsText = await icsRes.text()
            expect(icsText).toContain('BEGIN:VCALENDAR')
            expect(icsText).toContain('BEGIN:VALARM')
        })
    })

    describe('lineages/[id]/data (export, preview, import)', () => {
        it('xuất csv_template/csv/json/gedcom, preview CSV không ghi DB và import CSV/GEDCOM/JSON vào SQLite', async () => {
            const src = await seedLineage('Họ Lê Xuất Nhập')
            const dad = await seedPerson(src.id, { ho: 'Lê', tenDem: 'Văn', ten: 'An', generationNumber: 1 })
            const son = await seedPerson(src.id, { ho: 'Lê', tenDem: 'Văn', ten: 'Bình', generationNumber: 2 })
            await seedRelationship(dad.id, son.id, 'biological_parent')

            // 1. Download CSV template
            const tplRes = await dataGet(
                new NextRequest(
                    `http://localhost:3000/api/local/lineages/${src.id}/data?format=csv_template`,
                ),
                { params: Promise.resolve({ id: String(src.id) }) },
            )
            expect(tplRes.status).toBe(200)
            expect(tplRes.headers.get('content-type')).toContain('text/csv')
            const tplText = await tplRes.text()
            expect(tplText).toContain('Họ')

            // 2. Export CSV, JSON, GEDCOM
            const csvRes = await dataGet(
                new NextRequest(`http://localhost:3000/api/local/lineages/${src.id}/data?format=csv`),
                { params: Promise.resolve({ id: String(src.id) }) },
            )
            expect(csvRes.status).toBe(200)
            const csvText = await csvRes.text()
            expect(csvText).toContain('Bình')

            const jsonRes = await dataGet(
                new NextRequest(`http://localhost:3000/api/local/lineages/${src.id}/data?format=json`),
                { params: Promise.resolve({ id: String(src.id) }) },
            )
            expect(jsonRes.status).toBe(200)
            const jsonText = await jsonRes.text()

            const gedRes = await dataGet(
                new NextRequest(`http://localhost:3000/api/local/lineages/${src.id}/data?format=gedcom`),
                { params: Promise.resolve({ id: String(src.id) }) },
            )
            expect(gedRes.status).toBe(200)
            const gedText = await gedRes.text()
            expect(gedText).toContain('0 HEAD')

            // 3. Preview CSV into an empty target lineage (must NOT insert rows)
            const target = await seedLineage('Họ Lê Nhập Đích')
            const previewRes = await dataPost(
                new NextRequest(`http://localhost:3000/api/local/lineages/${target.id}/data`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ format: 'csv', content: csvText, preview: true }),
                }),
                { params: Promise.resolve({ id: String(target.id) }) },
            )
            expect(previewRes.status).toBe(200)
            const previewData = (await previewRes.json()).data
            expect(previewData.persons_count).toBe(2)
            expect(previewData.relationships_count).toBe(1)
            expect((await personsLocalDal.listByLineage(target.id)).meta.total_entries).toBe(0)

            // 4. Import CSV into target
            const importCsvRes = await dataPost(
                new NextRequest(`http://localhost:3000/api/local/lineages/${target.id}/data`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ format: 'csv', content: csvText }),
                }),
                { params: Promise.resolve({ id: String(target.id) }) },
            )
            expect(importCsvRes.status).toBe(201)
            const csvImported = (await importCsvRes.json()).data
            expect(csvImported.persons_created).toBe(2)
            expect(csvImported.relationships_created).toBe(1)

            // 5. Replace with JSON backup
            const replaceJsonRes = await dataPost(
                new NextRequest(`http://localhost:3000/api/local/lineages/${target.id}/data`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ format: 'json', content: jsonText, mode: 'replace' }),
                }),
                { params: Promise.resolve({ id: String(target.id) }) },
            )
            expect(replaceJsonRes.status).toBe(201)
            expect((await personsLocalDal.listByLineage(target.id)).meta.total_entries).toBe(2)
            expect((await relationshipsLocalDal.listByLineage(target.id)).meta.total_entries).toBe(1)

            // 6. Replace with GEDCOM
            const replaceGedRes = await dataPost(
                new NextRequest(`http://localhost:3000/api/local/lineages/${target.id}/data`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ format: 'gedcom', content: gedText, mode: 'replace' }),
                }),
                { params: Promise.resolve({ id: String(target.id) }) },
            )
            expect(replaceGedRes.status).toBe(201)
            expect((await personsLocalDal.listByLineage(target.id)).meta.total_entries).toBe(2)
        })
    })
})
