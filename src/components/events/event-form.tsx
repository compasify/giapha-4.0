'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCreateEvent, useUpdateEvent, type EventFormPayload } from '@/hooks/use-events';
import { usePersons } from '@/hooks/use-persons';
import { lunarToSolar, solarToLunar } from '@/lib/lunar/lunar-converter';
import { EVENT_TYPE_OPTIONS, RECURRING_EVENT_TYPES } from '@/lib/constants/event-types';
import type { GenealogyEvent, EventType } from '@/types/event';

interface EventFormProps {
  lineageId: number;
  event?: GenealogyEvent;
  defaultDate?: string;
  onSuccess?: (saved: GenealogyEvent) => void;
  onCancel?: () => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatSolarInput(y?: number | null, m?: number | null, d?: number | null): string {
  if (!y || !m || !d) return '';
  return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`;
}

export function EventForm({
  lineageId,
  event,
  defaultDate,
  onSuccess,
  onCancel,
}: EventFormProps) {
  const router = useRouter();
  const isEdit = !!event;
  const existingDate = event?.flexible_dates?.[0];

  const [title, setTitle] = useState(event?.title ?? '');
  const [eventType, setEventType] = useState<EventType>(event?.event_type ?? 'custom');
  const [description, setDescription] = useState(event?.description ?? '');
  const [notes, setNotes] = useState(event?.notes ?? '');
  const [location, setLocation] = useState(event?.location ?? '');
  const [isRecurring, setIsRecurring] = useState(event?.is_recurring ?? false);
  const [calendarMode, setCalendarMode] = useState<'solar' | 'lunar'>(
    existingDate?.calendar_type === 'lunar' ? 'lunar' : 'solar',
  );

  const [solarDate, setSolarDate] = useState<string>(() => {
    if (existingDate?.solar_year && existingDate?.solar_month && existingDate?.solar_day) {
      return formatSolarInput(existingDate.solar_year, existingDate.solar_month, existingDate.solar_day);
    }
    return defaultDate ?? '';
  });

  const [lunarDay, setLunarDay] = useState<string>(
    existingDate?.lunar_day ? String(existingDate.lunar_day) : '',
  );
  const [lunarMonth, setLunarMonth] = useState<string>(
    existingDate?.lunar_month ? String(existingDate.lunar_month) : '',
  );
  const [lunarYear, setLunarYear] = useState<string>(
    existingDate?.lunar_year ? String(existingDate.lunar_year) : String(new Date().getFullYear()),
  );
  const [lunarLeap, setLunarLeap] = useState<boolean>(Boolean(existingDate?.lunar_leap_month));

  const [selectedParticipants, setSelectedParticipants] = useState<number[]>(
    event?.participants?.map((p) => p.id) ?? [],
  );

  const { data: personsData } = usePersons(lineageId, { per_page: 500 });
  const createMutation = useCreateEvent(lineageId);
  const updateMutation = useUpdateEvent();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const showRecurring = RECURRING_EVENT_TYPES.includes(eventType);

  // Instant pure-TS solar → lunar conversion (zero network requests)
  const convertedLunar = useMemo(() => {
    if (calendarMode !== 'solar' || !solarDate) return null;
    const match = solarDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (y < 1800 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    return solarToLunar(d, m, y);
  }, [calendarMode, solarDate]);

  // Instant pure-TS lunar → solar conversion (zero network requests)
  const convertedSolar = useMemo(() => {
    if (calendarMode !== 'lunar') return null;
    const d = Number(lunarDay);
    const m = Number(lunarMonth);
    const y = Number(lunarYear);
    if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y)) return null;
    if (d < 1 || d > 30 || m < 1 || m > 12 || y < 1800 || y > 2200) return null;
    return lunarToSolar(d, m, y, lunarLeap);
  }, [calendarMode, lunarDay, lunarMonth, lunarYear, lunarLeap]);

  function switchCalendarMode(next: 'solar' | 'lunar') {
    if (next === calendarMode) return;
    if (next === 'lunar' && convertedLunar) {
      setLunarDay(String(convertedLunar.day));
      setLunarMonth(String(convertedLunar.month));
      setLunarYear(String(convertedLunar.year));
      setLunarLeap(convertedLunar.isLeap);
    } else if (next === 'solar' && convertedSolar) {
      setSolarDate(formatSolarInput(convertedSolar.year, convertedSolar.month, convertedSolar.day));
    }
    setCalendarMode(next);
  }

  function toggleParticipant(personId: number) {
    setSelectedParticipants((prev) =>
      prev.includes(personId) ? prev.filter((id) => id !== personId) : [...prev, personId],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    const payload: EventFormPayload = {
      title: title.trim(),
      event_type: eventType,
      description: description.trim() || undefined,
      notes: notes.trim() || undefined,
      location: location.trim() || undefined,
      is_recurring: showRecurring ? isRecurring : false,
      participant_ids: selectedParticipants,
    };

    if (calendarMode === 'solar' && solarDate) {
      const [y, m, d] = solarDate.split('-').map(Number);
      payload.flexible_dates_attributes = [
        {
          date_type: 'event',
          solar_year: y,
          solar_month: m,
          solar_day: d,
          calendar_type: 'solar',
          ...(convertedLunar
            ? {
                lunar_year: convertedLunar.year,
                lunar_month: convertedLunar.month,
                lunar_day: convertedLunar.day,
                lunar_leap_month: convertedLunar.isLeap,
              }
            : {}),
        },
      ];
    } else if (calendarMode === 'lunar' && lunarDay && lunarMonth) {
      const d = Number(lunarDay);
      const m = Number(lunarMonth);
      const y = lunarYear ? Number(lunarYear) : null;
      payload.flexible_dates_attributes = [
        {
          date_type: 'event',
          calendar_type: 'lunar',
          lunar_day: d,
          lunar_month: m,
          lunar_year: y,
          lunar_leap_month: lunarLeap,
          ...(convertedSolar
            ? {
                solar_year: convertedSolar.year,
                solar_month: convertedSolar.month,
                solar_day: convertedSolar.day,
              }
            : {}),
        },
      ];
    }

    try {
      const saved =
        isEdit && event
          ? await updateMutation.mutateAsync({ id: event.id, payload })
          : await createMutation.mutateAsync(payload);
      toast.success(isEdit ? 'Đã cập nhật sự kiện' : 'Đã tạo sự kiện mới');
      if (onSuccess) {
        onSuccess(saved);
      } else {
        router.push(`/events/${saved.id}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Có lỗi xảy ra khi lưu sự kiện');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-2xl">
      <div className="space-y-2">
        <Label htmlFor="title">Tên sự kiện *</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="VD: Lễ Giỗ Tổ dòng họ, Họp mặt đầu xuân..."
          required
        />
      </div>

      <div className="space-y-2">
        <Label>Loại sự kiện</Label>
        <Select value={eventType} onValueChange={(v) => setEventType(v as EventType)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EVENT_TYPE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2.5 rounded-lg border p-3.5 bg-muted/20">
        <div className="flex items-center justify-between gap-2">
          <Label>Ngày diễn ra</Label>
          <div className="flex rounded-md border bg-background p-0.5 text-xs">
            <button
              type="button"
              onClick={() => switchCalendarMode('solar')}
              className={`rounded px-2.5 py-1 transition-colors ${
                calendarMode === 'solar'
                  ? 'bg-primary text-primary-foreground font-medium'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Dương lịch
            </button>
            <button
              type="button"
              onClick={() => switchCalendarMode('lunar')}
              className={`rounded px-2.5 py-1 transition-colors ${
                calendarMode === 'lunar'
                  ? 'bg-primary text-primary-foreground font-medium'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Âm lịch
            </button>
          </div>
        </div>

        {calendarMode === 'solar' ? (
          <div className="space-y-1.5">
            <Input
              id="solar-date"
              type="date"
              value={solarDate}
              onChange={(e) => setSolarDate(e.target.value)}
            />
            {convertedLunar && (
              <p className="text-xs text-muted-foreground">
                Quy đổi Âm lịch: ngày{' '}
                <strong className="text-foreground">
                  {convertedLunar.day}/{convertedLunar.month}
                  {convertedLunar.isLeap ? ' (nhuận)' : ''}/{convertedLunar.year}
                </strong>{' '}
                (năm {convertedLunar.canChiYear})
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="lunar-day" className="text-xs text-muted-foreground">
                  Ngày ÂL (1-30)
                </Label>
                <Input
                  id="lunar-day"
                  type="number"
                  min={1}
                  max={30}
                  value={lunarDay}
                  onChange={(e) => setLunarDay(e.target.value)}
                  placeholder="15"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lunar-month" className="text-xs text-muted-foreground">
                  Tháng ÂL (1-12)
                </Label>
                <Input
                  id="lunar-month"
                  type="number"
                  min={1}
                  max={12}
                  value={lunarMonth}
                  onChange={(e) => setLunarMonth(e.target.value)}
                  placeholder="8"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lunar-year" className="text-xs text-muted-foreground">
                  Năm ÂL
                </Label>
                <Input
                  id="lunar-year"
                  type="number"
                  min={1800}
                  max={2200}
                  value={lunarYear}
                  onChange={(e) => setLunarYear(e.target.value)}
                  placeholder="2026"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="lunar-leap"
                checked={lunarLeap}
                onCheckedChange={(checked) => setLunarLeap(checked === true)}
              />
              <Label htmlFor="lunar-leap" className="text-xs font-normal">
                Tháng nhuận
              </Label>
            </div>
            {convertedSolar ? (
              <p className="text-xs text-muted-foreground">
                Quy đổi Dương lịch:{' '}
                <strong className="text-foreground">
                  {pad2(convertedSolar.day)}/{pad2(convertedSolar.month)}/{convertedSolar.year}
                </strong>
              </p>
            ) : lunarDay && lunarMonth && lunarYear ? (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Ngày âm lịch này không tồn tại trong năm {lunarYear} (kiểm tra lại tháng nhuận).
              </p>
            ) : null}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="location">Địa điểm</Label>
        <Input
          id="location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="VD: Nhà thờ tổ dòng họ..."
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Mô tả</Label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Ghi chú thêm</Label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
        />
      </div>

      {showRecurring && (
        <div className="flex items-center gap-2">
          <Checkbox
            id="recurring"
            checked={isRecurring}
            onCheckedChange={(checked) => setIsRecurring(checked === true)}
          />
          <Label htmlFor="recurring" className="text-sm font-normal">
            Lặp lại hàng năm {calendarMode === 'lunar' ? '(theo âm lịch)' : ''}
          </Label>
        </div>
      )}

      {personsData && personsData.data.length > 0 && (
        <div className="space-y-2">
          <Label>Người tham dự ({selectedParticipants.length})</Label>
          <div className="max-h-48 overflow-y-auto space-y-1 border rounded-md p-2">
            {personsData.data.map((person) => (
              <label
                key={person.id}
                className="flex items-center gap-2 text-sm cursor-pointer hover:bg-accent/50 rounded px-1.5 py-1"
              >
                <Checkbox
                  checked={selectedParticipants.includes(person.id)}
                  onCheckedChange={() => toggleParticipant(person.id)}
                />
                <span>{person.full_name}</span>
                <span className="text-xs text-muted-foreground">
                  ({person.gender === 'male' ? 'Nam' : person.gender === 'female' ? 'Nữ' : 'Khác'})
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Đang lưu...' : isEdit ? 'Cập nhật sự kiện' : 'Tạo sự kiện'}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => (onCancel ? onCancel() : router.back())}
        >
          Hủy
        </Button>
      </div>
    </form>
  );
}
