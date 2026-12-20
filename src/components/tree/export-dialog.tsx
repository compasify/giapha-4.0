'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Download,
  FileImage,
  FileText,
  Loader2,
  Printer,
  Sparkles,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { exportPng, exportSvg } from '@/lib/export/export-png-svg';
import { exportPdf } from '@/lib/export/export-pdf';
import {
  exportHeritagePdf,
  exportHeritagePng,
  exportHeritageSvg,
  printHeritagePoster,
} from '@/lib/export/heritage-print-composer';
import {
  COUPLET_PRESETS,
  HERITAGE_TEMPLATES,
  HERITAGE_TEMPLATE_ORDER,
  PAPER_SIZE_ORDER,
  PRINT_PAPER_SIZES,
  getPaperDimensionsMm,
  type HeritageTemplateId,
  type Orientation,
  type PaperSize,
  type PrintDpiMode,
} from '@/lib/export/heritage-templates';
import { cn } from '@/lib/utils';
import type { FamilyChartInstance } from './family-tree';

type ExportFormat = 'pdf' | 'png' | 'svg';
type QuickFormat = 'png' | 'svg' | 'pdf';

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chart: FamilyChartInstance | null;
  canvasContainer?: HTMLElement | null;
  lineageName?: string;
  originLocation?: string | null;
  founderName?: string | null;
  initialTemplateId?: HeritageTemplateId;
}

const FORMAT_OPTIONS: {
  value: ExportFormat;
  label: string;
  sub: string;
  icon: typeof FileImage;
}[] = [
  { value: 'pdf', label: 'PDF In ấn', sub: 'Đúng khổ mm', icon: FileText },
  { value: 'png', label: 'PNG Khổ lớn', sub: 'In tranh / lụa', icon: FileImage },
  { value: 'svg', label: 'SVG Poster', sub: 'Khung vector', icon: FileImage },
];

const QUICK_FORMAT_OPTIONS: {
  value: QuickFormat;
  label: string;
  sub: string;
  icon: typeof FileImage;
}[] = [
  { value: 'png', label: 'PNG 2x', sub: 'Ảnh sắc nét', icon: FileImage },
  { value: 'svg', label: 'SVG Vector', sub: 'Chỉnh đồ họa', icon: FileImage },
  { value: 'pdf', label: 'PDF Nhanh', sub: 'Khổ A4–A0', icon: FileText },
];

function buildDefaultSubtitle(
  originLocation?: string | null,
  founderName?: string | null,
): string {
  const parts: string[] = [];
  if (originLocation?.trim()) parts.push(originLocation.trim());
  if (founderName?.trim()) parts.push(`Thủy tổ: ${founderName.trim()}`);
  return parts.join(' · ');
}

function buildSafeFilename(name?: string): string {
  if (!name?.trim()) return 'gia-pha';
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'gia-pha'
  );
}

