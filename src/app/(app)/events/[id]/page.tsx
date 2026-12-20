'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EventDetail } from '@/components/events/event-detail';

export default function EventDetailPage() {
  const params = useParams<{ id: string }>();
  const eventId = Number(params?.id ?? '0');

  if (!Number.isInteger(eventId) || eventId <= 0) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Button asChild variant="ghost" size="sm" className="gap-1">
          <Link href="/events">
            <ArrowLeft className="h-3.5 w-3.5" /> Về danh sách sự kiện
          </Link>
        </Button>
        <p className="text-sm text-destructive">Mã sự kiện không hợp lệ.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-2">
      <EventDetail eventId={eventId} />
    </div>
  );
}
