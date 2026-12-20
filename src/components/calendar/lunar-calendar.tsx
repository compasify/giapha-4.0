'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, CalendarDays, Plus, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CalendarCell } from './calendar-cell';
import { useLunarCalendar, type FullLunarDateInfo } from '@/hooks/use-lunar-calendar';
import { getVietnameseWeekday } from '@/lib/lunar/lunar-converter';
import type { ResolvedAnniversary } from '@/lib/lunar/anniversary-resolver';
import { EVENT_TYPE_MAP } from '@/lib/constants/event-types';
import type { EventFlexibleDate, EventType, GenealogyEventSummary } from '@/types/event';

const DAY_NAMES = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

type EventWithOptionalDates = GenealogyEventSummary & {
  flexible_dates?: EventFlexibleDate[];
  is_recurring?: boolean;
};

function getMonthGrid(year: number, month: number) {
  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const daysInPrevMonth = new Date(year, month - 1, 0).getDate();

  let startDow = firstDay.getDay();
  startDow = startDow === 0 ? 6 : startDow - 1;

  const cells: { year: number; month: number; day: number; isCurrentMonth: boolean }[] = [];

  for (let i = startDow - 1; i >= 0; i--) {
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    cells.push({ year: prevYear, month: prevMonth, day: daysInPrevMonth - i, isCurrentMonth: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ year, month, day: d, isCurrentMonth: true });
  }

  const remaining = 42 - cells.length;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  for (let d = 1; d <= remaining; d++) {
    cells.push({ year: nextYear, month: nextMonth, day: d, isCurrentMonth: false });
  }

  return cells;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateStr(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function matchesEventCell(
  ev: EventWithOptionalDates,
  cell: { year: number; month: number; day: number },
  lunar: FullLunarDateInfo | undefined,
): boolean {
  const flexDates = ev.flexible_dates;
  if (flexDates && flexDates.length > 0) {
    return flexDates.some((fd) => {
      const isLunarPreferred = fd.calendar_type === 'lunar';

      // Match lunar date when calendar_type is lunar (or no solar date given)
      if ((isLunarPreferred || (!fd.solar_month && !fd.solar_day)) && fd.lunar_month && fd.lunar_day && lunar) {
        if (lunar.lunar_month !== fd.lunar_month || lunar.lunar_day !== fd.lunar_day) return false;
        if (ev.is_recurring) return !lunar.is_leap_month || Boolean(fd.lunar_leap_month);
        if (fd.lunar_year && lunar.lunar_year !== fd.lunar_year) return false;
        return Boolean(fd.lunar_leap_month) === lunar.is_leap_month;
      }

      // Match solar date
      if (fd.solar_month && fd.solar_day) {
        if (cell.month !== fd.solar_month || cell.day !== fd.solar_day) return false;
        if (ev.is_recurring) return true;
        return !fd.solar_year || cell.year === fd.solar_year;
      }

      return false;
    });
  }

  // Fallback only when no flexible_dates exist on the summary record
  const createdDate = ev.created_at?.slice(0, 10);
  return createdDate === formatDateStr(cell.year, cell.month, cell.day);
}

function matchesAnniversaryCell(
  anniv: ResolvedAnniversary,
  cell: { year: number; month: number; day: number },
  lunar: FullLunarDateInfo | undefined,
): boolean {
  if (anniv.calendar_basis === 'solar') {
    return anniv.solar_month === cell.month && anniv.solar_day === cell.day;
  }
  if (!lunar || anniv.lunar_month == null || anniv.lunar_day == null) return false;
  if (lunar.lunar_month !== anniv.lunar_month) return false;
  if (lunar.is_leap_month && !anniv.lunar_leap_month) return false;
  if (lunar.lunar_day === anniv.lunar_day) return true;
  // Handle day 30 in a 29-day lunar month: check if next solar day starts a new lunar month
  return false;
}

interface LunarCalendarProps {
  lineageId?: number;
  events?: EventWithOptionalDates[];
  anniversaries?: ResolvedAnniversary[];
  onDayClick?: (date: string) => void;
  onCreateInvite?: (anniv: ResolvedAnniversary) => void;
}

export function LunarCalendar({
  lineageId,
  events = [],
  anniversaries = [],
  onDayClick,
  onCreateInvite,
}: LunarCalendarProps) {
  const today = useMemo(() => new Date(), []);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string>(
    formatDateStr(today.getFullYear(), today.getMonth() + 1, today.getDate()),
  );

  const { data: lunarMap } = useLunarCalendar(year, month);
  const cells = useMemo(() => getMonthGrid(year, month), [year, month]);

  const cellItemsMap = useMemo(() => {
    const map = new Map<
      string,
      { events: EventWithOptionalDates[]; anniversaries: ResolvedAnniversary[] }
    >();

    for (const cell of cells) {
      const dateStr = formatDateStr(cell.year, cell.month, cell.day);
      const lunar = lunarMap.get(dateStr);

      const dayEvents = events.filter((ev) => matchesEventCell(ev, cell, lunar));
      const dayAnnivs = anniversaries.filter((anniv) => matchesAnniversaryCell(anniv, cell, lunar));

      if (dayEvents.length > 0 || dayAnnivs.length > 0) {
        map.set(dateStr, { events: dayEvents, anniversaries: dayAnnivs });
      }
    }

    return map;
  }, [cells, lunarMap, events, anniversaries]);

  function prevMonth() {
    if (month === 1) {
      setMonth(12);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
  }

  function nextMonth() {
    if (month === 12) {
      setMonth(1);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
  }

  function goToday() {
    const now = new Date();
    setYear(now.getFullYear());
    setMonth(now.getMonth() + 1);
    setSelectedDate(formatDateStr(now.getFullYear(), now.getMonth() + 1, now.getDate()));
  }

  function handleSelectDay(dateStr: string) {
    setSelectedDate(dateStr);
    onDayClick?.(dateStr);
  }

  const selectedLunar = lunarMap.get(selectedDate);
  const selectedItems = cellItemsMap.get(selectedDate) ?? { events: [], anniversaries: [] };
  const selectedWeekday = selectedLunar ? getVietnameseWeekday(selectedLunar.jd) : '';

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={prevMonth} aria-label="Tháng trước">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-lg font-semibold min-w-[140px] text-center">
            Tháng {month} / {year}
          </h2>
          <Button variant="outline" size="icon" onClick={nextMonth} aria-label="Tháng sau">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={goToday} className="text-xs">
            Hôm nay
          </Button>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-300 border border-amber-500" />
            Ngày giỗ (Âm lịch)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-primary" />
            Sự kiện dòng họ
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px bg-border rounded-xl overflow-hidden border">
        {DAY_NAMES.map((name) => (
          <div
            key={name}
            className="bg-muted px-1 py-2 text-center text-xs font-medium text-muted-foreground"
          >
            {name}
          </div>
        ))}
        {cells.map((cell, i) => {
          const dateStr = formatDateStr(cell.year, cell.month, cell.day);
          const lunar = lunarMap.get(dateStr);
          const items = cellItemsMap.get(dateStr);
          const isToday =
            cell.year === today.getFullYear() &&
            cell.month === today.getMonth() + 1 &&
            cell.day === today.getDate();

          const firstAnniv = items?.anniversaries[0];
          const previewLabel = firstAnniv
            ? items!.anniversaries.length > 1
              ? `${firstAnniv.full_name} +${items!.anniversaries.length - 1}`
              : firstAnniv.full_name
            : null;

          return (
            <div key={i} className="bg-background">
              <CalendarCell
                solarDay={cell.day}
                lunarDay={lunar?.lunar_day ?? null}
                lunarMonth={lunar?.lunar_day === 1 ? lunar.lunar_month : null}
                isLunarLeap={lunar?.is_leap_month ?? false}
                isToday={isToday}
                isSelected={selectedDate === dateStr}
                eventCount={items?.events.length ?? 0}
                anniversaryCount={items?.anniversaries.length ?? 0}
                anniversaryPreview={previewLabel}
                isCurrentMonth={cell.isCurrentMonth}
                onClick={() => handleSelectDay(dateStr)}
              />
            </div>
          );
        })}
      </div>

      {/* Selected Day Detail Panel */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarDays className="h-4 w-4 text-primary" />
                {selectedWeekday ? `${selectedWeekday}, ` : ''}
                {selectedDate.split('-').reverse().join('/')}
              </CardTitle>
              {selectedLunar && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Âm lịch: ngày {selectedLunar.lunar_day}/{selectedLunar.lunar_month}
                  {selectedLunar.is_leap_month ? ' (nhuận)' : ''}/{selectedLunar.lunar_year} (
                  {selectedLunar.can_chi_year}) · Ngày {selectedLunar.can_chi_day}, tháng{' '}
                  {selectedLunar.can_chi_month}
                </p>
              )}
            </div>
            {lineageId && lineageId > 0 && (
              <Button asChild size="sm" variant="outline" className="h-8 gap-1 text-xs">
                <Link href={`/events/new?lineage_id=${lineageId}&date=${selectedDate}`}>
                  <Plus className="h-3.5 w-3.5" />
                  Thêm sự kiện ngày này
                </Link>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {selectedItems.anniversaries.length === 0 && selectedItems.events.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Không có ngày giỗ hoặc sự kiện dòng họ nào trong ngày này.
            </p>
          ) : (
            <>
              {selectedItems.anniversaries.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    🕯️ Ngày giỗ trong ngày ({selectedItems.anniversaries.length})
                  </p>
                  {selectedItems.anniversaries.map((anniv) => (
                    <div
                      key={anniv.person_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs dark:border-amber-900 dark:bg-amber-950/30"
                    >
                      <div>
                        <Link
                          href={`/person/${anniv.person_id}`}
                          className="font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          Giỗ cụ {anniv.full_name}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-muted-foreground">
                          <span>{anniv.lunar_label}</span>
                          {anniv.generation_number && (
                            <Badge variant="outline" className="h-4 px-1 text-[10px]">
                              Đời {anniv.generation_number}
                            </Badge>
                          )}
                        </div>
                      </div>
                      {onCreateInvite && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 px-2 text-xs"
                          onClick={() => onCreateInvite(anniv)}
                        >
                          <ImageIcon className="h-3 w-3" />
                          Tạo thiệp mời
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {selectedItems.events.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">
                    Sự kiện dòng họ ({selectedItems.events.length})
                  </p>
                  {selectedItems.events.map((ev) => {
                    const typeInfo = EVENT_TYPE_MAP[ev.event_type as EventType];
                    return (
                      <Link
                        key={ev.id}
                        href={`/events/${ev.id}`}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs hover:bg-accent/50 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span aria-hidden="true">{typeInfo?.icon ?? '📎'}</span>
                          <span className="font-medium truncate">
                            {ev.title || typeInfo?.label || ev.event_type}
                          </span>
                        </div>
                        <Badge variant="secondary" className="shrink-0 text-[10px]">
                          {typeInfo?.label ?? ev.event_type}
                        </Badge>
                      </Link>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
