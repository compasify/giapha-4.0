export interface TreeAppearance {
  backdrop_id?: string;
  tree_style?: Record<string, unknown>;
}

export interface AncestralHall {
  name?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  note?: string;
}

export interface LineageSettings extends Record<string, unknown> {
  tree_appearance?: TreeAppearance;
  ancestral_hall?: AncestralHall;
  display_mode?: string;
  hide_living_sensitive_info?: boolean;
  cau_duong_start_year?: number;
  merge_history?: Array<{
    merged_from: number[];
    merged_at: string;
    merged_by?: number | string;
    stats: {
      persons_merged: number;
      rels_merged: number;
      duplicates_resolved: number;
    };
  }>;
}

export interface Branch {
  id: number;
  lineage_id: number;
  name: string;
  code: string | null;
  description: string | null;
  founder_person_id: number | null;
  parent_id?: number | null;
  persons_count?: number;
  created_at: string;
  updated_at: string;
}

export interface BranchFormPayload {
  name: string;
  code?: string | null;
  description?: string | null;
  founder_person_id?: number | null;
}

export interface Lineage {
  id: number;
  name: string;
  description: string | null;
  origin_story: string | null;
  origin_location: string | null;
  slug: string;
  privacy_level: number;
  /** Share gate — independent of public listing */
  requires_access_code?: boolean;
  avatar: string | null;
  cover: string | null;
  members_count: number;
  persons_count: number;
  current_user_role?: 'viewer' | 'member' | 'editor' | 'chi_truong' | 'toc_truong' | null;
  pending_change_requests_count?: number;
  branches?: Array<{
    id: number;
    name: string;
    code?: string | null;
    parent_id?: number | null;
    founder_person_id?: number | null;
  }>;
  founder_name?: string | null;
  settings: LineageSettings;
  created_at: string;
  updated_at: string;
}

export interface LineageFormPayload {
  name: string;
  description?: string | null;
  origin_story?: string | null;
  origin_location?: string | null;
  privacy_level?: number;
  avatar?: string | null;
  cover?: string | null;
  settings?: Record<string, unknown>;
}

export interface CloneLineagePayload {
  name?: string;
  person_ids?: number[];
  include_relationships?: boolean;
  remove_from_source?: boolean;
}

export interface CloneLineageResult {
  lineage: Lineage;
  person_id_map: Record<number, number>;
}

export interface MergeLineagesPayload {
  source_ids: number[];
  target_id?: number;
  target_name?: string;
  person_mappings?: Record<string, string>;
  field_resolutions?: Record<string, Record<string, 'source' | 'target'>>;
  delete_sources?: boolean;
}

export interface MergeLineagesResult {
  lineage: Lineage;
  stats: {
    persons_merged: number;
    rels_merged: number;
    duplicates_resolved: number;
  };
  sources_deleted: boolean;
}