function LivePosterPreview({
  templateId,
  paperSize,
  orientation,
  title,
  subtitle,
  showCouplets,
  coupletLeft,
  coupletRight,
}: {
  templateId: HeritageTemplateId;
  paperSize: PaperSize;
  orientation: Orientation;
  title: string;
  subtitle: string;
  showCouplets: boolean;
  coupletLeft: string;
  coupletRight: string;
}) {
  const template = HERITAGE_TEMPLATES[templateId];
  const { widthMm, heightMm } = getPaperDimensionsMm(paperSize, orientation);
  const isLandscape = orientation === 'landscape';
  const spec = PRINT_PAPER_SIZES[paperSize];

  const layout = isLandscape
    ? template.landscapeLayout
    : {
        titleY: template.id === 'modern' ? 0.08 : 0.098,
        titleMaxWidth: template.id === 'modern' ? 0.78 : 0.5,
        subtitleY: template.id === 'modern' ? 0.125 : 0.16,
        treeTop: template.id === 'modern' ? 0.16 : 0.195,
        treeBottom: 0.91,
        treeSideMargin: 0.075,
      };

  const leftWords = coupletLeft.trim().split(/\s+/).filter(Boolean);
  const rightWords = coupletRight.trim().split(/\s+/).filter(Boolean);

  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-[#f2eee6] p-4 dark:bg-muted/40">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-foreground">Xem trước bản in</span>
        <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] font-medium text-primary ring-1 ring-border">
          {spec.label} {isLandscape ? 'Ngang' : 'Dọc'} · {widthMm}×{heightMm}mm
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center py-2">
        <div
          className="relative overflow-hidden rounded-md shadow-[0_14px_34px_-12px_rgba(25,35,32,0.35)] ring-1 ring-black/10 transition-all duration-200"
          style={{
            aspectRatio: `${widthMm} / ${heightMm}`,
            width: isLandscape ? '100%' : 'auto',
            height: isLandscape ? 'auto' : '380px',
            maxHeight: '380px',
            maxWidth: '100%',
            backgroundColor: template.paperBg,
          }}
        >
          {template.imageUrl && isLandscape ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={template.imageUrl}
              alt=""
              className="pointer-events-none absolute inset-0 size-full object-fill"
            />
          ) : (
            <>
              {template.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={template.imageUrl}
                  alt=""
                  className="pointer-events-none absolute inset-0 size-full scale-[1.85] object-cover object-center opacity-35"
                />
              )}
              <div
                className="pointer-events-none absolute inset-[3.5%] border-2"
                style={{ borderColor: template.borderPrimary }}
              />
              <div
                className="pointer-events-none absolute inset-[5%] border"
                style={{ borderColor: template.borderSecondary }}
              />
              {template.id !== 'modern' && (
                <div
                  className="pointer-events-none absolute top-[6%] left-1/2 h-[7.2%] w-[52%] -translate-x-1/2 rounded-md border-2"
                  style={{
                    backgroundColor:
                      template.id === 'son-son' ? '#f9eed5' : '#fbf4e3',
                    borderColor: template.borderPrimary,
                  }}
                />
              )}
            </>
          )}

          {isLandscape && template.scrollArc ? (
            <div
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{
                top: `${template.scrollArc.topPct * 100}%`,
                width: `${template.scrollArc.widthPct * 100}%`,
              }}
            >
              <svg
                viewBox="0 0 500 96"
                className="h-auto w-full overflow-visible"
              >
                <defs>
                  <path
                    id={`preview-scroll-arc-${templateId}`}
                    d={template.scrollArc.svgPath}
                  />
                </defs>
                <text
                  fill={template.titleColor}
                  fontSize={(title || '').length > 22 ? 20 : 25}
                  fontWeight="700"
                  letterSpacing="1.4"
                  style={{ fontFamily: 'Lora, Georgia, serif' }}
                >
                  <textPath
                    href={`#preview-scroll-arc-${templateId}`}
                    startOffset="50%"
                    textAnchor="middle"
                  >
                    {(title || 'GIA PHẢ DÒNG HỌ').toUpperCase()}
                  </textPath>
                </text>
              </svg>
            </div>
          ) : (
            <div
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 px-1 text-center"
              style={{
                top: `${layout.titleY * 100}%`,
                width: `${Math.min(0.46, layout.titleMaxWidth + 0.05) * 100}%`,
              }}
            >
              <p
                className="line-clamp-1 font-serif font-bold tracking-tight"
                style={{
                  color: template.titleColor,
                  fontSize:
                    (title || '').length > 18
                      ? isLandscape
                        ? 'clamp(5.5px, 0.72vw, 8.5px)'
                        : 'clamp(6px, 0.78vw, 9px)'
                      : isLandscape
                        ? 'clamp(7px, 0.95vw, 11px)'
                        : 'clamp(7.5px, 0.95vw, 11px)',
                }}
              >
                {(title || 'GIA PHẢ DÒNG HỌ').toUpperCase()}
              </p>
            </div>
          )}

          {subtitle.trim() && (
            <p
              className="pointer-events-none absolute left-1/2 w-[70%] -translate-x-1/2 -translate-y-1/2 truncate text-center font-medium"
              style={{
                top: `${layout.subtitleY * 100}%`,
                color: template.subtitleColor,
                fontSize: 'clamp(5.5px, 0.72vw, 8.5px)',
              }}
            >
              {subtitle}
            </p>
          )}

          {showCouplets && (
            <>
              {leftWords.length > 0 && (
                <div
                  className="pointer-events-none absolute flex flex-col items-center justify-evenly rounded-sm border px-0.5 py-1"
                  style={{
                    left: `${layout.treeSideMargin * 100}%`,
                    top: `${(layout.treeTop + 0.02) * 100}%`,
                    bottom: `${(1 - layout.treeBottom + 0.02) * 100}%`,
                    width: '5.8%',
                    backgroundColor: template.coupletBg,
                    borderColor: template.coupletBorder,
                    color: template.coupletText,
                  }}
                >
                  {leftWords.map((w, idx) => (
                    <span
                      key={idx}
                      className="font-serif leading-none font-semibold"
                      style={{ fontSize: 'clamp(4.5px, 0.58vw, 7px)' }}
                    >
                      {w}
                    </span>
                  ))}
                </div>
              )}
              {rightWords.length > 0 && (
                <div
                  className="pointer-events-none absolute flex flex-col items-center justify-evenly rounded-sm border px-0.5 py-1"
                  style={{
                    right: `${layout.treeSideMargin * 100}%`,
                    top: `${(layout.treeTop + 0.02) * 100}%`,
                    bottom: `${(1 - layout.treeBottom + 0.02) * 100}%`,
                    width: '5.8%',
                    backgroundColor: template.coupletBg,
                    borderColor: template.coupletBorder,
                    color: template.coupletText,
                  }}
                >
                  {rightWords.map((w, idx) => (
                    <span
                      key={idx}
                      className="font-serif leading-none font-semibold"
                      style={{ fontSize: 'clamp(4.5px, 0.58vw, 7px)' }}
                    >
                      {w}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}

          <div
            className="pointer-events-none absolute flex flex-col items-center justify-center gap-2"
            style={{
              top: `${layout.treeTop * 100}%`,
              bottom: `${(1 - layout.treeBottom) * 100}%`,
              left: `${(layout.treeSideMargin + (showCouplets ? 0.08 : 0)) * 100}%`,
              right: `${(layout.treeSideMargin + (showCouplets ? 0.08 : 0)) * 100}%`,
            }}
          >
            <div className="flex flex-col items-center opacity-80">
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-9 rounded border border-[#b89b6d] bg-white/90 shadow-xs" />
                <span className="h-3.5 w-9 rounded border border-[#b89b6d] bg-white/90 shadow-xs" />
              </div>
              <div
                className="h-2.5 w-px"
                style={{ backgroundColor: template.linkStroke }}
              />
              <div
                className="h-1.5 w-24 border-x border-t"
                style={{ borderColor: template.linkStroke }}
              />
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-10 rounded border border-[#7baeb8] bg-white/90 shadow-xs" />
                <span className="h-3.5 w-10 rounded border border-[#cc8e8c] bg-white/90 shadow-xs" />
                <span className="h-3.5 w-10 rounded border border-[#7baeb8] bg-white/90 shadow-xs" />
              </div>
              <div
                className="h-2.5 w-px"
                style={{ backgroundColor: template.linkStroke }}
              />
              <div
                className="h-1.5 w-32 border-x border-t"
                style={{ borderColor: template.linkStroke }}
              />
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-8 rounded border border-[#7baeb8] bg-white/90" />
                <span className="h-3 w-8 rounded border border-[#cc8e8c] bg-white/90" />
                <span className="h-3 w-8 rounded border border-[#7baeb8] bg-white/90" />
                <span className="h-3 w-8 rounded border border-[#cc8e8c] bg-white/90" />
              </div>
            </div>
            <span className="rounded-full bg-white/80 px-2 py-0.5 text-[9px] font-medium text-foreground/75 shadow-xs">
              Cây phả đồ thực tế tự căn giữa tại đây
            </span>
          </div>
        </div>
      </div>

      <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
        File xuất giữ đầy đủ <strong>tiếng Việt có dấu</strong>, nền họa tiết
        truyền thống và đúng kích thước vật lý{' '}
        <strong>{spec.cmLabel}</strong> — mang trực tiếp ra tiệm in ảnh, in lụa
        hoặc in canvas.
      </p>
    </div>
  );
}

export function ExportDialog({
  open,
  onOpenChange,
  chart,
  canvasContainer,
  lineageName,
  originLocation,
  founderName,
  initialTemplateId = 'hoang-kim',
}: ExportDialogProps) {
  const [activeTab, setActiveTab] = useState<'poster' | 'quick'>('poster');
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [quickFormat, setQuickFormat] = useState<QuickFormat>('png');
  const [templateId, setTemplateId] = useState<HeritageTemplateId>(
    initialTemplateId === 'modern' ? 'hoang-kim' : initialTemplateId,
  );
  const [paperSize, setPaperSize] = useState<PaperSize>('A2');
  const [orientation, setOrientation] = useState<Orientation>('landscape');
  const [dpiMode, setDpiMode] = useState<PrintDpiMode>('ultra');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [showCouplets, setShowCouplets] = useState(true);
  const [coupletLeft, setCoupletLeft] = useState(COUPLET_PRESETS[0].left);
  const [coupletRight, setCoupletRight] = useState(COUPLET_PRESETS[0].right);
  const [autoFitTree, setAutoFitTree] = useState(true);
  const [exporting, setExporting] = useState<'download' | 'print' | null>(null);

  useEffect(() => {
    if (!open) return;
    const trimmed = lineageName?.trim();
    setTitle(
      trimmed
        ? /^gia\s*phả/i.test(trimmed)
          ? trimmed
          : `Gia Phả ${trimmed}`
        : 'Gia Phả Dòng Họ',
    );
    setSubtitle(buildDefaultSubtitle(originLocation, founderName));
    if (initialTemplateId && initialTemplateId !== 'modern') {
      setTemplateId(initialTemplateId);
    }
  }, [open, lineageName, originLocation, founderName, initialTemplateId]);

  const targetElement = chart?.cont ?? canvasContainer ?? null;
  const filename = useMemo(() => buildSafeFilename(lineageName), [lineageName]);

  async function handlePosterExport() {
    if (!targetElement) {
      toast.error('Không tìm thấy vùng cây gia phả để xuất.');
      return;
    }

    setExporting('download');
    try {
      const opts = {
        templateId,
        paperSize,
        orientation,
        dpiMode,
        title,
        subtitle,
        showCouplets,
        coupletLeft,
        coupletRight,
        autoFitTree,
        filename,
      };
      if (format === 'svg') {
        await exportHeritageSvg(targetElement, chart, opts);
        toast.success(
          `Đã xuất tranh SVG khổ ${PRINT_PAPER_SIZES[paperSize].label}`,
        );
      } else if (format === 'png') {
        await exportHeritagePng(targetElement, chart, opts);
        toast.success(
          `Đã xuất tranh PNG khổ ${PRINT_PAPER_SIZES[paperSize].label}`,
        );
      } else {
        await exportHeritagePdf(targetElement, chart, opts);
        toast.success(
          `Đã xuất bản in PDF khổ ${PRINT_PAPER_SIZES[paperSize].label}`,
        );
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Export failed:', err);
      toast.error(
        'Xuất bản in thất bại. Hãy thử lại hoặc chọn độ nét tiêu chuẩn.',
      );
    } finally {
      setExporting(null);
    }
  }

  async function handleQuickExport() {
    if (!targetElement) {
      toast.error('Không tìm thấy vùng cây gia phả để xuất.');
      return;
    }

    setExporting('download');
    try {
      if (quickFormat === 'png') {
        await exportPng(targetElement, { filename, pixelRatio: 2 });
        toast.success('Đã xuất ảnh PNG (2x)');
      } else if (quickFormat === 'svg') {
        await exportSvg(targetElement, { filename });
        toast.success('Đã xuất file vector SVG');
      } else {
        const rawPaper =
          paperSize === 'POSTER_60x90' ? 'A2' : paperSize;
        await exportPdf(targetElement, {
          paperSize: rawPaper,
          orientation,
          title: lineageName || 'Gia Phả',
          filename,
        });
        toast.success(`Đã xuất file PDF khổ ${rawPaper}`);
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Quick export failed:', err);
      toast.error('Xuất file nhanh thất bại. Vui lòng thử lại.');
    } finally {
      setExporting(null);
    }
  }

  async function handleDirectPrint() {
    if (!targetElement) return;
    setExporting('print');
    try {
      await printHeritagePoster(targetElement, chart, {
        templateId,
        paperSize,
        orientation,
        dpiMode,
        title,
        subtitle,
        showCouplets,
        coupletLeft,
        coupletRight,
        autoFitTree,
        filename,
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không mở được cửa sổ in',
      );
    } finally {
      setExporting(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <div className="shrink-0 border-b border-border/80 bg-[#fcfaf6] px-6 py-4 dark:bg-muted/30">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
              <Sparkles className="size-5 text-[#a66321]" />
              Xuất &amp; In Phả Đồ Truyền Thống
            </DialogTitle>
            <DialogDescription>
              Chọn mẫu nền gia phả thực tế, cỡ giấy in (A4, A3, A2, A1, A0,
              60×90cm), tùy chỉnh cuốn thư &amp; câu đối, hoặc xuất ảnh thô
              nhanh.
            </DialogDescription>
          </DialogHeader>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'poster' | 'quick')}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="shrink-0 border-b px-6 pt-3">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="poster" className="gap-1.5 text-xs">
                <Sparkles className="size-3.5" />
                Tranh Phả Đồ In Ấn
              </TabsTrigger>
              <TabsTrigger value="quick" className="gap-1.5 text-xs">
                <Zap className="size-3.5" />
                Xuất nhanh (Ảnh / Vector thô)
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent
            value="poster"
            className="mt-0 grid min-h-0 flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12 lg:overflow-hidden"
          >
            {/* Left Column: Poster Controls */}
            <div className="space-y-5 lg:col-span-6 lg:overflow-y-auto lg:pr-2">
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  1. Mẫu nền gia phả
                </Label>
                <div className="grid grid-cols-2 gap-2.5">
                  {HERITAGE_TEMPLATE_ORDER.map((id) => {
                    const tpl = HERITAGE_TEMPLATES[id];
                    const active = templateId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTemplateId(id)}
                        className={cn(
                          'group relative flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-primary',
                          active
                            ? 'border-primary bg-secondary/60 ring-2 ring-primary/15'
                            : 'border-border bg-card hover:border-primary/35',
                        )}
                      >
                        <div
                          className="relative h-11 w-14 shrink-0 overflow-hidden rounded-md border border-black/10"
                          style={{ backgroundColor: tpl.paperBg }}
                        >
                          {tpl.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={tpl.imageUrl}
                              alt=""
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center">
                              <span className="h-6 w-8 rounded-xs border border-primary/40 bg-white" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {tpl.name}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                            {tpl.subtitle}
                          </p>
                        </div>
                        {active && (
                          <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="size-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  2. Định dạng &amp; Cỡ giấy in
                </Label>
                <div className="grid grid-cols-3 gap-2">
                  {FORMAT_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = format === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFormat(opt.value)}
                        className={cn(
                          'flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-all',
                          active
                            ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                            : 'border-border bg-card text-foreground hover:border-primary/35',
                        )}
                      >
                        <Icon className="size-4" />
                        <span className="text-xs font-semibold">
                          {opt.label}
                        </span>
                        <span
                          className={cn(
                            'text-[10px]',
                            active
                              ? 'text-primary-foreground/80'
                              : 'text-muted-foreground',
                          )}
                        >
                          {opt.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PAPER_SIZE_ORDER.map((size) => {
                    const spec = PRINT_PAPER_SIZES[size];
                    const active = paperSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setPaperSize(size)}
                        className={cn(
                          'relative flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all',
                          active
                            ? 'border-primary bg-secondary/70 ring-1 ring-primary/25'
                            : 'border-border bg-card hover:border-primary/35',
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-foreground">
                            {spec.label}
                          </span>
                          {spec.badge && (
                            <span className="rounded bg-[#faf1e4] px-1.5 py-0.5 text-[9px] font-semibold text-[#8c5218]">
                              {spec.badge}
                            </span>
                          )}
                        </div>
                        <span className="mt-0.5 text-[11px] font-medium text-primary tabular-nums">
                          {spec.cmLabel}
                        </span>
                        <span className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                          {spec.recommendedFor}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Hướng giấy
                    </Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button
                        type="button"
                        variant={
                          orientation === 'landscape' ? 'default' : 'outline'
                        }
                        size="sm"
                        onClick={() => setOrientation('landscape')}
                      >
                        Ngang
                      </Button>
                      <Button
                        type="button"
                        variant={
                          orientation === 'portrait' ? 'default' : 'outline'
                        }
                        size="sm"
                        onClick={() => setOrientation('portrait')}
                      >
                        Dọc
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Độ phân giải
                    </Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button
                        type="button"
                        variant={dpiMode === 'standard' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setDpiMode('standard')}
                      >
                        150 DPI
                      </Button>
                      <Button
                        type="button"
                        variant={dpiMode === 'ultra' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setDpiMode('ultra')}
                      >
                        300 DPI
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-border/80 bg-muted/30 p-3.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  3. Cuốn thư &amp; Câu đối
                </Label>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="print-title" className="text-xs">
                      Tiêu đề cuốn thư
                    </Label>
                    <Input
                      id="print-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Gia Phả Dòng Họ Nguyễn Văn"
                      className="h-9 bg-card text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="print-subtitle" className="text-xs">
                      Quê quán / Thủy tổ
                    </Label>
                    <Input
                      id="print-subtitle"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Đông Ngạc, Hà Nội · Thủy tổ: Cụ ..."
                      className="h-9 bg-card text-sm"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label
                    htmlFor="toggle-couplets"
                    className="cursor-pointer text-xs font-medium text-foreground"
                  >
                    Hiển thị đôi câu đối hai bên
                  </label>
                  <Switch
                    id="toggle-couplets"
                    checked={showCouplets}
                    onCheckedChange={setShowCouplets}
                  />
                </div>

                {showCouplets && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {COUPLET_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setCoupletLeft(preset.left);
                            setCoupletRight(preset.right);
                          }}
                          className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        value={coupletLeft}
                        onChange={(e) => setCoupletLeft(e.target.value)}
                        placeholder="Vế đối trái"
                        className="h-8 bg-card text-xs"
                      />
                      <Input
                        value={coupletRight}
                        onChange={(e) => setCoupletRight(e.target.value)}
                        placeholder="Vế đối phải"
                        className="h-8 bg-card text-xs"
                      />
                    </div>
                  </div>
                )}

                {chart && (
                  <div className="flex items-center justify-between border-t border-border/70 pt-2.5">
                    <label
                      htmlFor="toggle-autofit"
                      className="cursor-pointer text-xs text-muted-foreground"
                    >
                      Tự động thu gọn toàn bộ cây vừa khung giấy
                    </label>
                    <Switch
                      id="toggle-autofit"
                      checked={autoFitTree}
                      onCheckedChange={setAutoFitTree}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Live Preview & Actions */}
            <div className="flex flex-col justify-between gap-4 lg:col-span-6">
              <LivePosterPreview
                templateId={templateId}
                paperSize={paperSize}
                orientation={orientation}
                title={title}
                subtitle={subtitle}
                showCouplets={showCouplets}
                coupletLeft={coupletLeft}
                coupletRight={coupletRight}
              />

              <div className="space-y-2.5">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    onClick={handlePosterExport}
                    disabled={exporting !== null || !targetElement}
                    className="h-11 flex-1 gap-2 font-semibold"
                  >
                    {exporting === 'download' ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Đang tạo bản in...
                      </>
                    ) : (
                      <>
                        <Download className="size-4" />
                        Tải {format.toUpperCase()} (
                        {PRINT_PAPER_SIZES[paperSize].label})
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDirectPrint}
                    disabled={exporting !== null || !targetElement}
                    className="h-11 gap-2"
                  >
                    {exporting === 'print' ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Printer className="size-4" />
                    )}
                    In ngay
                  </Button>
                </div>

                <p className="text-center text-xs text-muted-foreground">
                  Cần sao lưu dữ liệu GEDCOM / JSON / CSV?{' '}
                  <Link
                    href="/data"
                    onClick={() => onOpenChange(false)}
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    Mở Sao lưu &amp; Phục hồi
                  </Link>
                </p>
              </div>
            </div>
          </TabsContent>

          <TabsContent
            value="quick"
            className="mt-0 flex flex-1 flex-col justify-between gap-5 overflow-y-auto p-6"
          >
            <div className="mx-auto w-full max-w-lg space-y-5">
              <div className="space-y-2">
                <Label>Chọn định dạng xuất nhanh (không ghép khung tranh)</Label>
                <div className="grid grid-cols-3 gap-2.5">
                  {QUICK_FORMAT_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = quickFormat === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setQuickFormat(opt.value)}
                        className={cn(
                          'flex flex-col items-center gap-1 rounded-xl border px-3 py-3 text-center transition-all',
                          active
                            ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                            : 'border-border bg-card text-foreground hover:border-primary/35',
                        )}
                      >
                        <Icon className="size-4" />
                        <span className="text-xs font-semibold">
                          {opt.label}
                        </span>
                        <span
                          className={cn(
                            'text-[10px]',
                            active
                              ? 'text-primary-foreground/80'
                              : 'text-muted-foreground',
                          )}
                        >
                          {opt.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {quickFormat === 'pdf' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Khổ giấy PDF
                    </Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['A4', 'A3', 'A2', 'A1', 'A0'] as PaperSize[]).map(
                        (sz) => (
                          <Button
                            key={sz}
                            type="button"
                            size="sm"
                            variant={paperSize === sz ? 'default' : 'outline'}
                            onClick={() => setPaperSize(sz)}
                          >
                            {sz}
                          </Button>
                        ),
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Hướng giấy
                    </Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          orientation === 'landscape' ? 'default' : 'outline'
                        }
                        onClick={() => setOrientation('landscape')}
                      >
                        Ngang
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          orientation === 'portrait' ? 'default' : 'outline'
                        }
                        onClick={() => setOrientation('portrait')}
                      >
                        Dọc
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                {quickFormat === 'png' &&
                  'Xuất trực tiếp khung cây hiện tại thành ảnh PNG 2x retina, nhanh gọn để gửi Zalo/Facebook.'}
                {quickFormat === 'svg' &&
                  'Xuất trực tiếp vector SVG thuần — giữ nguyên từng nút và đường nối để chỉnh sửa trong Figma hoặc Illustrator.'}
                {quickFormat === 'pdf' &&
                  'Xuất nhanh sơ đồ cây hiện tại ra trang PDF khổ chuẩn mà không kèm họa tiết phả đồ.'}
              </p>

              <Button
                type="button"
                onClick={handleQuickExport}
                disabled={exporting !== null || !targetElement}
                className="h-11 w-full gap-2 font-semibold"
              >
                {exporting === 'download' ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang xuất...
                  </>
                ) : (
                  <>
                    <Download className="size-4" />
                    Xuất nhanh {quickFormat.toUpperCase()}
                  </>
                )}
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
