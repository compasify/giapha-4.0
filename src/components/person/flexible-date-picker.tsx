'use client';

import { useMemo } from 'react';
import { Control, FieldPath, FieldValues, useController } from 'react-hook-form';
import { ArrowLeftRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FlexibleDateInput } from '@/lib/utils/flexible-date-utils';
import {
  formatLunarDate,
  lunarToSolar,
  solarToLunar,
} from '@/lib/lunar/lunar-converter';

interface FlexibleDatePickerProps<TFieldValues extends FieldValues = FieldValues> {
  label: string;
  fieldName: FieldPath<TFieldValues>;
  control: Control<TFieldValues>;
}

const DATE_QUALIFIERS = [
  { value: 'exact', label: 'Chính xác' },
  { value: 'about', label: 'Khoảng' },
  { value: 'before', label: 'Trước' },
  { value: 'after', label: 'Sau' },
];

export function FlexibleDatePicker<TFieldValues extends FieldValues = FieldValues>({
  label,
  fieldName,
  control,
}: FlexibleDatePickerProps<TFieldValues>) {
  const { field } = useController({ name: fieldName, control });
  const value: FlexibleDateInput = (field.value as FlexibleDateInput | undefined) || {
    year: '',
    month: '',
    day: '',
    is_lunar: false,
    date_qualifier: 'exact',
    date_note: '',
  };

  function update(patch: Partial<FlexibleDateInput>) {
    field.onChange({ ...value, ...patch });
  }

  const convertedPreview = useMemo(() => {
    const y = value.year ? parseInt(value.year, 10) : NaN;
    const m = value.month ? parseInt(value.month, 10) : NaN;
    const d = value.day ? parseInt(value.day, 10) : NaN;
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
    if (y < 1800 || y > 2199 || m < 1 || m > 12 || d < 1 || d > 31) return null;

    if (value.is_lunar) {
      if (d > 30) return null;
      const solar = lunarToSolar(d, m, y, false);
      if (!solar) return null;
      const dd = String(solar.day).padStart(2, '0');
      const mm = String(solar.month).padStart(2, '0');
      return {
        label: `Dương lịch tương ứng: ${dd}/${mm}/${solar.year}`,
        target: {
          day: String(solar.day),
          month: String(solar.month),
          year: String(solar.year),
        },
      };
    } else {
      const lunar = solarToLunar(d, m, y);
      return {
        label: `Âm lịch tương ứng: ${formatLunarDate(lunar.day, lunar.month, lunar.year, lunar.isLeap, { padZero: true, includeCanChi: true })}`,
        target: {
          day: String(lunar.day),
          month: String(lunar.month),
          year: String(lunar.year),
        },
      };
    }
  }, [value.year, value.month, value.day, value.is_lunar]);

  function handleLunarToggle(checked: boolean) {
    if (checked === value.is_lunar) return;
    if (convertedPreview) {
      update({
        is_lunar: checked,
        day: convertedPreview.target.day,
        month: convertedPreview.target.month,
        year: convertedPreview.target.year,
      });
    } else {
      update({ is_lunar: checked });
    }
  }

  return (
    <div className="space-y-3">
      <Label className="text-sm font-medium">{label}</Label>

      <div className="flex gap-2">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Năm</Label>
          <Input
            type="number"
            placeholder="2024"
            value={value.year ?? ''}
            onChange={(e) => update({ year: e.target.value })}
            className="w-24 text-base"
            min={1}
            max={2199}
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Tháng</Label>
          <Input
            type="number"
            placeholder="1-12"
            value={value.month ?? ''}
            onChange={(e) => update({ month: e.target.value })}
            className="w-20 text-base"
            min={1}
            max={12}
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Ngày</Label>
          <Input
            type="number"
            placeholder={value.is_lunar ? '1-30' : '1-31'}
            value={value.day ?? ''}
            onChange={(e) => update({ day: e.target.value })}
            className="w-20 text-base"
            min={1}
            max={value.is_lunar ? 30 : 31}
          />
        </div>
      </div>

      {convertedPreview && (
        <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-200/80 bg-amber-50/60 px-2.5 py-1 text-xs text-amber-900">
          <ArrowLeftRight className="h-3 w-3 shrink-0 text-amber-700" />
          <span>{convertedPreview.label}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-2">
          <Switch
            id={`${fieldName}-lunar`}
            checked={value.is_lunar}
            onCheckedChange={handleLunarToggle}
          />
          <Label htmlFor={`${fieldName}-lunar`} className="text-sm cursor-pointer">
            Âm lịch
          </Label>
        </div>

        <div className="flex items-center gap-2">
          <Label className="text-sm text-muted-foreground">Loại ngày:</Label>
          <Select
            value={value.date_qualifier}
            onValueChange={(v) => update({ date_qualifier: v })}
          >
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_QUALIFIERS.map((q) => (
                <SelectItem key={q.value} value={q.value}>
                  {q.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <Label className="text-xs text-muted-foreground">Ghi chú ngày tháng</Label>
        <Input
          type="text"
          placeholder="VD: khoảng đầu thập niên 1950"
          value={value.date_note ?? ''}
          onChange={(e) => update({ date_note: e.target.value })}
          className="text-sm"
        />
      </div>
    </div>
  );
}
