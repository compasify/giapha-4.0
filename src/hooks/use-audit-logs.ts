import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuditLogsResponse, LineageAuditLog } from '@/types/portal';
import type { Person } from '@/types/person';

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

export interface RollbackResult {
  success: boolean;
  data: {
    person_id: number;
    person_name: string;
    person?: Person;
    audit_log?: LineageAuditLog;
  };
}

export function useAuditLogs(lineageId: number, limit = 100) {
  return useQuery<AuditLogsResponse>({
    queryKey: ['lineage-audit-logs', lineageId, limit],
    queryFn: () =>
      proxyFetch<{ data: AuditLogsResponse }>(
        `/lineages/${lineageId}/audit_logs?limit=${limit}`,
      ).then((res) => res.data),
    enabled: lineageId > 0,
  });
}

export function useRollbackAuditLog(lineageId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (logId: number) =>
      proxyFetch<RollbackResult>(`/lineages/${lineageId}/audit_logs/${logId}/rollback`, {
        method: 'POST',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lineage-audit-logs', lineageId] });
      qc.invalidateQueries({ queryKey: ['persons'] });
      qc.invalidateQueries({ queryKey: ['person'] });
      qc.invalidateQueries({ queryKey: ['family-tree', lineageId] });
      qc.invalidateQueries({ queryKey: ['lineage', lineageId] });
    },
  });
}
