import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Branch, BranchFormPayload } from '@/types/lineage';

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

export function useBranches(lineageId: number) {
  return useQuery<Branch[]>({
    queryKey: ['lineage-branches', lineageId],
    queryFn: () =>
      proxyFetch<{ data: Branch[] }>(`/lineages/${lineageId}/branches`).then((res) => res.data),
    enabled: lineageId > 0,
  });
}

export function useCreateBranch(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: BranchFormPayload) =>
      proxyFetch<{ success: boolean; data: Branch }>(`/lineages/${lineageId}/branches`, {
        method: 'POST',
        body: JSON.stringify({ branch: payload }),
      }).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-branches', lineageId] });
      qc.invalidateQueries({ queryKey: ['lineage', lineageId] });
    },
  });
}

export function useUpdateBranch(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<BranchFormPayload> }) =>
      proxyFetch<{ success: boolean; data: Branch }>(`/lineages/${lineageId}/branches/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ branch: payload }),
      }).then((res) => res.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-branches', lineageId] });
      qc.invalidateQueries({ queryKey: ['lineage', lineageId] });
    },
  });
}

export function useDeleteBranch(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (branchId: number) =>
      proxyFetch<void>(`/lineages/${lineageId}/branches/${branchId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-branches', lineageId] });
      qc.invalidateQueries({ queryKey: ['lineage', lineageId] });
      qc.invalidateQueries({ queryKey: ['persons'] });
    },
  });
}
