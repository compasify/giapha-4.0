export interface AnniversaryItem {
  person_id: number;
  full_name: string;
  ho: string | null;
  ten_huy: string | null;
  ten_thuy: string | null;
  gender: 'male' | 'female' | 'other' | 'unknown' | null;
  avatar: string | null;
  generation_number: number | null;
  burial_place: string | null;
  calendar_basis: 'lunar' | 'solar';
  lunar_day: number | null;
  lunar_month: number | null;
  lunar_year: number | null;
  lunar_leap_month: boolean;
  solar_day: number | null;
  solar_month: number | null;
  solar_year: number | null;
  lunar_label: string;
  death_lunar_full: string | null;
  next_solar_date: string;
  next_solar_display: string;
  next_weekday: string;
  upcoming_lunar_year: number;
  upcoming_lunar_can_chi: string;
  days_until: number;
  is_today: boolean;
  is_tomorrow: boolean;
  is_within_7_days: boolean;
  van_khan_url?: string;
}

export type SmartAnniversary = AnniversaryItem;

export interface CauDuongUnit {
  id: string;
  person_id?: number;
  order: number;
  label: string;
  subtitle: string;
}

export interface CauDuongScheduleEntry {
  year: number;
  host: CauDuongUnit;
  backup: CauDuongUnit | null;
}

export interface CauDuongSchedule {
  start_year: number;
  unit_source: 'branches' | 'households';
  units: CauDuongUnit[];
  schedule: CauDuongScheduleEntry[];
}

export type HealthIssueSeverity = 'error' | 'warning' | 'info';

export interface HealthIssue {
  code: string;
  severity: HealthIssueSeverity;
  title: string;
  detail: string;
  person_ids: number[];
  fixable: boolean;
}

export interface HealthSummary {
  persons_count: number;
  relationships_count: number;
  score: number;
  error_count: number;
  warning_count: number;
  info_count: number;
  missing_generations_count: number;
  mismatched_generations_count: number;
}

export interface HealthAuditReport {
  summary: HealthSummary;
  inferred_generations: Record<string, number>;
  issues: HealthIssue[];
}

export type LineageHealthReport = HealthAuditReport;

export interface CsvPreviewResult {
  persons_count: number;
  relationships_count: number;
  warnings: string[];
  sample_persons: Array<{
    tempId: string;
    ho?: string;
    ten_dem?: string;
    ten: string;
    gender?: string;
    generation_number?: number;
    is_alive?: boolean;
    birth_year?: number;
    death_year?: number;
  }>;
}
