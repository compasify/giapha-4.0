'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  CARD_STYLE_LIST,
  DEFAULT_TREE_STYLE,
  LINK_COLOR_SWATCHES,
  TREE_STYLE_PRESETS,
  getEffectiveCardRadius,
  resolveCardStyle,
  type LinkPatternId,
  type LinkShapeId,
  type TreeStyleConfig,
} from '@/lib/tree/tree-style-config';
import type { HeritageTemplateId } from '@/lib/export/heritage-templates';
import { cn } from '@/lib/utils';

interface TreeStyleCustomizerProps {
  value: TreeStyleConfig;
  backdrop: HeritageTemplateId;
  onChange: (next: TreeStyleConfig) => void;
}

const LINK_SHAPES: { id: LinkShapeId; label: string }[] = [
  { id: 'orthogonal', label: 'Vuông 90°' },
  { id: 'curved', label: 'Cong mềm' },
  { id: 'straight', label: 'Thẳng' },
];

const LINK_PATTERNS: { id: LinkPatternId; label: string }[] = [
  { id: 'solid', label: 'Liền' },
  { id: 'dashed', label: 'Đứt' },
  { id: 'dotted', label: 'Chấm' },
];

const LINK_WIDTHS = [1, 1.5, 2, 3] as const;

export function TreeStyleCustomizer({
  value,
  backdrop,
  onChange,
}: TreeStyleCustomizerProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        panelRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const resolvedCard = resolveCardStyle(value.cardStyle, backdrop);
  const currentRadius = getEffectiveCardRadius(value, resolvedCard);
  const isCustomized =
    value.cardStyle !== DEFAULT_TREE_STYLE.cardStyle ||
    value.cardRadius !== DEFAULT_TREE_STYLE.cardRadius ||
    value.linkShape !== DEFAULT_TREE_STYLE.linkShape ||
    value.linkPattern !== DEFAULT_TREE_STYLE.linkPattern ||
    value.linkWidth !== DEFAULT_TREE_STYLE.linkWidth ||
    value.linkColor !== DEFAULT_TREE_STYLE.linkColor ||
    value.spacingX !== DEFAULT_TREE_STYLE.spacingX ||
    value.spacingY !== DEFAULT_TREE_STYLE.spacingY ||
    value.topOffsetPct !== DEFAULT_TREE_STYLE.topOffsetPct;

  function patch(partial: Partial<TreeStyleConfig>) {
    onChange({ ...value, ...partial });
  }

  return (
    <div className="relative">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            ref={triggerRef}
            variant={open || isCustomized ? 'secondary' : 'outline'}
            size="icon-sm"
            className={cn(
              (open || isCustomized) && 'border border-primary/25 text-primary',
            )}
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-label="Tùy chỉnh khung thẻ & đường nối"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          Tùy chỉnh khung thẻ &amp; đường nối
        </TooltipContent>
      </Tooltip>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Tùy chỉnh giao diện sơ đồ cây"
            className="fixed right-4 top-[6.85rem] z-[60] flex max-h-[calc(100vh-8rem)] w-[21rem] flex-col overflow-hidden rounded-2xl border border-border/90 bg-card/98 shadow-[0_18px_48px_-16px_rgba(25,35,32,0.32)] backdrop-blur-md"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-border/80 bg-[#fcfaf6] px-4 py-3 dark:bg-muted/40">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Tùy chỉnh sơ đồ cây
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Áp dụng trực tiếp &amp; giữ nguyên khi xuất in
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => onChange(DEFAULT_TREE_STYLE)}
                  title="Đặt lại mặc định"
                  aria-label="Đặt lại mặc định"
                >
                  <RotateCcw className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng"
                >
                  <X className="size-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-4 overflow-y-auto p-4 text-xs">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Chọn nhanh
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {TREE_STYLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => patch(preset.config)}
                      className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-secondary hover:text-primary"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 border-t border-border/70 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Khung thẻ thành viên
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {CARD_STYLE_LIST.map((style) => {
                    const active = value.cardStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        title={style.description}
                        onClick={() =>
                          patch({ cardStyle: style.id, cardRadius: null })
                        }
                        className={cn(
                          'flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all',
                          active
                            ? 'border-primary bg-secondary/70 ring-1 ring-primary/25'
                            : 'border-border bg-card hover:border-primary/35',
                        )}
                      >
                        <span
                          className="h-5 w-7 shrink-0 rounded border"
                          style={{
                            background: style.previewBg,
                            borderColor: style.previewBorder,
                            borderRadius: `${Math.min(style.defaultRadius, 6)}px`,
                          }}
                        />
                        <span className="truncate text-[11px] font-semibold text-foreground">
                          {style.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">
                      Độ bo góc thẻ
                    </span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {currentRadius}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={currentRadius}
                    onChange={(e) =>
                      patch({ cardRadius: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer accent-primary"
                  />
                </div>
              </div>

              <div className="space-y-2.5 border-t border-border/70 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Đường nối nhánh
                </p>

                <div className="grid grid-cols-3 gap-1">
                  {LINK_SHAPES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => patch({ linkShape: s.id })}
                      className={cn(
                        'rounded-lg border py-1.5 text-[11px] font-medium transition-colors',
                        value.linkShape === s.id
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[11px] text-muted-foreground">
                      Kiểu nét
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {LINK_PATTERNS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => patch({ linkPattern: p.id })}
                          className={cn(
                            'rounded-md border py-1 text-[10px] font-medium transition-colors',
                            value.linkPattern === p.id
                              ? 'border-primary bg-secondary text-primary'
                              : 'border-border bg-background text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] text-muted-foreground">
                      Độ dày
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {LINK_WIDTHS.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => patch({ linkWidth: w })}
                          className={cn(
                            'rounded-md border py-1 text-[10px] font-medium tabular-nums transition-colors',
                            value.linkWidth === w
                              ? 'border-primary bg-secondary text-primary'
                              : 'border-border bg-background text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Màu đường nối</span>
                    <span className="font-medium text-foreground">
                      {value.linkColor === 'auto'
                        ? 'Tự hợp nền'
                        : value.linkColor.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {LINK_COLOR_SWATCHES.map((sw) => {
                      const active = value.linkColor === sw.color;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          title={sw.label}
                          onClick={() => patch({ linkColor: sw.color })}
                          className={cn(
                            'flex size-6 items-center justify-center rounded-full border transition-transform hover:scale-110',
                            active
                              ? 'ring-2 ring-primary ring-offset-1'
                              : 'border-black/15',
                          )}
                          style={{
                            background:
                              sw.color === 'auto'
                                ? 'conic-gradient(#e5bc63, #9c7236, #008060, #9e2a24, #e5bc63)'
                                : sw.color,
                          }}
                        >
                          {active && (
                            <Check className="size-3 text-white drop-shadow" />
                          )}
                        </button>
                      );
                    })}
                    <label
                      title="Chọn màu tùy ý"
                      className="ml-auto flex h-6 cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 text-[10px] font-medium text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    >
                      <span>Tùy chọn</span>
                      <input
                        type="color"
                        value={
                          value.linkColor === 'auto'
                            ? '#9c7236'
                            : value.linkColor
                        }
                        onChange={(e) => patch({ linkColor: e.target.value })}
                        className="size-3.5 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-border/70 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Căn chỉnh khoảng cách &amp; vị trí
                </p>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">
                      Giãn cách ngang
                    </span>
                    <span className="font-semibold tabular-nums">
                      {Math.round(value.spacingX * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.75}
                    max={1.45}
                    step={0.05}
                    value={value.spacingX}
                    onChange={(e) =>
                      patch({ spacingX: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer accent-primary"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Giãn cách dọc</span>
                    <span className="font-semibold tabular-nums">
                      {Math.round(value.spacingY * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.75}
                    max={1.45}
                    step={0.05}
                    value={value.spacingY}
                    onChange={(e) =>
                      patch({ spacingY: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer accent-primary"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">
                      Đẩy cây dưới cuốn thư
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold tabular-nums">
                        {value.topOffsetPct == null
                          ? 'Tự động'
                          : `${value.topOffsetPct}%`}
                      </span>
                      {value.topOffsetPct != null && (
                        <button
                          type="button"
                          onClick={() => patch({ topOffsetPct: null })}
                          className="text-[10px] font-medium text-primary hover:underline"
                        >
                          Tự động
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    step={1}
                    value={value.topOffsetPct ?? 10}
                    onChange={(e) =>
                      patch({ topOffsetPct: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer accent-primary"
                  />
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
