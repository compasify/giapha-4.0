export type MediaType = 'image' | 'audio';
export type MediableType = 'Lineage' | 'Person' | 'Event' | 'GenealogyEvent';
export type MediaPrivacyLevel = 'lineage_default' | 'members_only' | 'editors_only';

export interface GenealogyMedia {
  id: number;
  lineage_id: number;
  mediable_type: MediableType;
  mediable_id: number;
  media_type: MediaType;
  title: string | null;
  description: string | null;
  /** Alias for description — matches Rails API serializer */
  caption: string | null;
  file_path: string;
  file_url: string;
  original_filename: string | null;
  mime_type: string;
  file_size_bytes: number;
  duration_seconds: number | null;
  privacy_level: MediaPrivacyLevel;
  speaker_name: string | null;
  recorded_at: string | null;
  transcript: string | null;
  metadata: Record<string, unknown>;
  uploaded_by_name?: string | null;
  can_manage?: boolean;
  created_at: string;
  updated_at: string;
}

export interface MediaLimitsMeta {
  can_upload: boolean;
  hidden_count: number;
  max_audio_mb: number;
  max_image_mb: number;
  max_record_seconds: number;
}

export interface PersonMediaResponse {
  person_id: number;
  lineage_id: number;
  can_upload: boolean;
  hidden_count: number;
  max_audio_mb: number;
  max_image_mb: number;
  max_record_seconds: number;
  items: GenealogyMedia[];
}
