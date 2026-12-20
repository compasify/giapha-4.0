'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Edit2,
  Globe,
  Lock,
  Mic,
  Trash2,
  User,
  Users,
  Volume2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AUDIO_PRIVACY_META,
  formatAudioDuration,
  formatFileSize,
  useDeleteMedia,
  useUpdateMedia,
} from '@/hooks/use-media';
import type { GenealogyMedia, MediaPrivacyLevel } from '@/types/media';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogFooter,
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

interface AudioMemoryCardProps {
  item: GenealogyMedia;
  personLabel?: { id: number; name: string } | null;
}

function PrivacyIcon({ level }: { level: MediaPrivacyLevel }) {
  if (level === 'members_only') return <Users className="size-3" />;
  if (level === 'editors_only') return <Lock className="size-3" />;
  return <Globe className="size-3" />;
}

export function AudioMemoryCard({ item, personLabel }: AudioMemoryCardProps) {
  const updateMut = useUpdateMedia();
  const deleteMut = useDeleteMedia();

  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [title, setTitle] = useState(item.title || '');
  const [speakerName, setSpeakerName] = useState(item.speaker_name || '');
  const [recordedAt, setRecordedAt] = useState(item.recorded_at || '');
  const [privacyLevel, setPrivacyLevel] = useState<MediaPrivacyLevel>(
    item.privacy_level || 'lineage_default',
  );
  const [transcript, setTranscript] = useState(item.transcript || item.caption || '');

  const privacy = AUDIO_PRIVACY_META[item.privacy_level] ?? AUDIO_PRIVACY_META.lineage_default;
  const durationLabel = formatAudioDuration(item.duration_seconds);
  const sizeLabel = formatFileSize(item.file_size_bytes);
  const textBody = (item.transcript || item.caption || item.description || '').trim();
  const canManage = item.can_manage ?? true;

  function openEdit() {
    setTitle(item.title || '');
    setSpeakerName(item.speaker_name || '');
    setRecordedAt(item.recorded_at || '');
    setPrivacyLevel(item.privacy_level || 'lineage_default');
    setTranscript(item.transcript || item.caption || item.description || '');
    setEditOpen(true);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await updateMut.mutateAsync({
        id: item.id,
        title: title.trim(),
        speaker_name: speakerName.trim(),
        recorded_at: recordedAt || null,
        privacy_level: privacyLevel,
        transcript: transcript.trim(),
      });
      toast.success('Đã cập nhật ký ức âm thanh');
      setEditOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể cập nhật');
    }
  }

  async function handleQuickPrivacyChange(nextLevel: MediaPrivacyLevel) {
    try {
      await updateMut.mutateAsync({
        id: item.id,
        privacy_level: nextLevel,
      });
      toast.success('Đã cập nhật quyền riêng tư');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể cập nhật quyền riêng tư');
    }
  }

  async function handleDelete() {
    try {
      await deleteMut.mutateAsync(item.id);
      toast.success('Đã xóa ký ức âm thanh');
      setDeleteOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa');
    }
  }

  return (
    <>
      <article className="rounded-2xl border border-amber-200/70 bg-gradient-to-br from-amber-50/40 to-card p-4 shadow-2xs transition hover:border-amber-300/90 hover:shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              <Volume2 className="size-5" />
            </span>
            <div className="min-w-0 space-y-1">
              <h4 className="text-sm font-bold leading-snug">
                {item.title || item.caption || 'Bản ghi âm kỷ niệm'}
              </h4>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium',
                    privacy.badgeClass,
                  )}
                  title={privacy.description}
                >
                  <PrivacyIcon level={item.privacy_level} />
                  {privacy.shortLabel}
                </span>
                {durationLabel && (
                  <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground/80">
                    {durationLabel}
                  </span>
                )}
                {sizeLabel && (
                  <span className="rounded-full bg-muted px-2 py-0.5">{sizeLabel}</span>
                )}
                {item.speaker_name && (
                  <span className="inline-flex items-center gap-1">
                    <Mic className="size-3 text-amber-700" />
                    {item.speaker_name}
                  </span>
                )}
                {item.recorded_at && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="size-3" />
                    {item.recorded_at}
                  </span>
                )}
                {personLabel && (
                  <Link
                    href={`/person/${personLabel.id}`}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    <User className="size-3" />
                    {personLabel.name}
                  </Link>
                )}
              </div>
            </div>
          </div>

          {canManage && (
            <div className="flex shrink-0 items-center gap-1">
              <select
                aria-label="Quyền riêng tư"
                value={item.privacy_level || 'lineage_default'}
                disabled={updateMut.isPending}
                onChange={(e) =>
                  handleQuickPrivacyChange(e.target.value as MediaPrivacyLevel)
                }
                className="hidden h-7 rounded-md border border-input bg-background px-1.5 text-[11px] text-muted-foreground sm:inline-block"
              >
                {(['lineage_default', 'members_only', 'editors_only'] as MediaPrivacyLevel[]).map(
                  (lvl) => (
                    <option key={lvl} value={lvl}>
                      {AUDIO_PRIVACY_META[lvl].shortLabel}
                    </option>
                  ),
                )}
              </select>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-amber-800"
                onClick={openEdit}
                title="Chỉnh sửa thông tin & quyền riêng tư"
              >
                <Edit2 className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-rose-600"
                onClick={() => setDeleteOpen(true)}
                title="Xóa bản ghi"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          )}
        </div>

        <div className="mt-3">
          {item.file_url ? (
            <audio
              controls
              preload="metadata"
              src={item.file_url}
              className="h-10 w-full"
            />
          ) : (
            <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              Không tìm thấy đường dẫn tệp âm thanh.
            </p>
          )}
        </div>

        {textBody && (
          <div className="mt-2.5 border-t pt-2">
            <button
              type="button"
              onClick={() => setTranscriptOpen((v) => !v)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-amber-800 hover:text-amber-900 dark:text-amber-400"
            >
              <span>Tóm tắt / Lời kể</span>
              {transcriptOpen ? (
                <ChevronUp className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </button>
            {transcriptOpen && (
              <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                {textBody}
              </p>
            )}
          </div>
        )}
      </article>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Chỉnh sửa ký ức âm thanh</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor={`edit-audio-title-${item.id}`} className="text-xs font-semibold">
                Tiêu đề
              </Label>
              <Input
                id={`edit-audio-title-${item.id}`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={`edit-audio-speaker-${item.id}`} className="text-xs font-semibold">
                  Người kể
                </Label>
                <Input
                  id={`edit-audio-speaker-${item.id}`}
                  value={speakerName}
                  onChange={(e) => setSpeakerName(e.target.value)}
                  maxLength={120}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`edit-audio-date-${item.id}`} className="text-xs font-semibold">
                  Ngày ghi / mốc thời gian
                </Label>
                <Input
                  id={`edit-audio-date-${item.id}`}
                  type="date"
                  value={recordedAt}
                  onChange={(e) => setRecordedAt(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`edit-audio-privacy-${item.id}`} className="text-xs font-semibold">
                Quyền riêng tư
              </Label>
              <select
                id={`edit-audio-privacy-${item.id}`}
                value={privacyLevel}
                onChange={(e) => setPrivacyLevel(e.target.value as MediaPrivacyLevel)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                {(['lineage_default', 'members_only', 'editors_only'] as MediaPrivacyLevel[]).map(
                  (lvl) => (
                    <option key={lvl} value={lvl}>
                      {AUDIO_PRIVACY_META[lvl].label}
                    </option>
                  ),
                )}
              </select>
            </div>
            <div className="space-y-1">
              <Label
                htmlFor={`edit-audio-transcript-${item.id}`}
                className="text-xs font-semibold"
              >
                Tóm tắt / Lời kể dạng chữ
              </Label>
              <Textarea
                id={`edit-audio-transcript-${item.id}`}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={4}
                maxLength={5000}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={updateMut.isPending}>
                {updateMut.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa ký ức âm thanh?</AlertDialogTitle>
            <AlertDialogDescription>
              Bản ghi “{item.title || 'Bản ghi âm kỷ niệm'}” sẽ bị xóa vĩnh viễn khỏi hồ sơ dòng họ
              và không thể khôi phục.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              {deleteMut.isPending ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
