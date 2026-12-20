'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, MapPin, Users, Plus, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useEvents } from '@/hooks/use-events';
import { EVENT_TYPE_MAP, EVENT_CATEGORIES } from '@/lib/constants/event-types';
import type { EventFlexibleDate, EventType, GenealogyEventSummary } from '@/types/event';

interface EventListProps {
  lineageId: number;
}

type EventSummaryItem = GenealogyEventSummary & {
  flexible_dates?: EventFlexibleDate[];
  is_recurring?: boolean;
};

function formatEventDateBadge(event: EventSummaryItem): string {
  const fd = event.flexible_dates?.[0];
  if (fd) {
    if (fd.display_string) return fd.display_string;
    if (fd.calendar_type === 'lunar' && fd.lunar_day && fd.lunar_month) {
      return `${fd.lunar_day}/${fd.lunar_month}${fd.lunar_leap_month ? 'N' : ''}${fd.lunar_year ? `/${fd.lunar_year}` : ''} ÂL`;
    }
    if (fd.solar_day && fd.solar_month && fd.solar_year) {
      return `${String(fd.solar_day).padStart(2, '0')}/${String(fd.solar_month).padStart(2, '0')}/${fd.solar_year}`;
    }
  }
  return new Date(event.created_at).toLocaleDateString('vi-VN');
}

function EventCard({ event }: { event: EventSummaryItem }) {
  const typeInfo = EVENT_TYPE_MAP[event.event_type as EventType];
  const icon = typeInfo?.icon ?? '📎';
  const label = typeInfo?.label ?? event.event_type;
  const dateDisplay = formatEventDateBadge(event);

  return (
    <Link href={`/events/${event.id}`} className="block">
      <Card className="hover:bg-accent/40 hover:border-primary/30 transition-colors">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl shrink-0" role="img" aria-hidden="true">
              {icon}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-sm truncate">{event.title || label}</h3>
                {event.is_recurring && (
                  <Badge variant="secondary" className="h-5 gap-1 px-1.5 text-[10px]">
                    <Repeat className="h-2.5 w-2.5" /> Hàng năm
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
              {event.description && (
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                  {event.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <CalendarDays className="h-3 w-3" />
                  {dateDisplay}
                </span>
                {event.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {event.location}
                  </span>
                )}
                {event.participants_count > 0 && (
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" /> {event.participants_count} người
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export function EventList({ lineageId }: EventListProps) {
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const { data, isLoading, error } = useEvents(lineageId, { per_page: 100 });

  const events = (data?.data ?? []) as EventSummaryItem[];
  const filtered =
    typeFilter === 'all' ? events : events.filter((e) => e.event_type === typeFilter);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }

  if (error) {
    return <p className="text-destructive text-sm">Lỗi: {error.message}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-52">
            <SelectValue placeholder="Tất cả loại" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả loại sự kiện</SelectItem>
            {Object.keys(EVENT_CATEGORIES).map((cat) => {
              const typesInCat = Object.entries(EVENT_TYPE_MAP).filter(
                ([, info]) => info.category === cat,
              );
              if (typesInCat.length === 0) return null;
              return typesInCat.map(([type, info]) => (
                <SelectItem key={type} value={type}>
                  {info.icon} {info.label}
                </SelectItem>
              ));
            })}
          </SelectContent>
        </Select>
        <Button asChild size="sm" className="gap-1">
          <Link href={`/events/new?lineage_id=${lineageId}`}>
            <Plus className="h-3.5 w-3.5" /> Thêm sự kiện
          </Link>
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-muted-foreground">
          <CalendarDays className="h-10 w-10 mb-2 opacity-50" />
          <p className="text-sm">Chưa có sự kiện nào</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={`/events/new?lineage_id=${lineageId}`}>Tạo sự kiện đầu tiên</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}
