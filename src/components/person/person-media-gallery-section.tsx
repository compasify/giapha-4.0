'use client';

import { useState } from 'react';
import { ImageIcon, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
  useDeleteMedia,
  usePersonMedia,
  useUploadMedia,
} from '@/hooks/use-media';
import type { GenealogyMedia } from '@/types/media';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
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

interface PersonMediaGallerySectionProps {
  personId: number;
  personName: string;
}

export function PersonMediaGallerySection({
  personId,
  personName,
}: PersonMediaGallerySectionProps) {
  const { data, isLoading } = usePersonMedia(personId, 'image');
  const uploadMut = useUploadMedia();
  const deleteMut = useDeleteMedia();

  const [lightboxItem, setLightboxItem] = useState<GenealogyMedia | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GenealogyMedia | null>(null);

  const items = data?.items ?? [];
  const canUpload = data?.can_upload ?? true;
  const maxImageMb = data?.max_image_mb ?? MAX_IMAGE_MB;
  const maxImageBytes = maxImageMb * 1024 * 1024 || MAX_IMAGE_BYTES;

  async function handleImageUpload(file: File) {
    if (file.size > maxImageBytes) {
      toast.error(`Ảnh vượt quá giới hạn ${maxImageMb} MB. Vui lòng chọn ảnh nhẹ hơn.`);
      return;
    }

    const fd = new FormData();
    fd.append('medium[file]', file);
    fd.append('medium[mediable_type]', 'Person');
    fd.append('medium[mediable_id]', String(personId));
    fd.append('medium[media_type]', 'image');
    fd.append('medium[title]', file.name.replace(/\.[^.]+$/, ''));
    fd.append('medium[caption]', file.name);
    fd.append('medium[privacy_level]', 'lineage_default');

    try {
      await uploadMut.mutateAsync(fd);
      toast.success('Đã tải ảnh lên hồ sơ');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Tải ảnh lên thất bại');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync(deleteTarget.id);
      toast.success('Đã xóa hình ảnh');
      if (lightboxItem?.id === deleteTarget.id) setLightboxItem(null);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa ảnh');
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold sm:text-lg">
          <ImageIcon className="size-5 text-emerald-700" />
          Hình ảnh tư liệu
          <span className="rounded-full bg-emerald-100/80 px-2 py-0.5 text-xs font-semibold text-emerald-900">
            {items.length}
          </span>
        </h2>

        {canUpload && (
          <label>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadMut.isPending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImageUpload(file);
                e.target.value = '';
              }}
            />
            <Button asChild size="sm" variant="outline" disabled={uploadMut.isPending}>
              <span className="cursor-pointer gap-1.5">
                <Upload className="size-3.5" />
                {uploadMut.isPending ? 'Đang tải...' : 'Tải ảnh lên'}
              </span>
            </Button>
          </label>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card/70 px-5 py-7 text-center">
          <ImageIcon className="mx-auto mb-2 size-7 text-muted-foreground/40" />
          <p className="text-sm font-medium text-muted-foreground">
            Chưa có hình ảnh tư liệu cho {personName}.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tải lên ảnh chân dung, ảnh kỷ niệm hoặc giấy tờ cổ (tối đa {maxImageMb} MB / ảnh).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item) => (
            <figure
              key={item.id}
              className="group relative overflow-hidden rounded-xl border bg-card shadow-2xs transition hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => setLightboxItem(item)}
                className="block w-full text-left"
              >
                {item.file_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.file_url}
                    alt={item.title || item.caption || 'Ảnh tư liệu'}
                    className="aspect-square w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex aspect-square items-center justify-center bg-muted">
                    <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
                  </div>
                )}
              </button>
              {item.can_manage !== false && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  title="Xóa ảnh"
                  className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white opacity-0 transition hover:bg-rose-600 group-hover:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
              <figcaption className="p-2">
                <p className="truncate text-xs font-medium">
                  {item.title || item.caption || 'Không tiêu đề'}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      <Dialog open={Boolean(lightboxItem)} onOpenChange={(o) => !o && setLightboxItem(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{lightboxItem?.title || lightboxItem?.caption || 'Xem ảnh'}</DialogTitle>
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
          {lightboxItem?.description && (
            <p className="text-sm text-muted-foreground">{lightboxItem.description}</p>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa hình ảnh?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleteTarget?.title || deleteTarget?.caption || 'Hình ảnh'}” sẽ bị xóa khỏi hồ sơ
              thành viên.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              {deleteMut.isPending ? 'Đang xóa...' : 'Xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
