'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { checkLineageConsistency } from '@/lib/genealogy/consistency-checker';
import type { ApiResponse } from '@/types/api';
import type { Person } from '@/types/person';
import type { Relationship } from '@/types/relationship';
import type {
  HealthAuditReport,
  HealthIssue,
  HealthSummary,
} from '@/types/genealogy';

export type LineageHealthIssue = HealthIssue;
export type LineageHealthSummary = HealthSummary;
export type LineageHealthReport = HealthAuditReport;

export interface RecalculateGenerationsPayload {
  only_missing?: boolean;
  updates?: Array<{ id: number; generation_number: number }>;
}

export interface RecalculateGenerationsData {
  updated_count: number;
  total_persons: number;
  inferred_generations: Record<string, number>;
}

export interface RecalculateGenerationsResponse {
  success?: boolean;
  data: RecalculateGenerationsData;
}

async function proxyFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/proxy${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error || `Lỗi ${res.status}`);
  }
  return res.json();
}

/**
 * Computes lineage data-health report client-side via `checkLineageConsistency`
 * using `/api/proxy/lineages/:id/persons` & `/relationships` so it works 100%
 * identically in offline local SQLite/Tauri mode and remote API mode.
 */
export function useLineageHealth(lineageId: number, enabled = true) {
  return useQuery<LineageHealthReport>({
    queryKey: ['lineage-health', lineageId],
    queryFn: async () => {
      const [personsRes, relsRes] = await Promise.all([
        proxyFetch<ApiResponse<Person[]>>(
          `/lineages/${lineageId}/persons?per_page=500`,
        ),
        proxyFetch<ApiResponse<Relationship[]>>(
          `/lineages/${lineageId}/relationships?per_page=500`,
        ),
      ]);

      const report = checkLineageConsistency(
        personsRes.data ?? [],
        relsRes.data ?? [],
      );

      const inferredAsStringKeys: Record<string, number> = {};
      for (const [k, v] of Object.entries(report.inferred_generations)) {
        inferredAsStringKeys[String(k)] = v;
      }

      return {
        summary: report.summary,
        inferred_generations: inferredAsStringKeys,
        issues: report.issues,
      };
    },
    enabled: enabled && lineageId > 0,
  });
}

/**
 * 1-click BFS generation recalculation via `POST /api/proxy/lineages/:id/recalculate_generations`.
 * Invalidates health, tree, persons, and lineage queries so UI refreshes immediately.
 */
export function useRecalculateGenerations(lineageId: number) {
  const queryClient = useQueryClient();

  return useMutation<
    RecalculateGenerationsResponse,
    Error,
    RecalculateGenerationsPayload
  >({
    mutationFn: (payload) =>
      proxyFetch<RecalculateGenerationsResponse>(
        `/lineages/${lineageId}/recalculate_generations`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lineage-health', lineageId] });
      queryClient.invalidateQueries({ queryKey: ['family-tree', lineageId] });
      queryClient.invalidateQueries({ queryKey: ['persons', lineageId] });
      queryClient.invalidateQueries({ queryKey: ['lineage', lineageId] });
      queryClient.invalidateQueries({ queryKey: ['lineages'] });
    },
  });
}
