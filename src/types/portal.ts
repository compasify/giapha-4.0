export type FundEntryType = 'income' | 'expense';
export type FundEntryCategory = 'cong_duc' | 'khuyen_hoc' | 'tu_duong' | 'gio_chap' | 'khac';

export interface FundEntry {
  id: number;
  lineage_id: number;
  entry_type: FundEntryType;
  category: FundEntryCategory;
  amount: number;
  entry_date: string;
  contributor_name: string | null;
  description: string | null;
  /** Alias for description — matches Rails API serializer */
  note: string | null;
  receipt_ref: string | null;
  recorded_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface FundSummary {
  total_income: number;
  total_expense: number;
  balance: number;
  entries_count: number;
}

export interface HonorRollEntry {
  contributor_name: string;
  total_amount: number;
}

export interface FundEntriesResponse {
  can_manage: boolean;
  summary: FundSummary;
  honor_roll: HonorRollEntry[];
  entries: FundEntry[];
}

export type AnnouncementCategory = 'hop_ho' | 'tin_vui' | 'cao_pho' | 'thong_bao';

export interface LineageAnnouncement {
  id: number;
  lineage_id: number;
  title: string;
  content: string;
  /** Alias for content — matches Rails API serializer */
  body: string;
  category: AnnouncementCategory;
  is_pinned: boolean;
  /** Alias for is_pinned — matches Rails API serializer */
  pinned: boolean;
  author_name: string | null;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface AnnouncementsResponse {
  can_manage: boolean;
  announcements: LineageAnnouncement[];
}

export type CommentCategory = 'discussion' | 'correction';

export interface PersonComment {
  id: number;
  lineage_id: number;
  person_id: number;
  parent_id: number | null;
  category: CommentCategory;
  author_name: string | null;
  content: string;
  /** Alias for content — matches Rails API serializer */
  body: string;
  is_resolved: boolean;
  /** Alias for is_resolved — matches Rails API serializer */
  resolved: boolean;
  resolved_at: string | null;
  can_delete?: boolean;
  can_resolve?: boolean;
  created_at: string;
  updated_at: string;
}

export interface PersonCommentsResponse {
  person_id: number;
  lineage_id: number;
  can_comment: boolean;
  can_moderate: boolean;
  comments: PersonComment[];
}

export type AuditEntityType = 'Person' | 'Relationship' | 'Lineage' | 'Event';
export type AuditAction = 'create' | 'update' | 'delete' | 'rollback';

export interface LineageAuditLog {
  id: number;
  lineage_id: number;
  entity_type: AuditEntityType;
  entity_id: number;
  /** Alias for entity_type — matches Rails API serializer */
  auditable_type: AuditEntityType;
  /** Alias for entity_id — matches Rails API serializer */
  auditable_id: number;
  action: AuditAction;
  actor_name: string | null;
  /** Alias for actor_name — matches Rails API serializer */
  user_name: string | null;
  before_snapshot: Record<string, unknown> | null;
  after_snapshot: Record<string, unknown> | null;
  summary: string | null;
  rollbackable: boolean;
  rolled_back_at: string | null;
  created_at: string;
}

export interface AuditLogsResponse {
  can_rollback: boolean;
  audit_logs: LineageAuditLog[];
}
