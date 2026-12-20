// Local DAL implementation cho Event — persist flexible_dates & EventParticipant join rows
import { prisma } from '@/lib/db'
import type {
    GenealogyEvent,
    GenealogyEventSummary,
    EventFlexibleDate,
    EventParticipant,
} from '@/types/event'
import type { FlexibleDateInput } from '@/types/person'
import type { EventDAL, EventWritePayload } from '../types'
import { buildFlexibleDateDisplayString, formatPersonFullName } from './person-mapper'

const DEFAULT_PER_PAGE = 20

function buildPaginationMeta(total: number, page: number, perPage: number) {
    return {
        total_entries: total,
        current_page: page,
        per_page: perPage,
        total_pages: Math.ceil(total / perPage),
    }
}

function normalizeEventFlexibleDates(
    inputs: FlexibleDateInput[] | undefined,
): EventFlexibleDate[] {
    if (!Array.isArray(inputs)) return []
    const result: EventFlexibleDate[] = []
    inputs.forEach((raw, idx) => {
        if (!raw || typeof raw !== 'object') return
        if (raw._destroy === true || raw._destroy === 'true') return
        result.push({
            id: typeof raw.id === 'number' ? raw.id : idx + 1,
            date_type: raw.date_type ?? 'event',
            solar_year: raw.solar_year ?? raw.year ?? null,
            solar_month: raw.solar_month ?? raw.month ?? null,
            solar_day: raw.solar_day ?? raw.day ?? null,
            lunar_year: raw.lunar_year ?? null,
            lunar_month: raw.lunar_month ?? null,
            lunar_day: raw.lunar_day ?? null,
            lunar_leap_month: raw.lunar_leap_month ?? false,
            date_precision:
                raw.date_precision !== undefined && raw.date_precision !== null
                    ? String(raw.date_precision)
                    : 'exact',
            date_qualifier: raw.date_qualifier ?? 'exact',
            calendar_type: raw.calendar_type ?? 'solar',
            display_string: buildFlexibleDateDisplayString(raw) || null,
        })
    })
    return result
}

function parseEventFlexibleDates(raw: string | null | undefined): EventFlexibleDate[] {
    if (!raw) return []
    try {
        const parsed = JSON.parse(raw)
        return Array.isArray(parsed) ? (parsed as EventFlexibleDate[]) : []
    } catch {
        return []
    }
}

function extractParticipantsInput(
    payload: Partial<EventWritePayload>,
): Array<{ personId: number; role: string | null }> | undefined {
    if (Array.isArray(payload.participants)) {
        const seen = new Set<number>()
        const list: Array<{ personId: number; role: string | null }> = []
        for (const p of payload.participants) {
            const pid = Number(p.person_id)
            if (!Number.isInteger(pid) || pid <= 0 || seen.has(pid)) continue
            seen.add(pid)
            list.push({ personId: pid, role: p.role ?? null })
        }
        return list
    }
    if (Array.isArray(payload.participant_ids)) {
        const unique = Array.from(
            new Set(payload.participant_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0)),
        )
        return unique.map((personId) => ({ personId, role: null }))
    }
    return undefined
}

const PARTICIPANT_PERSON_SELECT = {
    id: true,
    ho: true,
    tenDem: true,
    ten: true,
    gender: true,
    isAlive: true,
    avatar: true,
    generationNumber: true,
} as const

// Map Prisma Event record → GenealogyEventSummary (dùng trong list)
function mapEventSummary(record: {
    id: number
    title: string | null
    eventType: string
    description: string | null
    location: string | null
    isRecurring: boolean
    flexibleDatesJson: string | null
    createdAt: Date
    _count?: { participants: number }
}): GenealogyEventSummary {
    return {
        id: record.id,
        title: record.title,
        event_type: record.eventType as GenealogyEvent['event_type'],
        description: record.description,
        location: record.location,
        is_recurring: record.isRecurring,
        participants_count: record._count?.participants ?? 0,
        flexible_dates: parseEventFlexibleDates(record.flexibleDatesJson),
        created_at: record.createdAt.toISOString(),
    }
}

// Map Prisma Event record → GenealogyEvent (full detail)
function mapEventFull(record: {
    id: number
    lineageId: number
    title: string | null
    eventType: string
    eventSubtype: string | null
    description: string | null
    notes: string | null
    location: string | null
    isRecurring: boolean
    recurrenceType: string | null
    reminderEnabled: boolean
    reminderDaysBefore: number | null
    privacyLevel: number | null
    flexibleDatesJson: string | null
    createdAt: Date
    updatedAt: Date
    participants?: Array<{
        person: {
            id: number
            ho: string | null
            tenDem: string | null
            ten: string
            gender: string | null
            isAlive: boolean
            avatar: string | null
            generationNumber: number | null
        }
    }>
}): GenealogyEvent {
    const participants: EventParticipant[] = (record.participants ?? []).map((ep) => ({
        id: ep.person.id,
        full_name: formatPersonFullName(ep.person),
        ho: ep.person.ho,
        ten_dem: ep.person.tenDem,
        ten: ep.person.ten,
        gender: ep.person.gender ?? 'unknown',
        is_alive: ep.person.isAlive,
        avatar: ep.person.avatar,
        generation_number: ep.person.generationNumber,
    }))

    return {
        id: record.id,
        title: record.title,
        event_type: record.eventType as GenealogyEvent['event_type'],
        event_subtype: record.eventSubtype,
        description: record.description,
        notes: record.notes,
        location: record.location,
        is_recurring: record.isRecurring,
        recurrence_type: record.recurrenceType,
        reminder_enabled: record.reminderEnabled,
        reminder_days_before: record.reminderDaysBefore,
        privacy_level: record.privacyLevel,
        lineage_id: record.lineageId,
        created_at: record.createdAt.toISOString(),
        updated_at: record.updatedAt.toISOString(),
        participants,
        flexible_dates: parseEventFlexibleDates(record.flexibleDatesJson),
    }
}

