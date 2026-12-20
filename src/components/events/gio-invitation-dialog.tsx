'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DEFAULT_GIO_MESSAGE,
  downloadGioInvitationPng,
  renderGioInvitationCanvas,
  type GioInvitationTheme,
} from '@/lib/export/gio-invitation-card';

export interface GioInvitationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lineageName: string;
  defaultTitle?: string;
  defaultLunarDate?: string;
  defaultSolarDate?: string;
  defaultTime?: string;
  defaultLocation?: string;
  defaultHost?: string;
  defaultNote?: string;
}

function GioInvitationEditor({
  onClose,
  lineageName,
  defaultTitle,
  defaultLunarDate,
  defaultSolarDate,
  defaultTime,
  defaultLocation,
  defaultHost,
  defaultNote,
}: Omit<GioInvitationDialogProps, 'open' | 'onOpenChange'> & { onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [theme, setTheme] = useState<GioInvitationTheme>('hoang-kim');
  const [title, setTitle] = useState(defaultTitle || `Lễ Giỗ & Họp Mặt ${lineageName}`);
  const [lunarDate, setLunarDate] = useState(defaultLunarDate || '');
  const [solarDate, setSolarDate] = useState(defaultSolarDate || '');
  const [timeText, setTimeText] = useState(defaultTime || '09:30 sáng');
  const [location, setLocation] = useState(defaultLocation || `Tại Nhà thờ ${lineageName}`);
  const [host, setHost] = useState(defaultHost || '');
  const [note, setNote] = useState(defaultNote || DEFAULT_GIO_MESSAGE);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const fullMessage = host.trim()
      ? `${note.trim() || DEFAULT_GIO_MESSAGE} (Đăng cai: ${host.trim()})`
      : note.trim() || DEFAULT_GIO_MESSAGE;

    const footerBrand = host.trim()
      ? `Chủ lễ / Đăng cai: ${host.trim()} · Gia Phả 365`
      : 'Trân trọng kính mời! · Gia Phả 365';

    try {
      renderGioInvitationCanvas(canvas, {
        theme,
        lineageName: lineageName || 'Gia Phả Dòng Họ',
        title,
        solarDate,
        lunarDate,
        timeText,
        location,
        message: fullMessage,
        footerBrand,
      });
    } catch {
      // Canvas context unavailable in non-browser environment
    }
  }, [theme, lineageName, title, lunarDate, solarDate, timeText, location, host, note]);

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      downloadGioInvitationPng(canvas, `thiep-moi-gio-${Date.now()}.png`);
      toast.success('Đã tải ảnh thiệp mời PNG — gửi ngay vào nhóm Zalo dòng họ!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể xuất ảnh PNG');
    }
  }

  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={theme === 'hoang-kim' ? 'default' : 'outline'}
              className="flex-1 text-xs"
              onClick={() => setTheme('hoang-kim')}
            >
              Nền Hoàng Kim
            </Button>
            <Button
              type="button"
              size="sm"
              variant={theme === 'son-son' ? 'default' : 'outline'}
              className="flex-1 text-xs"
              onClick={() => setTheme('son-son')}
            >
              Nền Sơn Son
            </Button>
          </div>

          <div className="space-y-1">
            <Label htmlFor="gio-title" className="text-xs">
              Tiêu đề lễ
            </Label>
            <Input
              id="gio-title"
              className="h-8 text-xs"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="gio-solar" className="text-xs">
                Ngày Dương lịch
              </Label>
              <Input
                id="gio-solar"
                className="h-8 text-xs"
                value={solarDate}
                onChange={(e) => setSolarDate(e.target.value)}
                placeholder="VD: Chủ Nhật, 15/03/2026"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="gio-time" className="text-xs">
                Giờ tập trung
              </Label>
              <Input
                id="gio-time"
                className="h-8 text-xs"
                value={timeText}
                onChange={(e) => setTimeText(e.target.value)}
                placeholder="VD: 09:30 sáng"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="gio-lunar" className="text-xs">
              Ngày Âm lịch
            </Label>
            <Input
              id="gio-lunar"
              className="h-8 text-xs"
              value={lunarDate}
              onChange={(e) => setLunarDate(e.target.value)}
              placeholder="VD: 15/8 ÂL (Bính Ngọ)"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="gio-location" className="text-xs">
              Địa điểm tổ chức
            </Label>
            <Input
              id="gio-location"
              className="h-8 text-xs"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="gio-host" className="text-xs">
              Gia đình đăng cai / Chủ lễ (tuỳ chọn)
            </Label>
            <Input
              id="gio-host"
              className="h-8 text-xs"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="VD: Chi trưởng / Gia đình ông Nguyễn Văn A"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="gio-note" className="text-xs">
              Lời mời / Ghi chú
            </Label>
            <Textarea
              id="gio-note"
              rows={3}
              className="text-xs"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border bg-muted/40 p-3">
          <canvas
            ref={canvasRef}
            className="max-h-[440px] w-auto rounded-lg shadow-md"
          />
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" size="sm" onClick={onClose}>
          Đóng
        </Button>
        <Button size="sm" onClick={handleDownloadPng} className="gap-1.5">
          <Download className="h-4 w-4" />
          Tải ảnh PNG gửi Zalo
        </Button>
      </DialogFooter>
    </>
  );
}

export function GioInvitationDialog({
  open,
  onOpenChange,
  lineageName,
  defaultTitle,
  defaultLunarDate,
  defaultSolarDate,
  defaultTime,
  defaultLocation,
  defaultHost,
  defaultNote,
}: GioInvitationDialogProps) {
  const editorKey = [
    lineageName,
    defaultTitle ?? '',
    defaultLunarDate ?? '',
    defaultSolarDate ?? '',
    defaultTime ?? '',
    defaultLocation ?? '',
    defaultHost ?? '',
    defaultNote ?? '',
  ].join('|');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-primary" />
            Tạo Thiệp Mời Giỗ / Họp Họ gửi Zalo
          </DialogTitle>
          <DialogDescription>
            Tùy chỉnh mẫu Hoàng Kim hoặc Sơn Son, xem trước trực tiếp và tải ngay ảnh PNG sắc nét để chia sẻ.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <GioInvitationEditor
            key={editorKey}
            onClose={() => onOpenChange(false)}
            lineageName={lineageName}
            defaultTitle={defaultTitle}
            defaultLunarDate={defaultLunarDate}
            defaultSolarDate={defaultSolarDate}
            defaultTime={defaultTime}
            defaultLocation={defaultLocation}
            defaultHost={defaultHost}
            defaultNote={defaultNote}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
