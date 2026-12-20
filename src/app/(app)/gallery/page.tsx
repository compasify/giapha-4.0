'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ImageIcon, Lock, Mic, Shield, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useLineages } from '@/hooks/use-lineages';
import { usePersons } from '@/hooks/use-persons';
import {
  AUDIO_PRIVACY_META,
  MAX_AUDIO_MB,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
  useDeleteMedia,
  useLineageMedia,
  useUploadMedia,
} from '@/hooks/use-media';
import type { GenealogyMedia, MediaPrivacyLevel } from '@/types/media';
import { AudioMemoryCard } from '@/components/person/audio-memory-card';
import { AudioMemoryComposer } from '@/components/person/audio-memory-composer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

type GalleryTab = 'all' | 'image' | 'audio';
type PrivacyFilter = 'all' | MediaPrivacyLevel;

function GalleryContent() {
  const searchParams = useSearchParams();
  const initialLineageParam = parseInt(searchParams.get('lineage_id') ?? '0', 10);
  const initialTabParam = searchParams.get('tab');

  const { data: lineages, isLoading: lineagesLoading } = useLineages();
  const [selectedLineageId, setSelectedLineageId] = useState<number>(
    Number.isFinite(initialLineageParam) && initialLineageParam > 0 ? initialLineageParam : 0,
  );

  const effectiveLineageId = useMemo(() => {
    if (selectedLineageId > 0) return selectedLineageId;
    return lineages?.[0]?.id ?? 0;
  }, [selectedLineageId, lineages]);

  const { data: mediaRes, isLoading: mediaLoading } = useLineageMedia(effectiveLineageId);
  const { data: personsRes } = usePersons(effectiveLineageId, { per_page: 500 });
  const uploadMut = useUploadMedia();
  const deleteMut = useDeleteMedia();

  const [tab, setTab] = useState<GalleryTab>(
    initialTabParam === 'audio' || initialTabParam === 'image' ? initialTabParam : 'all',
  );
  const [privacyFilter, setPrivacyFilter] = useState<PrivacyFilter>('all');
  const [audioDialogOpen, setAudioDialogOpen] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<GenealogyMedia | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GenealogyMedia | null>(null);

  const allMedia = useMemo(() => mediaRes?.data ?? [], [mediaRes?.data]);
  const meta = mediaRes?.meta;
  const canUpload = meta?.can_upload ?? true;
  const hiddenCount = meta?.hidden_count ?? 0;
  const maxAudioMb = meta?.max_audio_mb ?? MAX_AUDIO_MB;
  const maxImageMb = meta?.max_image_mb ?? MAX_IMAGE_MB;
  const maxImageBytes = maxImageMb * 1024 * 1024 || MAX_IMAGE_BYTES;

  const filteredMedia = useMemo(() => {
    if (privacyFilter === 'all') return allMedia;
    return allMedia.filter((m) => (m.privacy_level || 'lineage_default') === privacyFilter);
  }, [allMedia, privacyFilter]);

  const imageItems = useMemo(
    () => filteredMedia.filter((m) => m.media_type !== 'audio'),
    [filteredMedia],
  );
  const audioItems = useMemo(
    () => filteredMedia.filter((m) => m.media_type === 'audio'),
    [filteredMedia],
  );

  const persons = useMemo(() => personsRes?.data ?? [], [personsRes?.data]);
  const personOptions = useMemo(
    () => persons.map((p) => ({ id: p.id, full_name: p.full_name || `#${p.id}` })),
    [persons],
  );

  const personName = (id: number) =>
    persons.find((p) => p.id === id)?.full_name ?? `#${id}`;

  async function handleImageUpload(file: File) {
    if (!effectiveLineageId) return;
    if (file.size > maxImageBytes) {
      toast.error(`Ảnh vượt quá giới hạn ${maxImageMb} MB. Hãy nén ảnh nhỏ hơn trước khi tải lên.`);
      return;
    }

    try {
      const fd = new FormData();
      fd.append('medium[file]', file);
      fd.append('medium[mediable_type]', 'Lineage');
      fd.append('medium[mediable_id]', String(effectiveLineageId));
      fd.append('medium[media_type]', 'image');
      fd.append('medium[title]', file.name.replace(/\.[^.]+$/, ''));
      fd.append('medium[caption]', file.name);
      fd.append(
        'medium[privacy_level]',
        privacyFilter === 'all' ? 'lineage_default' : privacyFilter,
      );
      await uploadMut.mutateAsync(fd);
      toast.success('Đã tải ảnh lên thư viện');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Tải lên thất bại');
    }
  }

  async function confirmDeleteImage() {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync(deleteTarget.id);
      toast.success('Đã xóa tệp tư liệu');
      if (lightboxItem?.id === deleteTarget.id) setLightboxItem(null);
      setDeleteTarget(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không thể xóa');
    }
  }

  const showImages = tab === 'all' || tab === 'image';
  const showAudio = tab === 'all' || tab === 'audio';
  const ready = effectiveLineageId > 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Thư viện ảnh &amp; Ký ức âm thanh</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Lưu giữ hình ảnh tư liệu (≤ {maxImageMb} MB) và lời kể âm thanh dòng họ (≤ {maxAudioMb}{' '}
            MB / bản ghi).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lineagesLoading ? (
            <Skeleton className="h-9 w-52" />
          ) : (
            <Select
              value={effectiveLineageId > 0 ? String(effectiveLineageId) : ''}
              onValueChange={(v) => setSelectedLineageId(parseInt(v, 10))}
            >
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Chọn dòng họ" />
              </SelectTrigger>
              <SelectContent>
                {lineages?.map((l) => (
                  <SelectItem key={l.id} value={String(l.id)}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {ready && canUpload && (
            <>
              <Button
                type="button"
                size="sm"
                className="gap-1.5 bg-amber-700 text-white hover:bg-amber-800"
                onClick={() => setAudioDialogOpen(true)}
              >
                <Mic className="h-3.5 w-3.5" />
                Ghi âm / Tải âm thanh
              </Button>
              <label>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadMut.isPending}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageUpload(f);
                    e.target.value = '';
                  }}
                />
                <Button asChild size="sm" variant="outline" disabled={uploadMut.isPending}>
                  <span className="cursor-pointer gap-1.5">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadMut.isPending ? 'Đang tải...' : 'Tải ảnh'}
                  </span>
                </Button>
              </label>
            </>
          )}
        </div>
      </div>

      {ready && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border bg-muted/40 p-1">
            {(
              [
                ['all', `Tất cả (${filteredMedia.length})`],
                ['image', `Hình ảnh (${imageItems.length})`],
                ['audio', `Ký ức âm thanh (${audioItems.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  tab === id
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-muted-foreground" />
              <Select
                value={privacyFilter}
                onValueChange={(v) => setPrivacyFilter(v as PrivacyFilter)}
              >
                <SelectTrigger className="h-8 w-44 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Mọi quyền riêng tư</SelectItem>
                  <SelectItem value="lineage_default">
                    {AUDIO_PRIVACY_META.lineage_default.shortLabel}
                  </SelectItem>
                  <SelectItem value="members_only">
                    {AUDIO_PRIVACY_META.members_only.shortLabel}
                  </SelectItem>
                  <SelectItem value="editors_only">
                    {AUDIO_PRIVACY_META.editors_only.shortLabel}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {hiddenCount > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
                <Lock className="size-3.5 shrink-0" />
                Có {hiddenCount} mục đang ẩn theo quyền riêng tư
              </div>
            )}
          </div>
        </div>
      )}

      {lineagesLoading || (ready && mediaLoading) ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-xl" />
          ))}
        </div>
      ) : !ready ? (
        <div className="rounded-2xl border border-dashed py-16 text-center text-sm text-muted-foreground">
          Chưa có gia phả nào. Hãy tạo gia phả trước để quản lý thư viện tư liệu.
        </div>
      ) : filteredMedia.length === 0 ? (
        <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
          <ImageIcon className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm font-medium">
            {allMedia.length === 0
              ? 'Chưa có ảnh hay ký ức âm thanh nào.'
              : 'Không có tư liệu nào khớp bộ lọc quyền riêng tư hiện tại.'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tải lên ảnh dòng họ, hoặc ghi âm lời kể của ông bà (tối đa {maxAudioMb} MB / bản ghi).
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {showAudio && (audioItems.length > 0 || tab === 'audio') && (
            <section className="space-y-3">
              {tab === 'all' && (
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Mic className="size-4 text-amber-700" />
                  Ký ức âm thanh ({audioItems.length})
                </h2>
              )}
              {audioItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed px-6 py-12 text-center">
                  <Mic className="mx-auto mb-2 h-8 w-8 text-amber-400" />
                  <p className="text-sm text-muted-foreground">
                    Chưa có bản ghi âm nào. Bấm <strong>Ghi âm / Tải âm thanh</strong> để lưu lời kể
                    đầu tiên.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {audioItems.map((m) => (
                    <AudioMemoryCard
                      key={m.id}
                      item={m}
                      personLabel={
                        m.mediable_type === 'Person'
                          ? { id: m.mediable_id, name: personName(m.mediable_id) }
                          : null
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {showImages && (imageItems.length > 0 || tab === 'image') && (
            <section className="space-y-3">
              {tab === 'all' && (
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <ImageIcon className="size-4 text-emerald-700" />
                  Hình ảnh tư liệu ({imageItems.length})
                </h2>
              )}
              {imageItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed px-6 py-12 text-center">
                  <ImageIcon className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground">Chưa có hình ảnh nào.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                  {imageItems.map((m) => {
                    const privacy =
                      AUDIO_PRIVACY_META[m.privacy_level] ?? AUDIO_PRIVACY_META.lineage_default;
                    return (
                      <figure
                        key={m.id}
                        className="group relative overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow hover:shadow-md"
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxItem(m)}
                          className="block w-full text-left"
                        >
                          {m.file_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={m.file_url}
                              alt={m.caption || m.title || 'Ảnh'}
                              className="aspect-square w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex aspect-square items-center justify-center bg-muted">
                              <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
                            </div>
                          )}
                        </button>

                        {m.can_manage !== false && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(m)}
                            title="Xóa ảnh"
                            className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white opacity-0 transition hover:bg-rose-600 group-hover:opacity-100"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}

                        <figcaption className="space-y-1 p-2.5">
                          <p className="truncate text-xs font-medium">
                            {m.title || m.caption || 'Không tiêu đề'}
                          </p>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-[10px] text-muted-foreground">
                              {m.mediable_type === 'Person' ? (
                                <Link
                                  href={`/person/${m.mediable_id}`}
                                  className="hover:text-primary hover:underline"
                                >
                                  {personName(m.mediable_id)}
                                </Link>
                              ) : m.mediable_type === 'Lineage' ? (
                                'Dòng họ'
                              ) : (
                                m.mediable_type
                              )}
                            </span>
                            <Badge
                              variant="outline"
                              className={cn('h-4 shrink-0 px-1.5 text-[9px]', privacy.badgeClass)}
                            >
                              {privacy.shortLabel}
                            </Badge>
                          </div>
                        </figcaption>
                      </figure>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Audio Composer Dialog */}
      <Dialog open={audioDialogOpen} onOpenChange={setAudioDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mic className="size-5 text-amber-700" />
              Ghi âm / Tải ký ức âm thanh
            </DialogTitle>
          </DialogHeader>
          {effectiveLineageId > 0 && (
            <AudioMemoryComposer
              mediableType="Lineage"
              mediableId={effectiveLineageId}
              persons={personOptions}
              limits={meta}
              onUploaded={() => {
                setAudioDialogOpen(false);
                setTab('audio');
              }}
              onCancel={() => setAudioDialogOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Lightbox Viewer */}
      <Dialog open={Boolean(lightboxItem)} onOpenChange={(o) => !o && setLightboxItem(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {lightboxItem?.title || lightboxItem?.caption || 'Xem hình ảnh'}
            </DialogTitle>
          </DialogHeader>
          {lightboxItem?.file_url && (
            <div className="flex justify-center overflow-hidden rounded-lg bg-muted/40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxItem.file_url}
                alt={lightboxItem.title || lightboxItem.caption || 'Ảnh'}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {lightboxItem?.mediable_type === 'Person' ? (
                <Link
                  href={`/person/${lightboxItem.mediable_id}`}
                  className="font-medium text-primary hover:underline"
                >
                  Hồ sơ: {personName(lightboxItem.mediable_id)}
                </Link>
              ) : (
                'Thư viện chung của dòng họ'
              )}
            </span>
            {lightboxItem?.created_at && (
              <span>Tải lên: {new Date(lightboxItem.created_at).toLocaleDateString('vi-VN')}</span>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa tệp tư liệu?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleteTarget?.title || deleteTarget?.caption || 'Ảnh'}” sẽ bị xóa khỏi thư viện gia
              phả.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteImage}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              {deleteMut.isPending ? 'Đang xóa...' : 'Xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function GalleryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square rounded-xl" />
            ))}
          </div>
        </div>
      }
    >
      <GalleryContent />
    </Suspense>
  );
}
