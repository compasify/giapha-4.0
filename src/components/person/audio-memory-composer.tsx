'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Globe,
  Lock,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Upload,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AUDIO_ACCEPT,
  AUDIO_PRIVACY_META,
  MAX_AUDIO_BYTES,
  MAX_AUDIO_MB,
  MAX_RECORD_SECONDS,
  formatAudioDuration,
  formatFileSize,
  useUploadMedia,
} from '@/hooks/use-media';
import type { MediaLimitsMeta, MediaPrivacyLevel } from '@/types/media';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type ComposerMode = 'record' | 'upload';
type RecordState = 'idle' | 'recording' | 'paused' | 'ready';

const RECORD_BITRATE_BPS = 32_000;

const MIME_CANDIDATES: Array<{ mime: string; ext: string }> = [
  { mime: 'audio/webm;codecs=opus', ext: 'webm' },
  { mime: 'audio/webm', ext: 'webm' },
  { mime: 'audio/mp4', ext: 'm4a' },
  { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
  { mime: 'audio/ogg', ext: 'ogg' },
];

function pickRecorderMime(): { mime: string; ext: string } | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return null;
  for (const cand of MIME_CANDIDATES) {
    if (
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(cand.mime)
    ) {
      return cand;
    }
  }
  return { mime: '', ext: 'webm' };
}

function extFromMime(mime: string, fallback = 'webm'): string {
  const lower = mime.toLowerCase();
  if (lower.includes('mp4') || lower.includes('aac') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('wav')) return 'wav';
  return fallback;
}

export interface AudioMemoryComposerProps {
  mediableType: 'Person' | 'Lineage';
  mediableId: number;
  defaultSpeaker?: string;
  persons?: Array<{ id: number; full_name: string }>;
  limits?: MediaLimitsMeta;
  onUploaded?: () => void;
  onCancel?: () => void;
}

