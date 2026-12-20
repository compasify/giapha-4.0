import { useMemo } from 'react';
import { solarToLunar, lunarToSolar } from '@/lib/lunar/lunar-converter';
import type { LunarDateResult } from '@/types/event';

export interface FullLunarDateInfo extends LunarDateResult {
  can_chi_year: string;
  can_chi_month: string;
  can_chi_day: string;
  jd: number;
}

export type LunarDateMap = Map<string, FullLunarDateInfo>;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function convertSolarToLunarLocal(year: number, month: number, day: number): FullLunarDateInfo | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1800 || year > 2200) return null;
  const lunar = solarToLunar(day, month, year);
  return {
    solar_date: formatDate(year, month, day),
    lunar_year: lunar.year,
    lunar_month: lunar.month,
    lunar_day: lunar.day,
    is_leap_month: lunar.isLeap,
    can_chi_year: lunar.canChiYear,
    can_chi_month: lunar.canChiMonth,
    can_chi_day: lunar.canChiDay,
    jd: lunar.jd,
  };
}

export function convertLunarToSolarLocal(
  year: number,
  month: number,
  day: number,
  isLeap = false,
): { solar_year: number; solar_month: number; solar_day: number; solar_date: string } | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 30 || year < 1800 || year > 2200) return null;
  const solar = lunarToSolar(day, month, year, isLeap);
  if (!solar) return null;
  return {
    solar_year: solar.year,
    solar_month: solar.month,
    solar_day: solar.day,
    solar_date: formatDate(solar.year, solar.month, solar.day),
  };
}

/**
 * Pure-TS offline lunar calendar map for a solar month grid (including adjacent prev/next padding days).
 * Zero network calls.
 */
export function useLunarCalendar(year: number, month: number) {
  const data = useMemo<LunarDateMap>(() => {
    const map = new Map<string, FullLunarDateInfo>();
    if (year <= 0 || month < 1 || month > 12) return map;

    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const daysInPrevMonth = new Date(year, month - 1, 0).getDate();

    let startDow = firstDay.getDay();
    startDow = startDow === 0 ? 6 : startDow - 1;

    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    for (let i = startDow - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const info = convertSolarToLunarLocal(prevYear, prevMonth, d);
      if (info) map.set(info.solar_date, info);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const info = convertSolarToLunarLocal(year, month, d);
      if (info) map.set(info.solar_date, info);
    }

    const totalSoFar = startDow + daysInMonth;
    const remaining = 42 - totalSoFar;
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    for (let d = 1; d <= remaining; d++) {
      const info = convertSolarToLunarLocal(nextYear, nextMonth, d);
      if (info) map.set(info.solar_date, info);
    }

    return map;
  }, [year, month]);

  return { data, isLoading: false as const };
}

/**
 * Pure-TS offline conversion for a single YYYY-MM-DD solar date string.
 * Zero network calls.
 */
export function useLunarDate(solarDate: string | null) {
  const data = useMemo<FullLunarDateInfo | null>(() => {
    if (!solarDate) return null;
    const match = solarDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) return null;
    return convertSolarToLunarLocal(Number(match[1]), Number(match[2]), Number(match[3]));
  }, [solarDate]);

  return { data, isLoading: false as const };
}
