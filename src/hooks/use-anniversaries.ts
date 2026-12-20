import { useQuery } from '@tanstack/react-query';
import {
  resolveAnniversaries,
  generateAnniversariesIcs,
  type ResolvedAnniversary,
} from '@/lib/lunar/anniversary-resolver';
import {
  buildCauDuongSchedule,
  type CauDuongScheduleResult,
} from '@/lib/lunar/cau-duong-scheduler';
import type { ApiResponse } from '@/types/api';
import type { Lineage } from '@/types/lineage';
import type { Person } from '@/types/person';
import type { Relationship } from '@/types/relationship';

const PROXY = '/api/proxy';

export interface LineageAnniversariesPayload {
  lineage_id: number;
  lineage_name: string;
  today: string;
  anniversaries: ResolvedAnniversary[];
  cau_duong: CauDuongScheduleResult;
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${PROXY}${path}`, {
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error || `Lỗi ${res.status}`);
  }
  return res.json();
}

/**
 * Fetch smart lunar death anniversaries & 5-year Cầu Đương schedule for a lineage.
 * Calls `/api/proxy/lineages/:id/anniversaries` first, and gracefully falls back
 * to pure-TS client calculation if the upstream API doesn't expose the endpoint.
 */
async function fetchLineageAnniversaries(lineageId: number): Promise<LineageAnniversariesPayload> {
  try {
    const res = await fetchJson<ApiResponse<LineageAnniversariesPayload>>(
      `/lineages/${lineageId}/anniversaries`,
    );
    if (res?.data && Array.isArray(res.data.anniversaries)) {
      return res.data;
    }
  } catch {
    // Fallback to client-side pure-TS resolution below
  }

  const [lineageRes, personsRes, relsRes] = await Promise.all([
    fetchJson<ApiResponse<Lineage>>(`/lineages/${lineageId}`),
    fetchJson<ApiResponse<Person[]>>(`/lineages/${lineageId}/persons?per_page=1000`),
    fetchJson<ApiResponse<Relationship[]>>(`/lineages/${lineageId}/relationships?per_page=1000`),
  ]);

  const lineage = lineageRes.data;
  const persons = personsRes.data ?? [];
  const relationships = relsRes.data ?? [];
  const anniversaries = resolveAnniversaries(persons, { lineageName: lineage.name });
  const configuredStartYear =
    typeof lineage.settings?.cau_duong_start_year === 'number'
      ? lineage.settings.cau_duong_start_year
      : null;

  const cau_duong = buildCauDuongSchedule({
    branches: lineage.branches ?? [],
    persons,
    relationships,
    startYear: configuredStartYear,
    years: 5,
  });

  return {
    lineage_id: lineage.id,
    lineage_name: lineage.name,
    today: new Date().toISOString().slice(0, 10),
    anniversaries,
    cau_duong,
  };
}

export function useLineageAnniversaries(lineageId: number) {
  return useQuery<LineageAnniversariesPayload>({
    queryKey: ['anniversaries', lineageId],
    queryFn: () => fetchLineageAnniversaries(lineageId),
    enabled: lineageId > 0,
  });
}

export function getAnniversariesIcsUrl(lineageId: number, years = 3): string {
  return `${PROXY}/lineages/${lineageId}/anniversaries?format=ics&years=${years}`;
}

/**
 * Generates and downloads a 3-year `.ics` calendar file (with T-7 & T-1 reminders)
 * directly in the browser using pure-TS `generateAnniversariesIcs`.
 */
export function downloadAnniversariesIcs(
  lineageName: string,
  anniversaries: ResolvedAnniversary[],
  yearsCount = 3,
  slugOrId?: string | number,
): void {
  const ics = generateAnniversariesIcs(lineageName, anniversaries, yearsCount);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lich-gio-${slugOrId ?? 'dong-ho'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
