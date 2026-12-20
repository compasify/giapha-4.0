// Data Access Layer — interface contract cho cả 2 mode (local và api)
import type { Person, FlexibleDateInput } from '@/types/person'
import type {
    Lineage,
    LineageFormPayload,
    Branch,
    BranchFormPayload,
    CloneLineagePayload,
    CloneLineageResult,
    MergeLineagesPayload,
    MergeLineagesResult,
} from '@/types/lineage'
import type { Relationship, RelationshipType } from '@/types/relationship'
import type { GenealogyEvent, GenealogyEventSummary, EventType } from '@/types/event'
import type { PaginationMeta } from '@/types/api'
import type {
    GenealogyMedia,
    MediaPrivacyLevel,
    MediaType,
    MediableType,
} from '@/types/media'
import type {
    FundEntry,
    FundEntryCategory,
    FundEntryType,
    FundEntriesResponse,
    LineageAnnouncement,
    AnnouncementCategory,
    PersonComment,
    CommentCategory,
    LineageAuditLog,
    AuditEntityType,
    AuditAction,
} from '@/types/portal'

// Pagination wrapper — giống Rails response shape
export interface PaginatedResult<T> {
    data: T[]
    meta: PaginationMeta
}

// Query params cho persons
export interface PersonsQueryParams {
    lineageId: number
    name?: string
    gender?: string
    branch_id?: number
    page?: number
    per_page?: number
}

// Payload tạo/sửa Person — subset của PersonFormValues sau khi parse
export interface PersonWritePayload {
    ho?: string | null
    ten_dem?: string | null
    ten?: string
    gender?: string
    branch_id?: number | null
    generation_number?: number | null
    ten_thuong_goi?: string | null
    ten_huy?: string | null
    ten_thuy?: string | null
    ten_hieu?: string | null
    han_nom_name?: string | null
    is_alive?: boolean
    avatar?: string | null
    cover_photo?: string | null
    birth_order?: number | null
    privacy_level?: number | null
    birth_place?: string | null
    death_place?: string | null
    burial_place?: string | null
    burial_latitude?: number | null
    burial_longitude?: number | null
    biography?: string | null
    notes?: string | null
    address?: string | null
    phone?: string | null
    email?: string | null
    birth_date_attributes?: FlexibleDateInput | null
    death_date_attributes?: FlexibleDateInput | null
    flexible_dates_attributes?: FlexibleDateInput[] | null
}

// Query params cho events
export interface EventsQueryParams {
    lineageId: number
    page?: number
    per_page?: number
}

// Payload tạo/sửa Event
export interface EventWritePayload {
    title: string
    event_type: EventType
    event_subtype?: string | null
    description?: string | null
    notes?: string | null
    location?: string | null
    is_recurring?: boolean
    recurrence_type?: string | null
    reminder_enabled?: boolean
    reminder_days_before?: number | null
    privacy_level?: number | null
    participant_ids?: number[]
    participants?: Array<{ person_id: number; role?: string | null }>
    flexible_dates_attributes?: FlexibleDateInput[]
    flexible_dates?: FlexibleDateInput[]
}

// Payload tạo relationship
export interface RelationshipWritePayload {
    from_person_id: number
    to_person_id: number
    relationship_type: RelationshipType
    notes?: string | null
}

export interface RecalculateGenerationsPayload {
    updates?: Array<{ id: number; generation_number: number }>
    only_missing?: boolean
}

export interface RecalculateGenerationsResult {
    updated_count: number
    total_persons: number
    inferred_generations: Record<number, number>
}

export interface MediaCreatePayload {
    lineage_id: number
    mediable_type: MediableType
    mediable_id: number
    media_type: MediaType
    title?: string | null
    description?: string | null
    caption?: string | null
    file_path: string
    original_filename?: string | null
    mime_type: string
    file_size_bytes: number
    duration_seconds?: number | null
    privacy_level?: MediaPrivacyLevel
    speaker_name?: string | null
    recorded_at?: string | null
    transcript?: string | null
    metadata?: Record<string, unknown>
}

export interface MediaUpdatePayload {
    title?: string | null
    description?: string | null
    caption?: string | null
    privacy_level?: MediaPrivacyLevel
    speaker_name?: string | null
    recorded_at?: string | null
    transcript?: string | null
    duration_seconds?: number | null
    metadata?: Record<string, unknown>
}

export interface FundEntryWritePayload {
    entry_type: FundEntryType
    category?: FundEntryCategory
    amount: number
    entry_date?: string
    contributor_name?: string | null
    description?: string | null
    note?: string | null
    receipt_ref?: string | null
}

export interface AnnouncementWritePayload {
    title: string
    content?: string
    body?: string
    category?: AnnouncementCategory
    is_pinned?: boolean
    pinned?: boolean
    author_name?: string | null
    published_at?: string
}

export interface CommentWritePayload {
    parent_id?: number | null
    category?: CommentCategory
    author_name?: string | null
    content?: string
    body?: string
}

export interface CommentUpdatePayload {
    content?: string
    body?: string
    is_resolved?: boolean
    resolved?: boolean
    category?: CommentCategory
}

