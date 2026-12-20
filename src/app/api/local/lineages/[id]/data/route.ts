// GET / POST /api/local/lineages/:id/data — Export (csv, csv_template, json, gedcom) & Preview/Import (csv, json, gedcom)
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import { getDAL } from '@/lib/dal'
import { prisma } from '@/lib/db'
import { normalizeFlexibleDateInput } from '@/lib/dal/local/person-mapper'
import {
    exportVietnameseCsv,
    generateVietnameseCsvTemplate,
    parseVietnameseCsv,
} from '@/lib/genealogy/vietnamese-csv'
import { exportGedcom, parseGedcom } from '@/lib/genealogy/gedcom'
import { exportLineageJson, validateLineageJson } from '@/lib/genealogy/json-backup'
import type {
    ImportFlexibleDateInput,
    ImportPersonPayload,
    ImportRelationshipPayload,
} from '@/lib/genealogy/types'

type RouteParams = { params: Promise<{ id: string }> }

function toFlexibleDateJson(
    dateInput: ImportFlexibleDateInput | null | undefined,
    fallbackYear: number | null | undefined,
    dateType: 'birth' | 'death',
): string | null {
    if (dateInput) {
        const normalized = normalizeFlexibleDateInput(
            { ...dateInput, date_type: dateType },
            dateType,
        )
        return normalized ? JSON.stringify(normalized) : null
    }
    if (fallbackYear && Number.isFinite(fallbackYear)) {
        const normalized = normalizeFlexibleDateInput(
            {
                date_type: dateType,
                solar_year: fallbackYear,
                calendar_type: 'solar',
            },
            dateType,
        )
        return normalized ? JSON.stringify(normalized) : null
    }
    return null
}

function parseImportContent(
    format: string,
    content: unknown,
): {
    persons: ImportPersonPayload[]
    relationships: ImportRelationshipPayload[]
    warnings: string[]
    errors: string[]
} {
    if (format === 'csv') {
        const text = typeof content === 'string' ? content : ''
        if (!text.trim()) {
            return {
                persons: [],
                relationships: [],
                warnings: [],
                errors: ['Nội dung CSV trống'],
            }
        }
        const parsed = parseVietnameseCsv(text)
        return {
            persons: parsed.persons,
            relationships: parsed.relationships,
            warnings: parsed.warnings,
            errors: [],
        }
    }

    if (format === 'gedcom' || format === 'ged') {
        const text = typeof content === 'string' ? content : ''
        if (!text.trim()) {
            return {
                persons: [],
                relationships: [],
                warnings: [],
                errors: ['Nội dung GEDCOM trống'],
            }
        }
        const parsed = parseGedcom(text)
        return {
            persons: parsed.persons,
            relationships: parsed.relationships,
            warnings: [],
            errors: [],
        }
    }

    if (format === 'json') {
        const result = validateLineageJson(content)
        if (!result.valid || !result.payload) {
            return {
                persons: [],
                relationships: [],
                warnings: result.warnings,
                errors: result.errors.length > 0 ? result.errors : ['Dữ liệu JSON không hợp lệ'],
            }
        }
        return {
            persons: result.payload.persons,
            relationships: result.payload.relationships,
            warnings: [...result.warnings, ...(result.payload.warnings ?? [])],
            errors: [],
        }
    }

    return {
        persons: [],
        relationships: [],
        warnings: [],
        errors: [`Định dạng "${format}" không được hỗ trợ. Hỗ trợ: csv, json, gedcom`],
    }
}

