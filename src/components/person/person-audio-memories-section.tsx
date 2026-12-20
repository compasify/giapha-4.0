'use client';

import { useState } from 'react';
import { Lock, Mic, Plus, X } from 'lucide-react';
import { MAX_AUDIO_MB, usePersonMedia } from '@/hooks/use-media';
import { AudioMemoryCard } from '@/components/person/audio-memory-card';
import { AudioMemoryComposer } from '@/components/person/audio-memory-composer';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

interface PersonAudioMemoriesSectionProps {
  personId: number;
  personName: string;
  isAlive?: boolean;
}

export function PersonAudioMemoriesSection({
  personId,
  personName,
  isAlive = false,
}: PersonAudioMemoriesSectionProps) {
  const { data, isLoading } = usePersonMedia(personId, 'audio');
  const [composerOpen, setComposerOpen] = useState(false);

  const items = data?.items ?? [];
  const canUpload = data?.can_upload ?? true;
  const hiddenCount = data?.hidden_count ?? 0;
  const maxAudioMb = data?.max_audio_mb ?? MAX_AUDIO_MB;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex flex-wrap items-center gap-2 text-base font-bold sm:text-lg">
          <Mic className="size-5 text-amber-600" />
          Ký ức âm thanh
          <span className="rounded-full bg-amber-100/80 px-2 py-0.5 text-xs font-semibold text-amber-900">
            {items.length}
          </span>
        </h2>

        {canUpload && (
          <Button
            type="button"
            size="sm"
            variant={composerOpen ? 'outline' : 'default'}
            className={
              composerOpen
                ? 'gap-1.5'
                : 'gap-1.5 bg-amber-700 text-white hover:bg-amber-800'
            }
            onClick={() => setComposerOpen((v) => !v)}
          >
            {composerOpen ? (
              <>
                <X className="size-3.5" />
                Đóng
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                Ghi âm / Tải lên
              </>
            )}
          </Button>
        )}
      </div>

      {composerOpen && (
        <div className="rounded-2xl border border-amber-200/80 bg-card p-4 shadow-sm sm:p-5">
          <AudioMemoryComposer
            mediableType="Person"
            mediableId={personId}
            defaultSpeaker={isAlive ? personName : ''}
            limits={data}
            onUploaded={() => setComposerOpen(false)}
            onCancel={() => setComposerOpen(false)}
          />
        </div>
      )}

      {hiddenCount > 0 && (
        <div className="flex items-center gap-2 rounded-xl border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <Lock className="size-3.5 shrink-0" />
          <span>
            Có <strong>{hiddenCount}</strong> bản ghi âm đang được bảo vệ theo quyền riêng tư của
            gia phả.
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card/70 px-5 py-7 text-center">
          <Mic className="mx-auto mb-2 size-7 text-amber-400" />
          <p className="text-sm font-medium text-muted-foreground">
            Chưa có ký ức âm thanh cho {personName}.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Lưu lại giọng nói, câu chuyện quê hương hoặc lời dặn dò của ông bà (tối đa {maxAudioMb}{' '}
            MB / bản ghi).
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <AudioMemoryCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}