export interface AuditLogRecordPayload {
    lineage_id: number
    entity_type: AuditEntityType
    entity_id: number
    action: AuditAction
    actor_name?: string | null
    before_snapshot?: Record<string, unknown> | null
    after_snapshot?: Record<string, unknown> | null
    summary?: string | null
}

export interface RollbackResult {
    person: Person
    person_id: number
    person_name: string
    audit_log: LineageAuditLog
}

// Sub-interfaces cho từng entity
export interface LineageDAL {
    list(): Promise<Lineage[]>
    get(id: number): Promise<Lineage>
    create(payload: LineageFormPayload): Promise<Lineage>
    update(id: number, payload: Partial<LineageFormPayload>): Promise<Lineage>
    delete(id: number): Promise<void>
    setAccessCode(id: number, accessCode: string): Promise<{ requires_access_code: boolean }>
    clearAccessCode(id: number): Promise<{ requires_access_code: boolean }>
    verifyAccessCode(id: number, accessCode: string): Promise<{ verified: boolean }>
    clone(id: number, payload?: CloneLineagePayload): Promise<CloneLineageResult>
    merge(payload: MergeLineagesPayload): Promise<MergeLineagesResult>
    recalculateGenerations(
        id: number,
        payload?: RecalculateGenerationsPayload
    ): Promise<RecalculateGenerationsResult>
}

export interface PersonDAL {
    list(params: PersonsQueryParams): Promise<PaginatedResult<Person>>
    get(id: number): Promise<Person>
    listByLineage(
        lineageId: number,
        params?: Omit<PersonsQueryParams, 'lineageId'>
    ): Promise<PaginatedResult<Person>>
    create(lineageId: number, payload: PersonWritePayload & { ten: string }): Promise<Person>
    update(id: number, payload: PersonWritePayload): Promise<Person>
    delete(id: number): Promise<void>
}

export interface RelationshipDAL {
    listByLineage(
        lineageId: number,
        params?: { per_page?: number }
    ): Promise<PaginatedResult<Relationship>>
    listByPerson(personId: number): Promise<Relationship[]>
    create(payload: RelationshipWritePayload): Promise<Relationship>
    delete(id: number): Promise<void>
}

export interface EventDAL {
    list(params: EventsQueryParams): Promise<PaginatedResult<GenealogyEventSummary>>
    get(id: number): Promise<GenealogyEvent>
    create(lineageId: number, payload: EventWritePayload): Promise<GenealogyEvent>
    update(id: number, payload: Partial<EventWritePayload>): Promise<GenealogyEvent>
    delete(id: number): Promise<void>
}

export interface BranchDAL {
    listByLineage(lineageId: number): Promise<Branch[]>
    get(id: number): Promise<Branch>
    create(lineageId: number, payload: BranchFormPayload): Promise<Branch>
    update(id: number, payload: Partial<BranchFormPayload>): Promise<Branch>
    delete(id: number): Promise<void>
}

export interface MediaDAL {
    listByLineage(lineageId: number, params?: { media_type?: MediaType }): Promise<GenealogyMedia[]>
    listByPerson(personId: number, params?: { media_type?: MediaType }): Promise<GenealogyMedia[]>
    get(id: number): Promise<GenealogyMedia>
    create(payload: MediaCreatePayload): Promise<GenealogyMedia>
    update(id: number, payload: MediaUpdatePayload): Promise<GenealogyMedia>
    delete(id: number): Promise<void>
}

export interface FundEntryDAL {
    listByLineage(lineageId: number): Promise<FundEntriesResponse>
    get(id: number): Promise<FundEntry>
    create(lineageId: number, payload: FundEntryWritePayload): Promise<FundEntry>
    update(id: number, payload: Partial<FundEntryWritePayload>): Promise<FundEntry>
    delete(id: number): Promise<void>
}

export interface AnnouncementDAL {
    listByLineage(lineageId: number): Promise<LineageAnnouncement[]>
    get(id: number): Promise<LineageAnnouncement>
    create(lineageId: number, payload: AnnouncementWritePayload): Promise<LineageAnnouncement>
    update(id: number, payload: Partial<AnnouncementWritePayload>): Promise<LineageAnnouncement>
    delete(id: number): Promise<void>
}

export interface CommentDAL {
    listByPerson(personId: number): Promise<PersonComment[]>
    get(id: number): Promise<PersonComment>
    create(personId: number, payload: CommentWritePayload): Promise<PersonComment>
    update(id: number, payload: CommentUpdatePayload): Promise<PersonComment>
    delete(id: number): Promise<void>
}

export interface AuditLogDAL {
    listByLineage(lineageId: number, params?: { limit?: number }): Promise<LineageAuditLog[]>
    get(id: number): Promise<LineageAuditLog>
    record(payload: AuditLogRecordPayload): Promise<LineageAuditLog>
    rollback(lineageId: number, auditLogId: number): Promise<RollbackResult>
}

// Master interface kết hợp tất cả entity DALs
export interface DALInterface {
    lineages: LineageDAL
    persons: PersonDAL
    relationships: RelationshipDAL
    events: EventDAL
    branches: BranchDAL
    media: MediaDAL
    fundEntries: FundEntryDAL
    announcements: AnnouncementDAL
    comments: CommentDAL
    auditLogs: AuditLogDAL
}
