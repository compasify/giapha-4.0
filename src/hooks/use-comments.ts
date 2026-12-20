import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CommentCategory,
  PersonComment,
  PersonCommentsResponse,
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

export function usePersonComments(personId: number) {
  return useQuery<PersonCommentsResponse>({
    queryKey: ['person-comments', personId],
    queryFn: () =>
      proxyFetch<{ data: PersonCommentsResponse }>(`/persons/${personId}/comments`).then(
        (res) => res.data,
      ),
    enabled: personId > 0,
  });
}

export interface CreateCommentPayload {
  content: string;
  category?: CommentCategory;
  parent_id?: number | null;
  author_name?: string;
}

export function useCreatePersonComment(personId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCommentPayload) =>
      proxyFetch<{ success: boolean; data: PersonComment }>(`/persons/${personId}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          comment: {
            content: payload.content,
            body: payload.content,
            category: payload.category ?? 'discussion',
            parent_id: payload.parent_id ?? null,
            ...(payload.author_name ? { author_name: payload.author_name } : {}),
          },
        }),
      }).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['person-comments', personId] });
    },
  });
}

export function useUpdatePersonComment(personId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      commentId,
      is_resolved,
      content,
    }: {
      commentId: number;
      is_resolved?: boolean;
      content?: string;
    }) =>
      proxyFetch<{ success: boolean; data: PersonComment }>(
        `/persons/${personId}/comments/${commentId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            comment: {
              ...(is_resolved !== undefined
                ? { is_resolved, resolved: is_resolved }
                : {}),
              ...(content !== undefined ? { content, body: content } : {}),
            },
          }),
        },
      ).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['person-comments', personId] });
    },
  });
}

export function useDeletePersonComment(personId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (commentId: number) =>
      proxyFetch<{ success: boolean }>(`/persons/${personId}/comments/${commentId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['person-comments', personId] });
    },
  });
}
