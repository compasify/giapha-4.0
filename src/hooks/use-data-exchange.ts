import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  downloadTextFile,
  exportGedcom,
  parseGedcom,
  type GedcomImportPayload,
} from '@/lib/genealogy/gedcom';
import {
  exportVietnameseCsv,
  generateVietnameseCsvTemplate,
  parseVietnameseCsv,
  type VietnameseCsvParseResult,
} from '@/lib/genealogy/vietnamese-csv';
import {
  exportLineageJson,
  validateLineageJson,
  type JsonValidationResult,
} from '@/lib/genealogy/json-backup';
import type { ApiResponse } from '@/types/api';
import type { Lineage } from '@/types/lineage';
import type { Person } from '@/types/person';
import type { Relationship } from '@/types/relationship';

const PROXY = '/api/proxy';

async function proxyFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${PROXY}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      (Array.isArray(body?.errors) && body.errors.join(', ')) ||
      body?.error ||
      `Lỗi ${res.status}`;
    throw new Error(errMsg);
  }
  return body as T;
}

export function useLineagePersonsAll(lineageId: number) {
  return useQuery<Person[]>({
    queryKey: ['persons', lineageId, 'all'],
    queryFn: () =>
      proxyFetch<ApiResponse<Person[]>>(`/lineages/${lineageId}/persons?per_page=1000`).then(
        (res) => res.data ?? [],
      ),
    enabled: lineageId > 0,
  });
}

export function useLineageRelationshipsAll(lineageId: number) {
  return useQuery<Relationship[]>({
    queryKey: ['relationships', lineageId, 'all'],
    queryFn: () =>
      proxyFetch<ApiResponse<Relationship[]>>(
        `/lineages/${lineageId}/relationships?per_page=1000`,
      ).then((res) => res.data ?? []),
    enabled: lineageId > 0,
  });
}

export type DataImportFormat = 'csv' | 'gedcom' | 'json';
export type DataImportMode = 'merge' | 'replace';

export interface DataImportResponse {
  success: boolean;
  data?: {
    persons_created: number;
    relationships_created: number;
    warnings?: string[];
  };
  errors?: string[];
}

export function useImportLineageData(lineageId: number) {
  const queryClient = useQueryClient();

  return useMutation<
    DataImportResponse,
    Error,
    { format: DataImportFormat; content: string | unknown; mode?: DataImportMode }
  >({
    mutationFn: async ({ format, content, mode = 'merge' }) => {
      return proxyFetch<DataImportResponse>(`/lineages/${lineageId}/data`, {
        method: 'POST',
        body: JSON.stringify({ format, content, mode }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['persons'] });
      queryClient.invalidateQueries({ queryKey: ['relationships'] });
      queryClient.invalidateQueries({ queryKey: ['family-tree'] });
      queryClient.invalidateQueries({ queryKey: ['lineages'] });
      queryClient.invalidateQueries({ queryKey: ['lineage', lineageId] });
      queryClient.invalidateQueries({ queryKey: ['anniversaries', lineageId] });
    },
  });
}

// ── Client-side instant export & preview helpers (100% offline-capable) ─────

export function downloadVietnameseCsvTemplate(): void {
  const csv = generateVietnameseCsvTemplate();
  downloadTextFile('mau-nhap-gia-pha-giapha365.csv', csv, 'text/csv;charset=utf-8');
}

export function downloadLineageCsv(
  lineage: Lineage,
  persons: Person[],
  relationships: Relationship[],
): void {
  const csv = exportVietnameseCsv(persons, relationships);
  downloadTextFile(
    `gia-pha-${lineage.slug || lineage.id}.csv`,
    csv,
    'text/csv;charset=utf-8',
  );
}

export function downloadLineageGedcom(
  lineage: Lineage,
  persons: Person[],
  relationships: Relationship[],
): void {
  const ged = exportGedcom(persons, relationships, lineage.name);
  downloadTextFile(
    `gia-pha-${lineage.slug || lineage.id}.ged`,
    ged,
    'text/plain;charset=utf-8',
  );
}

export function downloadLineageJsonBackup(
  lineage: Lineage,
  persons: Person[],
  relationships: Relationship[],
): void {
  const json = exportLineageJson(lineage, persons, relationships);
  downloadTextFile(
    `gia-pha-${lineage.slug || lineage.id}.json`,
    json,
    'application/json;charset=utf-8',
  );
}

export function previewCsvClient(csvText: string): VietnameseCsvParseResult {
  return parseVietnameseCsv(csvText);
}

export function previewGedcomClient(gedcomText: string): GedcomImportPayload & {
  familiesCount: number;
} {
  const parsed = parseGedcom(gedcomText);
  const famMatches = gedcomText.match(/(?:^|\r?\n)0\s+@[^@]+@\s+FAM\b/gi);
  return {
    ...parsed,
    familiesCount: famMatches ? famMatches.length : 0,
  };
}

export function previewJsonBackupClient(jsonText: string): JsonValidationResult {
  return validateLineageJson(jsonText);
}