export function AudioMemoryComposer({
  mediableType,
  mediableId,
  defaultSpeaker = '',
  persons,
  limits,
  onUploaded,
  onCancel,
}: AudioMemoryComposerProps) {
  const uploadMut = useUploadMedia();

  const maxAudioMb = limits?.max_audio_mb ?? MAX_AUDIO_MB;
  const maxAudioBytes = maxAudioMb * 1024 * 1024 || MAX_AUDIO_BYTES;
  const maxRecordSeconds = limits?.max_record_seconds ?? MAX_RECORD_SECONDS;
  const safeRecordStopBytes = Math.floor(maxAudioBytes * 0.95);

  const canRecord =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const [mode, setMode] = useState<ComposerMode>(canRecord ? 'record' : 'upload');
  const [recordState, setRecordState] = useState<RecordState>('idle');
  const [recordError, setRecordError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [liveBytes, setLiveBytes] = useState(0);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [durationSeconds, setDurationSeconds] = useState<number | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [targetValue, setTargetValue] = useState<string>(
    mediableType === 'Person' ? `Person:${mediableId}` : `Lineage:${mediableId}`,
  );
  const [title, setTitle] = useState('');
  const [speakerName, setSpeakerName] = useState(defaultSpeaker);
  const [recordedAt, setRecordedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [privacyLevel, setPrivacyLevel] = useState<MediaPrivacyLevel>('lineage_default');
  const [transcript, setTranscript] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const bytesRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const previewUrlRef = useRef<string | null>(null);

  function clearTimer() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  function replacePreviewUrl(next: string | null) {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = next;
    setPreviewUrl(next);
  }

  function resetAudio() {
    clearTimer();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      } catch {
        // ignore stop error
      }
    }
    recorderRef.current = null;
    stopStream();
    chunksRef.current = [];
    bytesRef.current = 0;
    elapsedRef.current = 0;
    setRecordState('idle');
    setElapsedSeconds(0);
    setLiveBytes(0);
    setAudioFile(null);
    setDurationSeconds(null);
    setFileError(null);
    replacePreviewUrl(null);
  }

  useEffect(() => {
    return () => {
      clearTimer();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.onstop = null;
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopStream();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  function stopRecording() {
    clearTimer();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      stopStream();
    }
  }

  function startTimer() {
    clearTimer();
    timerRef.current = window.setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
      if (elapsedRef.current >= maxRecordSeconds) {
        stopRecording();
        toast.info(
          `Đã đạt giới hạn ${formatAudioDuration(maxRecordSeconds) ?? `${maxRecordSeconds}s`}, tự động dừng ghi âm.`,
        );
      }
    }, 1000);
  }

  async function startRecording() {
    setRecordError(null);
    setFileError(null);
    resetAudio();

    if (!canRecord) {
      setRecordError(
        'Trình duyệt hiện tại không hỗ trợ ghi âm trực tiếp. Hãy chọn tab Tải tệp âm thanh.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const choice = pickRecorderMime();
      const opts: MediaRecorderOptions = { audioBitsPerSecond: RECORD_BITRATE_BPS };
      if (choice?.mime) opts.mimeType = choice.mime;

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, opts);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      recorderRef.current = recorder;
      chunksRef.current = [];
      bytesRef.current = 0;
      elapsedRef.current = 0;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
          bytesRef.current += ev.data.size;
          setLiveBytes(bytesRef.current);
          if (bytesRef.current >= safeRecordStopBytes && recorder.state !== 'inactive') {
            stopRecording();
            toast.info(
              `Đã gần chạm giới hạn ${maxAudioMb} MB, tự động dừng để tệp luôn hợp lệ.`,
            );
          }
        }
      };

      recorder.onstop = () => {
        clearTimer();
        stopStream();
        const actualMime = recorder.mimeType || choice?.mime || 'audio/webm';
        const ext = extFromMime(actualMime, choice?.ext || 'webm');
        const blob = new Blob(chunksRef.current, {
          type: actualMime.split(';')[0] || 'audio/webm',
        });
        if (blob.size === 0) {
          setRecordState('idle');
          setRecordError('Bản ghi trống, vui lòng thử lại.');
          return;
        }
        const fileName = `ky-uc-${Date.now()}.${ext}`;
        const file = new File([blob], fileName, { type: blob.type });
        if (file.size > maxAudioBytes) {
          setFileError(
            `Bản ghi nặng ${formatFileSize(file.size)}, vượt giới hạn ${maxAudioMb} MB. Hãy ghi ngắn hơn.`,
          );
          setRecordState('idle');
          return;
        }
        setAudioFile(file);
        setDurationSeconds(Math.max(1, elapsedRef.current));
        replacePreviewUrl(URL.createObjectURL(blob));
        setRecordState('ready');
      };

      recorder.start(1000);
      setRecordState('recording');
      startTimer();
    } catch (err) {
      stopStream();
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Bạn chưa cấp quyền micro cho trình duyệt. Hãy bật quyền micro hoặc chọn tab Tải tệp âm thanh.'
          : 'Không thể khởi động micro. Vui lòng kiểm tra thiết bị hoặc chọn tab Tải tệp âm thanh.';
      setRecordError(msg);
    }
  }

  function pauseRecording() {
    const rec = recorderRef.current;
    if (!rec || rec.state !== 'recording') return;
    if (typeof rec.pause === 'function') {
      rec.pause();
      clearTimer();
      setRecordState('paused');
    }
  }

  function resumeRecording() {
    const rec = recorderRef.current;
    if (!rec || rec.state !== 'paused') return;
    if (typeof rec.resume === 'function') {
      rec.resume();
      setRecordState('recording');
      startTimer();
    }
  }

  function handleFilePicked(file: File | undefined) {
    setFileError(null);
    if (!file) return;
    if (file.size > maxAudioBytes) {
      setAudioFile(null);
      replacePreviewUrl(null);
      setDurationSeconds(null);
      const msg = `Tệp ${file.name} nặng ${formatFileSize(file.size)}, vượt giới hạn ${maxAudioMb} MB. Hãy cắt ngắn hoặc nén tệp (MP3/M4A 32–64 kbps).`;
      setFileError(msg);
      toast.error(msg);
      return;
    }

    const url = URL.createObjectURL(file);
    setAudioFile(file);
    replacePreviewUrl(url);

    const probe = new Audio();
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        setDurationSeconds(Math.round(probe.duration));
      }
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!audioFile) {
      toast.error('Hãy ghi âm hoặc chọn một tệp âm thanh trước khi lưu.');
      return;
    }
    if (!title.trim()) {
      toast.error('Vui lòng nhập tiêu đề cho ký ức âm thanh.');
      return;
    }
    if (audioFile.size > maxAudioBytes) {
      toast.error(`Tệp vượt quá giới hạn ${maxAudioMb} MB.`);
      return;
    }

    let finalType = mediableType;
    let finalId = mediableId;
    if (persons && targetValue.includes(':')) {
      const [t, idStr] = targetValue.split(':');
      if ((t === 'Person' || t === 'Lineage') && Number(idStr) > 0) {
        finalType = t;
        finalId = Number(idStr);
      }
    }

    const fd = new FormData();
    fd.append('medium[file]', audioFile);
    fd.append('medium[mediable_type]', finalType);
    fd.append('medium[mediable_id]', String(finalId));
    fd.append('medium[media_type]', 'audio');
    fd.append('medium[title]', title.trim());
    fd.append('medium[privacy_level]', privacyLevel);
    if (speakerName.trim()) fd.append('medium[speaker_name]', speakerName.trim());
    if (recordedAt) fd.append('medium[recorded_at]', recordedAt);
    if (durationSeconds != null && durationSeconds >= 0) {
      fd.append('medium[duration_seconds]', String(Math.min(3600, Math.round(durationSeconds))));
    }
    if (transcript.trim()) fd.append('medium[transcript]', transcript.trim());

    try {
      await uploadMut.mutateAsync(fd);
      toast.success('Đã lưu ký ức âm thanh');
      resetAudio();
      setTitle('');
      setTranscript('');
      onUploaded?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể tải lên ký ức âm thanh');
    }
  }

  const isBusyRecording = recordState === 'recording' || recordState === 'paused';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border bg-muted/60 p-0.5">
          <button
            type="button"
            disabled={isBusyRecording}
            onClick={() => {
              resetAudio();
              setMode('record');
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              mode === 'record'
                ? 'bg-background text-amber-900 shadow-2xs dark:text-amber-300'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Mic className="size-3.5" />
            Ghi âm trực tiếp
          </button>
          <button
            type="button"
            disabled={isBusyRecording}
            onClick={() => {
              resetAudio();
              setMode('upload');
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              mode === 'upload'
                ? 'bg-background text-amber-900 shadow-2xs dark:text-amber-300'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Upload className="size-3.5" />
            Tải tệp âm thanh
          </button>
        </div>

        <span className="rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
          Tối đa {maxAudioMb} MB / bản ghi (~{Math.max(1, Math.round(maxRecordSeconds / 60))} phút ghi trực tiếp)
        </span>
      </div>

      {/* Audio capture / picker box */}
      {mode === 'record' ? (
        <div className="space-y-3 rounded-2xl border border-amber-200/70 bg-amber-50/40 p-4 dark:bg-amber-950/20">
          {recordError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{recordError}</span>
            </div>
          )}

          {recordState === 'idle' && (
            <div className="flex flex-col items-center gap-2 py-2 text-center">
              <p className="text-xs text-muted-foreground">
                Thu âm giọng nói gọn nhẹ (~32 kbps) — phù hợp lời kể ông bà, dặn dò con cháu.
              </p>
              <Button
                type="button"
                onClick={startRecording}
                disabled={!canRecord}
                className="gap-2 bg-rose-600 text-white hover:bg-rose-700"
                size="sm"
              >
                <Mic className="size-4" />
                Bắt đầu ghi âm
              </Button>
            </div>
          )}

          {(recordState === 'recording' || recordState === 'paused') && (
            <div className="flex flex-col items-center gap-3 py-1">
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    'size-3 rounded-full',
                    recordState === 'recording'
                      ? 'animate-pulse bg-rose-600'
                      : 'bg-amber-500',
                  )}
                />
                <span className="font-mono text-lg font-bold">
                  {formatAudioDuration(elapsedSeconds) ?? '00:00'}
                  <span className="text-xs font-normal text-muted-foreground">
                    {' '}
                    / {formatAudioDuration(maxRecordSeconds)}
                  </span>
                </span>
                <span className="rounded-md bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground ring-1 ring-border">
                  {formatFileSize(liveBytes) ?? '0 KB'} / {maxAudioMb} MB
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {recordState === 'recording' ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={pauseRecording}
                    className="gap-1.5 bg-background"
                  >
                    <Pause className="size-3.5" />
                    Tạm dừng
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resumeRecording}
                    className="gap-1.5 bg-background"
                  >
                    <Play className="size-3.5" />
                    Tiếp tục
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={stopRecording}
                  className="gap-1.5 bg-stone-900 text-white hover:bg-stone-800"
                >
                  <Square className="size-3.5 fill-current" />
                  Dừng &amp; nghe lại
                </Button>
              </div>
            </div>
          )}

          {recordState === 'ready' && previewUrl && audioFile && (
            <div className="space-y-2">
              <audio controls preload="metadata" src={previewUrl} className="h-10 w-full" />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  Thời lượng: <strong>{formatAudioDuration(durationSeconds) ?? '—'}</strong> · Dung
                  lượng: <strong>{formatFileSize(audioFile.size)}</strong>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetAudio}
                  className="h-7 gap-1 text-xs"
                >
                  <RotateCcw className="size-3.5" />
                  Ghi lại
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-dashed bg-muted/30 p-4">
          <div className="flex flex-col items-center gap-2 text-center">
            <label className="cursor-pointer">
              <input
                type="file"
                accept={AUDIO_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  handleFilePicked(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <span className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-background px-4 py-2 text-xs font-semibold text-amber-900 shadow-2xs transition hover:bg-amber-50 dark:text-amber-300">
                <Upload className="size-4" />
                {audioFile ? 'Đổi tệp âm thanh khác' : 'Chọn tệp MP3, M4A, WebM, OGG, WAV...'}
              </span>
            </label>
            <p className="text-[11px] text-muted-foreground">
              Chỉ nhận tệp âm thanh tối đa <strong>{maxAudioMb} MB</strong> (khuyên dùng MP3/M4A 32–64 kbps).
            </p>
          </div>

          {fileError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{fileError}</span>
            </div>
          )}

          {previewUrl && audioFile && !fileError && (
            <div className="space-y-1.5 rounded-xl border bg-background p-3">
              <p className="truncate text-xs font-semibold">{audioFile.name}</p>
              <audio controls preload="metadata" src={previewUrl} className="h-10 w-full" />
              <p className="text-[11px] text-muted-foreground">
                Dung lượng: <strong>{formatFileSize(audioFile.size)}</strong>
                {durationSeconds != null && (
                  <>
                    {' '}
                    · Thời lượng: <strong>{formatAudioDuration(durationSeconds)}</strong>
                  </>
                )}
              </p>
            </div>
          )}
        </div>
      )}

      {mode === 'record' && fileError && (
        <p className="text-xs text-rose-700">{fileError}</p>
      )}

      {/* Optional target selector when opened from Gallery */}
      {persons && persons.length > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor="audio-target" className="text-xs font-semibold">
            Gắn với
          </Label>
          <select
            id="audio-target"
            value={targetValue}
            onChange={(e) => setTargetValue(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-2xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value={`Lineage:${mediableId}`}>Toàn dòng họ (Thư viện chung)</option>
            {persons.map((p) => (
              <option key={p.id} value={`Person:${p.id}`}>
                {p.full_name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="audio-title" className="text-xs font-semibold">
            Tiêu đề ký ức <span className="text-rose-600">*</span>
          </Label>
          <Input
            id="audio-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Chuyện ông nội kể về quê cũ năm 1965"
            maxLength={160}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="audio-speaker" className="text-xs font-semibold">
            Người kể / Giọng nói
          </Label>
          <Input
            id="audio-speaker"
            value={speakerName}
            onChange={(e) => setSpeakerName(e.target.value)}
            placeholder="VD: Cụ Nguyễn Văn A"
            maxLength={120}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="audio-date" className="text-xs font-semibold">
            Ngày ghi âm / mốc kỷ niệm
          </Label>
          <Input
            id="audio-date"
            type="date"
            value={recordedAt}
            onChange={(e) => setRecordedAt(e.target.value)}
          />
        </div>
      </div>

      {/* 3-tier Privacy selector */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold">Quyền riêng tư</Label>
        <div className="grid gap-2 sm:grid-cols-3">
          {(['lineage_default', 'members_only', 'editors_only'] as MediaPrivacyLevel[]).map(
            (level) => {
              const meta = AUDIO_PRIVACY_META[level];
              const Icon =
                level === 'lineage_default' ? Globe : level === 'members_only' ? Users : Lock;
              const selected = privacyLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPrivacyLevel(level)}
                  className={cn(
                    'rounded-xl border p-2.5 text-left transition',
                    selected
                      ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-400/50 dark:bg-amber-950/30'
                      : 'border-border bg-background hover:border-foreground/30',
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Icon className="size-3.5 text-amber-700" />
                    {meta.shortLabel}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                    {meta.description}
                  </p>
                </button>
              );
            },
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="audio-transcript" className="text-xs font-semibold">
          Tóm tắt / Lời kể dạng chữ (tùy chọn)
        </Label>
        <Textarea
          id="audio-transcript"
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Ghi ngắn nội dung chính để con cháu dễ đọc lại..."
          rows={3}
          maxLength={5000}
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={uploadMut.isPending}
          >
            Hủy
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          disabled={!audioFile || !title.trim() || uploadMut.isPending || isBusyRecording}
          className="gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800"
        >
          {uploadMut.isPending ? 'Đang lưu...' : 'Lưu ký ức âm thanh'}
        </Button>
      </div>
    </form>
  );
}
