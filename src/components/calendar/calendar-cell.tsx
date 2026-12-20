'use client';

const LUNAR_MONTH_NAMES = [
  '', 'Giêng', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu',
  'Bảy', 'Tám', 'Chín', 'Mười', 'M.một', 'Chạp',
];

function formatLunarDay(day: number, month: number | null, isLeap?: boolean): string {
  if (day === 1 && month) {
    const label = LUNAR_MONTH_NAMES[month] || String(month);
    return `1/${label}${isLeap ? 'N' : ''}`;
  }
  return String(day);
}

interface CalendarCellProps {
  solarDay: number;
  lunarDay: number | null;
  lunarMonth: number | null;
  isLunarLeap?: boolean;
  isToday: boolean;
  isSelected?: boolean;
  eventCount: number;
  anniversaryCount?: number;
  anniversaryPreview?: string | null;
  isCurrentMonth: boolean;
  onClick?: () => void;
}

export function CalendarCell({
  solarDay,
  lunarDay,
  lunarMonth,
  isLunarLeap = false,
  isToday,
  isSelected = false,
  eventCount,
  anniversaryCount = 0,
  anniversaryPreview,
  isCurrentMonth,
  onClick,
}: CalendarCellProps) {
  const dimClass = isCurrentMonth ? '' : 'opacity-40';
  const todayClass = isToday ? 'ring-2 ring-primary bg-primary/5' : '';
  const selectedClass = isSelected ? 'bg-accent ring-2 ring-amber-500' : '';
  const hasGio = anniversaryCount > 0;
  const isSpecialLunar = lunarDay === 1 || lunarDay === 15;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-start p-1.5 min-h-[72px] sm:min-h-[82px] w-full text-center hover:bg-accent/50 transition-colors ${dimClass} ${todayClass} ${selectedClass}`}
    >
      <div className="flex items-center justify-between w-full px-0.5">
        <span
          className={`text-sm font-semibold leading-tight ${
            isToday ? 'text-primary' : 'text-foreground'
          }`}
        >
          {solarDay}
        </span>
        {lunarDay !== null && (
          <span
            className={`text-[10px] leading-tight ${
              isSpecialLunar
                ? 'text-destructive font-semibold'
                : 'text-muted-foreground'
            }`}
          >
            {formatLunarDay(lunarDay, lunarMonth, isLunarLeap)}
          </span>
        )}
      </div>

      {hasGio && (
        <div className="mt-1 w-full">
          <span className="inline-flex max-w-full items-center gap-0.5 truncate rounded bg-amber-100 px-1 py-0.5 text-[10px] font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
            <span aria-hidden="true">🕯️</span>
            <span className="truncate">
              {anniversaryPreview || `${anniversaryCount} giỗ`}
            </span>
          </span>
        </div>
      )}

      {eventCount > 0 && (
        <div className="flex items-center gap-0.5 mt-auto pt-1">
          {Array.from({ length: Math.min(eventCount, 3) }).map((_, i) => (
            <span key={i} className="h-1.5 w-1.5 rounded-full bg-primary" />
          ))}
          {eventCount > 3 && (
            <span className="text-[9px] text-primary font-medium">+{eventCount - 3}</span>
          )}
        </div>
      )}
    </button>
  );
}
