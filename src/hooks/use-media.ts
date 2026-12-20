import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  GenealogyMedia,
  MediaLimitsMeta,
  MediaPrivacyLevel,
  MediaType,
  PersonMediaResponse,
} from '@/types/media';

export const MAX_AUDIO_MB = 25;
export const MAX_AUDIO_BYTES = MAX_AUDIO_MB * 1024 * 1024;
export const MAX_IMAGE_MB = 10;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;
export const MAX_RECORD_SECONDS = 300;
export const AUDIO_ACCEPT = 'audio/*,.mp3,.m4a,.webm,.ogg,.oga,.aac,.wav';

export const AUDIO_PRIVACY_META: Record<
  MediaPrivacyLevel,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  lineage_default: {
    label: 'Theo quyền gia phả',
    shortLabel: 'Theo gia phả',
    description: 'Ai xem được cây gia phả này đều xem/nghe được tư liệu.',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  members_only: {
    label: 'Chỉ thành viên dòng họ',
    shortLabel: 'Thành viên họ',
    description: 'Chỉ thành viên thuộc dòng họ mới xem/nghe được tư liệu này.',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  editors_only: {
    label: 'Chỉ quản trị & người tải',
    shortLabel: 'Riêng tư',
    description: 'Chỉ người tải lên, Tộc trưởng, Chi trưởng hoặc Biên tập viên truy cập được.',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
  },
};

export interface LineageMediaResponse {
  data: GenealogyMedia[];
  meta?: MediaLimitsMeta;
}

export function formatAudioDuration(seconds?: number | null): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes?: number | null): string | null {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace(/\.?0+$/, '')} MB`;
}

async function mediaFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const headers: Record<string, string> = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`/api/proxy${path}`, {
    ...init,
    headers: {
      ...headers,
      ...(init?.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error || body?.message || `Lỗi ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export function useLineageMedia(lineageId: number, mediaType?: MediaType) {
  const qs = mediaType ? `?media_type=${mediaType}` : '';
  return useQuery<LineageMediaResponse>({
    queryKey: ['lineage-media', lineageId, mediaType ?? 'all'],
    queryFn: () => mediaFetch<LineageMediaResponse>(`/lineages/${lineageId}/media${qs}`),
    enabled: lineageId > 0,
  });
}

export function usePersonMedia(personId: number, mediaType?: MediaType) {
  const qs = mediaType ? `?media_type=${mediaType}` : '';
  return useQuery<PersonMediaResponse>({
    queryKey: ['person-media', personId, mediaType ?? 'all'],
    queryFn: () =>
      mediaFetch<{ data: PersonMediaResponse }>(`/persons/${personId}/media${qs}`).then(
        (res) => res.data,
      ),
    enabled: personId > 0,
  });
}

export function useUploadMedia() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) =>
      mediaFetch<{ success: boolean; data: GenealogyMedia }>('/media', {
        method: 'POST',
        body: formData,
      }).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['person-media'] });
      qc.invalidateQueries({ queryKey: ['lineage-media'] });
    },
  });
}

export function useUpdateMedia() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      id: number;
      title?: string;
      description?: string;
      caption?: string;
      speaker_name?: string;
      recorded_at?: string | null;
      transcript?: string;
      privacy_level?: MediaPrivacyLevel;
    }) => {
      const { id, ...medium } = payload;
      return mediaFetch<{ success: boolean; data: GenealogyMedia }>(`/media/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ medium }),
      }).then((res) => res.data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['person-media'] });
      qc.invalidateQueries({ queryKey: ['lineage-media'] });
    },
  });
}

export function useDeleteMedia() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      mediaFetch<{ success: boolean }>(`/media/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['person-media'] });
      qc.invalidateQueries({ queryKey: ['lineage-media'] });
    },
  });
}

export const useUploadGenealogyMedia = useUploadMedia;
export const useUpdateGenealogyMedia = useUpdateMedia;
export const useDeleteGenealogyMedia = useDeleteMedia;
