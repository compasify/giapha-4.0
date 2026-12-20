'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MapPin,
  Users,
  Calendar,
  Repeat,
  Trash2,
  ArrowLeft,
  Pencil,
  Image as ImageIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useEvent, useDeleteEvent } from '@/hooks/use-events';
import { useLineage } from '@/hooks/use-lineages';
import { EVENT_TYPE_MAP } from '@/lib/constants/event-types';
import { EventForm } from './event-form';
import { GioInvitationDialog } from './gio-invitation-dialog';
import type { EventFlexibleDate, EventType } from '@/types/event';

interface EventDetailProps {
  eventId: number;
}

function formatFlexibleDateText(fd: EventFlexibleDate): string {
  const parts: string[] = [];
  if (fd.solar_day && fd.solar_month && fd.solar_year) {
    parts.push(
      `${String(fd.solar_day).padStart(2, '0')}/${String(fd.solar_month).padStart(2, '0')}/${fd.solar_year} (DL)`,
    );
  }
  if (fd.lunar_day && fd.lunar_month) {
    parts.push(
      `${fd.lunar_day}/${fd.lunar_month}${fd.lunar_leap_month ? ' nhuận' : ''}${fd.lunar_year ? `/${fd.lunar_year}` : ''} (ÂL)`,
    );
  }
  if (parts.length > 0) return parts.join(' · ');
  return fd.display_string || '';
}

export function EventDetail({ eventId }: EventDetailProps) {
  const router = useRouter();
  const { data: event, isLoading, error } = useEvent(eventId);
  const { data: lineage } = useLineage(event?.lineage_id ?? 0);
  const deleteMutation = useDeleteEvent();
  const [isEditing, setIsEditing] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-2xl">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="max-w-2xl space-y-4">
        <Button variant="ghost" size="sm" onClick={() => router.push('/events')} className="gap-1">
          <ArrowLeft className="h-3.5 w-3.5" /> Quay lại danh sách
        </Button>
        <p className="text-destructive text-sm">
          Lỗi: {error?.message || 'Không tìm thấy sự kiện'}
        </p>
      </div>
    );
  }

  const typeInfo = EVENT_TYPE_MAP[event.event_type as EventType];
  const primaryDate = event.flexible_dates?.[0];

  const defaultSolarStr =
    primaryDate?.solar_day && primaryDate?.solar_month && primaryDate?.solar_year
      ? `${String(primaryDate.solar_day).padStart(2, '0')}/${String(primaryDate.solar_month).padStart(2, '0')}/${primaryDate.solar_year}`
      : '';
  const defaultLunarStr =
    primaryDate?.lunar_day && primaryDate?.lunar_month
      ? `${primaryDate.lunar_day}/${primaryDate.lunar_month}${primaryDate.lunar_leap_month ? ' (nhuận)' : ''} ÂL`
      : '';

  async function handleDelete() {
    try {
      await deleteMutation.mutateAsync(eventId);
      toast.success('Đã xóa sự kiện');
      router.push('/events');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Có lỗi xảy ra khi xóa');
    }
  }

  if (isEditing) {
    return (
      <div className="max-w-2xl space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)} className="gap-1">
          <ArrowLeft className="h-3.5 w-3.5" /> Quay lại chi tiết
        </Button>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Chỉnh sửa sự kiện</CardTitle>
          </CardHeader>
          <CardContent>
            <EventForm
              lineageId={event.lineage_id}
              event={event}
              onSuccess={() => setIsEditing(false)}
              onCancel={() => setIsEditing(false)}
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.push('/events')} className="gap-1">
          <ArrowLeft className="h-3.5 w-3.5" /> Về Lịch &amp; Sự kiện
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setInviteOpen(true)}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Tạo thiệp mời
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setIsEditing(true)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Sửa
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" disabled={deleteMutation.isPending}>
                <Trash2 className="h-3.5 w-3.5 mr-1" />
                Xóa
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Xác nhận xóa sự kiện?</AlertDialogTitle>
                <AlertDialogDescription>
                  Sự kiện &ldquo;{event.title || typeInfo?.label}&rdquo; sẽ bị xóa vĩnh viễn và không thể hoàn tác.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Hủy</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete}>Xóa sự kiện</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{typeInfo?.icon ?? '📎'}</span>
              <div>
                <CardTitle className="text-xl">
                  {event.title || typeInfo?.label || event.event_type}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {typeInfo?.label ?? event.event_type}
                  {lineage?.name ? ` · ${lineage.name}` : ''}
                </p>
              </div>
            </div>
            <div className="flex gap-1">
              {event.is_recurring && (
                <Badge variant="secondary">
                  <Repeat className="h-3 w-3 mr-1" />
                  Hàng năm
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {event.description && (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{event.description}</p>
          )}

          <div className="grid gap-2 text-sm">
            {event.flexible_dates?.length > 0 && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4 shrink-0" />
                <span>
                  {event.flexible_dates.map(formatFlexibleDateText).filter(Boolean).join(', ')}
                </span>
              </div>
            )}
            {event.location && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>{event.location}</span>
              </div>
            )}
          </div>

          {event.participants?.length > 0 && (
            <div>
              <h4 className="text-sm font-medium flex items-center gap-1.5 mb-2">
                <Users className="h-4 w-4" /> Người tham dự ({event.participants.length})
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {event.participants.map((p) => (
                  <Link key={p.id} href={`/person/${p.id}`}>
                    <Badge
                      variant="outline"
                      className="text-xs hover:bg-accent cursor-pointer transition-colors"
                    >
                      {p.full_name}
                    </Badge>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {event.notes && (
            <div className="text-xs text-muted-foreground border-t pt-3 whitespace-pre-wrap">
              <p className="font-medium text-foreground mb-1">Ghi chú:</p>
              <p>{event.notes}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <GioInvitationDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        lineageName={lineage?.name || 'Gia Phả Dòng Họ'}
        defaultTitle={event.title || typeInfo?.label || 'Sự kiện dòng họ'}
        defaultSolarDate={defaultSolarStr}
        defaultLunarDate={defaultLunarStr}
        defaultLocation={event.location || lineage?.origin_location || ''}
        defaultNote={event.description || undefined}
      />
    </div>
  );
}