const EVENT_FULL_INCLUDE = {
    participants: {
        include: {
            person: { select: PARTICIPANT_PERSON_SELECT },
        },
        orderBy: { id: 'asc' as const },
    },
}

export const eventsLocalDal: EventDAL = {
    async list(params) {
        const page = params.page ?? 1
        const perPage = params.per_page ?? DEFAULT_PER_PAGE
        const skip = (page - 1) * perPage

        const where = { lineageId: params.lineageId }

        const [records, total] = await Promise.all([
            prisma.event.findMany({
                where,
                skip,
                take: perPage,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    title: true,
                    eventType: true,
                    description: true,
                    location: true,
                    isRecurring: true,
                    flexibleDatesJson: true,
                    createdAt: true,
                    _count: { select: { participants: true } },
                },
            }),
            prisma.event.count({ where }),
        ])

        return {
            data: records.map(mapEventSummary),
            meta: buildPaginationMeta(total, page, perPage),
        }
    },

    async get(id) {
        const record = await prisma.event.findUniqueOrThrow({
            where: { id },
            include: EVENT_FULL_INCLUDE,
        })
        return mapEventFull(record)
    },

    async create(lineageId, payload) {
        const flexInputs = payload.flexible_dates_attributes ?? payload.flexible_dates
        const flexDatesJson = flexInputs
            ? JSON.stringify(normalizeEventFlexibleDates(flexInputs))
            : null
        const participantsInput = extractParticipantsInput(payload)

        const record = await prisma.event.create({
            data: {
                lineageId,
                title: payload.title,
                eventType: payload.event_type,
                eventSubtype: payload.event_subtype ?? null,
                description: payload.description ?? null,
                notes: payload.notes ?? null,
                location: payload.location ?? null,
                isRecurring: payload.is_recurring ?? false,
                recurrenceType: payload.recurrence_type ?? null,
                reminderEnabled: payload.reminder_enabled ?? false,
                reminderDaysBefore: payload.reminder_days_before ?? null,
                privacyLevel: payload.privacy_level ?? null,
                flexibleDatesJson: flexDatesJson,
                ...(participantsInput && participantsInput.length > 0
                    ? {
                          participants: {
                              create: participantsInput.map((p) => ({
                                  personId: p.personId,
                                  role: p.role,
                              })),
                          },
                      }
                    : {}),
            },
            include: EVENT_FULL_INCLUDE,
        })
        return mapEventFull(record)
    },

    async update(id, payload) {
        const flexInputs = payload.flexible_dates_attributes ?? payload.flexible_dates
        const hasFlexDates = flexInputs !== undefined
        const participantsInput = extractParticipantsInput(payload)

        const record = await prisma.$transaction(async (tx) => {
            if (participantsInput !== undefined) {
                await tx.eventParticipant.deleteMany({ where: { eventId: id } })
                if (participantsInput.length > 0) {
                    await tx.eventParticipant.createMany({
                        data: participantsInput.map((p) => ({
                            eventId: id,
                            personId: p.personId,
                            role: p.role,
                        })),
                    })
                }
            }

            return tx.event.update({
                where: { id },
                data: {
                    ...(payload.title !== undefined && { title: payload.title }),
                    ...(payload.event_type !== undefined && { eventType: payload.event_type }),
                    ...(payload.event_subtype !== undefined && {
                        eventSubtype: payload.event_subtype,
                    }),
                    ...(payload.description !== undefined && { description: payload.description }),
                    ...(payload.notes !== undefined && { notes: payload.notes }),
                    ...(payload.location !== undefined && { location: payload.location }),
                    ...(payload.is_recurring !== undefined && {
                        isRecurring: payload.is_recurring,
                    }),
                    ...(payload.recurrence_type !== undefined && {
                        recurrenceType: payload.recurrence_type,
                    }),
                    ...(payload.reminder_enabled !== undefined && {
                        reminderEnabled: payload.reminder_enabled,
                    }),
                    ...(payload.reminder_days_before !== undefined && {
                        reminderDaysBefore: payload.reminder_days_before,
                    }),
                    ...(payload.privacy_level !== undefined && {
                        privacyLevel: payload.privacy_level,
                    }),
                    ...(hasFlexDates && {
                        flexibleDatesJson: JSON.stringify(normalizeEventFlexibleDates(flexInputs)),
                    }),
                },
                include: EVENT_FULL_INCLUDE,
            })
        })
        return mapEventFull(record)
    },

    async delete(id) {
        await prisma.event.delete({ where: { id } })
    },
}
