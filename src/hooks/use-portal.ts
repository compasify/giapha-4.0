import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AnnouncementCategory,
  AnnouncementsResponse,
  FundEntriesResponse,
  FundEntry,
  FundEntryCategory,
  FundEntryType,
  LineageAnnouncement,
} from '@/types/portal';

async function proxyFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/proxy${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error || body?.message || `Lỗi ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface FundEntryPayload {
  entry_type: FundEntryType;
  category: FundEntryCategory;
  amount: number;
  entry_date: string;
  contributor_name?: string | null;
  description?: string | null;
  note?: string | null;
  receipt_ref?: string | null;
}

export function useFundEntries(lineageId: number) {
  return useQuery<FundEntriesResponse>({
    queryKey: ['lineage-fund-entries', lineageId],
    queryFn: () =>
      proxyFetch<{ data: FundEntriesResponse }>(`/lineages/${lineageId}/fund_entries`).then(
        (res) => res.data,
      ),
    enabled: lineageId > 0,
  });
}

export function useCreateFundEntry(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: FundEntryPayload) =>
      proxyFetch<{ success: boolean; data: FundEntry }>(`/lineages/${lineageId}/fund_entries`, {
        method: 'POST',
        body: JSON.stringify({
          fund_entry: {
            ...payload,
            description: payload.description ?? payload.note ?? null,
            note: payload.note ?? payload.description ?? null,
          },
        }),
      }).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-fund-entries', lineageId] });
    },
  });
}

export function useUpdateFundEntry(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<FundEntryPayload> }) =>
      proxyFetch<{ success: boolean; data: FundEntry }>(
        `/lineages/${lineageId}/fund_entries/${id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            fund_entry: {
              ...payload,
              ...(payload.description !== undefined || payload.note !== undefined
                ? {
                    description: payload.description ?? payload.note ?? null,
                    note: payload.note ?? payload.description ?? null,
                  }
                : {}),
            },
          }),
        },
      ).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-fund-entries', lineageId] });
    },
  });
}

export function useDeleteFundEntry(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entryId: number) =>
      proxyFetch<{ success: boolean }>(`/lineages/${lineageId}/fund_entries/${entryId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-fund-entries', lineageId] });
    },
  });
}

export interface AnnouncementPayload {
  title: string;
  content: string;
  category: AnnouncementCategory;
  is_pinned?: boolean;
  author_name?: string | null;
}

export function useAnnouncements(lineageId: number) {
  return useQuery<AnnouncementsResponse>({
    queryKey: ['lineage-announcements', lineageId],
    queryFn: () =>
      proxyFetch<{ data: AnnouncementsResponse }>(`/lineages/${lineageId}/announcements`).then(
        (res) => res.data,
      ),
    enabled: lineageId > 0,
  });
}

export function useCreateAnnouncement(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: AnnouncementPayload) =>
      proxyFetch<{ success: boolean; data: LineageAnnouncement }>(
        `/lineages/${lineageId}/announcements`,
        {
          method: 'POST',
          body: JSON.stringify({
            announcement: {
              title: payload.title,
              content: payload.content,
              body: payload.content,
              category: payload.category,
              is_pinned: Boolean(payload.is_pinned),
              pinned: Boolean(payload.is_pinned),
              ...(payload.author_name ? { author_name: payload.author_name } : {}),
            },
          }),
        },
      ).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-announcements', lineageId] });
    },
  });
}

export function useUpdateAnnouncement(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<AnnouncementPayload> }) =>
      proxyFetch<{ success: boolean; data: LineageAnnouncement }>(
        `/lineages/${lineageId}/announcements/${id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            announcement: {
              ...(payload.title !== undefined ? { title: payload.title } : {}),
              ...(payload.content !== undefined
                ? { content: payload.content, body: payload.content }
                : {}),
              ...(payload.category !== undefined ? { category: payload.category } : {}),
              ...(payload.is_pinned !== undefined
                ? { is_pinned: payload.is_pinned, pinned: payload.is_pinned }
                : {}),
              ...(payload.author_name !== undefined
                ? { author_name: payload.author_name }
                : {}),
            },
          }),
        },
      ).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-announcements', lineageId] });
    },
  });
}

export function useDeleteAnnouncement(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (announcementId: number) =>
      proxyFetch<{ success: boolean }>(`/lineages/${lineageId}/announcements/${announcementId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-announcements', lineageId] });
    },
  });
}