export async function GET(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const lineageId = Number(id)
        const sp = req.nextUrl.searchParams
        const format = (sp.get('format') ?? sp.get('file_format') ?? 'json').toLowerCase()

        if (format === 'csv_template') {
            const template = generateVietnameseCsvTemplate()
            return new NextResponse(template, {
                status: 200,
                headers: {
                    'Content-Type': 'text/csv; charset=utf-8',
                    'Content-Disposition': 'attachment; filename="mau-nhap-gia-pha.csv"',
                },
            })
        }

        const dal = await getDAL()
        const [lineage, personsRes, relsRes] = await Promise.all([
            dal.lineages.get(lineageId),
            dal.persons.listByLineage(lineageId, { page: 1, per_page: 10000 }),
            dal.relationships.listByLineage(lineageId, { per_page: 10000 }),
        ])

        if (format === 'csv') {
            const csv = exportVietnameseCsv(personsRes.data, relsRes.data)
            return new NextResponse(csv, {
                status: 200,
                headers: {
                    'Content-Type': 'text/csv; charset=utf-8',
                    'Content-Disposition': `attachment; filename="gia-pha-${lineage.id}.csv"`,
                },
            })
        }

        if (format === 'gedcom' || format === 'ged') {
            const ged = exportGedcom(personsRes.data, relsRes.data, lineage.name)
            return new NextResponse(ged, {
                status: 200,
                headers: {
                    'Content-Type': 'text/plain; charset=utf-8',
                    'Content-Disposition': `attachment; filename="gia-pha-${lineage.id}.ged"`,
                },
            })
        }

        if (format === 'json') {
            const json = exportLineageJson(lineage, personsRes.data, relsRes.data)
            return new NextResponse(json, {
                status: 200,
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Content-Disposition': `attachment; filename="gia-pha-${lineage.id}.json"`,
                },
            })
        }

        return NextResponse.json(
            { error: `Định dạng xuất "${format}" không hỗ trợ. Dùng: csv, csv_template, json, gedcom` },
            { status: 400 },
        )
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const { id } = await params
        const lineageId = Number(id)
        const body = await req.json()

        const dal = await getDAL()
        await dal.lineages.get(lineageId)

        const format = String(body.format ?? body.file_format ?? '').toLowerCase()
        const preview = body.preview === true || body.preview === 'true'
        const mode: 'merge' | 'replace' = body.mode === 'replace' ? 'replace' : 'merge'

        const parsed = parseImportContent(format, body.content)
        if (parsed.errors.length > 0) {
            return NextResponse.json(
                {
                    success: false,
                    error: parsed.errors.join('; '),
                    errors: parsed.errors,
                    warnings: parsed.warnings,
                },
                { status: 422 },
            )
        }

        if (preview) {
            return NextResponse.json({
                success: true,
                data: {
                    persons_count: parsed.persons.length,
                    relationships_count: parsed.relationships.length,
                    warnings: parsed.warnings,
                    sample_persons: parsed.persons.slice(0, 20),
                },
            })
        }

        if (parsed.persons.length === 0) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Không tìm thấy thành viên nào hợp lệ để nhập',
                    errors: ['Không tìm thấy thành viên nào hợp lệ để nhập'],
                    warnings: parsed.warnings,
                },
                { status: 422 },
            )
        }

        const result = await prisma.$transaction(async (tx) => {
            if (mode === 'replace') {
                const existingPersons = await tx.person.findMany({
                    where: { lineageId },
                    select: { id: true },
                })
                const existingIds = existingPersons.map((p) => p.id)
                if (existingIds.length > 0) {
                    await tx.relationship.deleteMany({
                        where: {
                            OR: [
                                { fromId: { in: existingIds } },
                                { toId: { in: existingIds } },
                            ],
                        },
                    })
                    await tx.person.deleteMany({ where: { lineageId } })
                }
            }

            const tempIdToRealId = new Map<string, number>()
            let personsCreated = 0

            for (const p of parsed.persons) {
                const created = await tx.person.create({
                    data: {
                        lineageId,
                        ho: p.ho ?? null,
                        tenDem: p.ten_dem ?? null,
                        ten: p.ten || 'Không rõ',
                        tenThuongGoi: p.ten_thuong_goi ?? null,
                        tenHuy: p.ten_huy ?? null,
                        tenThuy: p.ten_thuy ?? null,
                        tenHieu: p.ten_hieu ?? null,
                        hanNomName: p.han_nom_name ?? null,
                        gender: p.gender ?? 'unknown',
                        isAlive: p.is_alive ?? true,
                        generationNumber: p.generation_number ?? null,
                        birthOrder: p.birth_order ?? 0,
                        phone: p.phone ?? null,
                        email: p.email ?? null,
                        address: p.address ?? null,
                        birthPlace: p.birth_place ?? null,
                        deathPlace: p.death_place ?? null,
                        burialPlace: p.burial_place ?? null,
                        burialLatitude: p.burial_latitude ?? null,
                        burialLongitude: p.burial_longitude ?? null,
                        biography: p.biography ?? null,
                        notes: p.notes ?? null,
                        birthDateJson: toFlexibleDateJson(p.birth_date, p.birth_year, 'birth'),
                        deathDateJson: toFlexibleDateJson(p.death_date, p.death_year, 'death'),
                    },
                })
                tempIdToRealId.set(p.tempId, created.id)
                if (p.id !== undefined) {
                    tempIdToRealId.set(String(p.id), created.id)
                }
                personsCreated += 1
            }

            const seenRels = new Set<string>()
            let relationshipsCreated = 0

            for (const rel of parsed.relationships) {
                const fromId = tempIdToRealId.get(rel.from_temp)
                const toId = tempIdToRealId.get(rel.to_temp)
                if (!fromId || !toId || fromId === toId) continue

                const key = `${fromId}:${toId}:${rel.type}`
                if (seenRels.has(key)) continue
                seenRels.add(key)

                await tx.relationship.create({
                    data: {
                        fromId,
                        toId,
                        relType: rel.type,
                        notes: rel.notes ?? null,
                    },
                })
                relationshipsCreated += 1
            }

            return {
                persons_created: personsCreated,
                relationships_created: relationshipsCreated,
            }
        })

        return NextResponse.json(
            {
                success: true,
                data: {
                    ...result,
                    warnings: parsed.warnings,
                },
            },
            { status: 201 },
        )
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ success: false, error: message }, { status: 500 })
    }
}
