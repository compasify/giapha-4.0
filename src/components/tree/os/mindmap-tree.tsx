'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsDownUp, ChevronsUpDown, Filter, Share2 } from 'lucide-react';
import type { FamilyChartDatum } from '@/lib/transforms/family-chart-transform';
import { TREE_CANVAS_TOP_PAD } from '@/lib/tree/tree-display-modes';
import { cn } from '@/lib/utils';
import { chartDataToOsGraph } from './os-adapter';
import { DEFAULT_OS_FILTERS, type OsTreeFilters } from './os-types';
import { OsMindmapNode, type MindmapCtx } from './mindmap-node';

type Props = {
  data: FamilyChartDatum[];
  onPersonClick?: (personId: number) => void;
  onPersonNameClick?: (personId: number) => void;
  className?: string;
};

function activeFilterCount(
  filters: OsTreeFilters,
  hideExpand: boolean,
  minimal: boolean,
) {
  let n = 0;
  for (const v of Object.values(filters)) if (v) n += 1;
  if (hideExpand) n += 1;
  if (minimal) n += 1;
  return n;
}

export function OsMindmapTree({
  data,
  onPersonClick,
  onPersonNameClick,
  className,
}: Props) {
  const { personsMap, adj, roots } = useMemo(
    () => chartDataToOsGraph(data),
    [data],
  );
  const [filters, setFilters] = useState<OsTreeFilters>(DEFAULT_OS_FILTERS);
  const [showAvatar, setShowAvatar] = useState(true);
  const [autoCollapseLevel, setAutoCollapseLevel] = useState(2);
  const [hideExpandButtons, setHideExpandButtons] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);
  const [expandSignal, setExpandSignal] = useState<{
    type: 'expand' | 'collapse';
    ts: number;
  } | null>(null);

  useEffect(() => {
    if (!showFilters) return;
    const onDown = (e: MouseEvent) => {
      if (
        filtersRef.current &&
        !filtersRef.current.contains(e.target as Node)
      ) {
        setShowFilters(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showFilters]);

  const ctx: MindmapCtx = useMemo(
    () => ({
      personsMap,
      adj,
      filters,
      showAvatar,
      hideExpandButtons,
      autoCollapseLevel,
      expandSignal,
      onPersonClick,
      onPersonNameClick,
    }),
    [
      personsMap,
      adj,
      filters,
      showAvatar,
      hideExpandButtons,
      autoCollapseLevel,
      expandSignal,
      onPersonClick,
      onPersonNameClick,
    ],
  );

  const setFilter = (key: keyof OsTreeFilters, val: boolean) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
  };

  const filterCount = activeFilterCount(
    filters,
    hideExpandButtons,
    !showAvatar,
  );
  const personCount = personsMap.size;

  if (roots.length === 0) {
    return (
      <div
        className={cn(
          'flex h-full flex-col items-center justify-center bg-[#faf9f7] p-12 text-stone-500',
          TREE_CANVAS_TOP_PAD,
          className,
        )}
      >
        <div className="mb-4 inline-flex size-16 items-center justify-center rounded-full bg-stone-100 shadow-inner">
          <Share2 className="size-8 text-stone-300" />
        </div>
        <p className="font-medium tracking-wide text-stone-600">Gia phả trống</p>
        <p className="mt-1 text-xs text-stone-400">
          Thêm thành viên để xem mindmap
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-transparent',
        className,
      )}
    >
      <div className={cn('shrink-0', TREE_CANVAS_TOP_PAD)} aria-hidden />

      <div className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 pb-2 sm:px-5">
        <p className="min-w-0 text-[11px] font-medium text-stone-500 sm:text-xs">
          <span className="tabular-nums text-stone-700">{personCount}</span>{' '}
          thành viên
          {roots.length > 1 && (
            <>
              {' · '}
              <span className="tabular-nums text-stone-700">
                {roots.length}
              </span>{' '}
              cội
            </>
          )}
          <span className="hidden text-stone-400 sm:inline">
            {' '}
            · click thẻ để xem/sửa hồ sơ
          </span>
        </p>

        <div
          ref={filtersRef}
          className="flex w-max max-w-full flex-wrap items-center justify-end gap-2"
        >
          <div className="flex h-9 items-center overflow-hidden rounded-full border border-stone-200/70 bg-white/90 shadow-sm backdrop-blur-md sm:h-10">
            <button
              type="button"
              onClick={() =>
                setExpandSignal({ type: 'collapse', ts: Date.now() })
              }
              className="flex h-full items-center gap-1.5 px-3 font-medium text-stone-600 transition-colors hover:bg-stone-100/70 md:px-4"
              title="Thu gọn tất cả"
            >
              <ChevronsDownUp className="size-4" />
              <span className="hidden text-xs sm:inline sm:text-sm">
                Thu gọn
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setExpandSignal({ type: 'expand', ts: Date.now() })
              }
              className="flex h-full items-center gap-1.5 border-l border-stone-200/50 px-3 font-medium text-stone-600 transition-colors hover:bg-stone-100/70 md:px-4"
              title="Mở rộng tất cả"
            >
              <ChevronsUpDown className="size-4" />
              <span className="hidden text-xs sm:inline sm:text-sm">
                Mở rộng
              </span>
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={cn(
                'relative flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold shadow-sm transition-all duration-200 sm:h-10 sm:px-4',
                showFilters || filterCount > 0
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-stone-200/70 bg-white/90 text-stone-600 backdrop-blur-md hover:bg-white hover:text-stone-900 hover:shadow-md',
              )}
            >
              <Filter className="size-4" />
              <span className="hidden sm:inline">Lọc hiển thị</span>
              {filterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-amber-600 text-[10px] font-bold text-white shadow-sm">
                  {filterCount}
                </span>
              )}
            </button>

            {showFilters && (
              <div className="absolute top-full right-0 z-50 mt-2 flex w-52 flex-col gap-2.5 rounded-2xl border border-stone-200/80 bg-white/98 p-4 shadow-xl shadow-stone-900/10 backdrop-blur-xl">
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Hiển thị
                </div>
                <label className="flex cursor-pointer select-none items-center gap-2.5 text-sm text-stone-600 transition-colors hover:text-stone-900">
                  <input
                    type="checkbox"
                    checked={!showAvatar}
                    onChange={(e) => setShowAvatar(!e.target.checked)}
                    className="size-4 cursor-pointer rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                  />
                  Tối giản (ẩn ảnh)
                </label>
                <label className="flex cursor-pointer select-none items-center gap-2.5 text-sm text-stone-600 transition-colors hover:text-stone-900">
                  <input
                    type="checkbox"
                    checked={hideExpandButtons}
                    onChange={(e) => setHideExpandButtons(e.target.checked)}
                    className="size-4 cursor-pointer rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                  />
                  Ẩn nút đóng/mở
                </label>
                <label className="flex cursor-pointer select-none items-center justify-between gap-2 text-sm text-stone-600">
                  <span>Số thế hệ mở</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={autoCollapseLevel}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setAutoCollapseLevel(Number.isNaN(val) ? 0 : val);
                    }}
                    className="w-14 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-center text-sm focus:outline-none focus:ring-1 focus:ring-amber-400"
                  />
                </label>

                <div className="my-0.5 h-px w-full bg-stone-100" />
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Lọc dữ liệu
                </div>
                {(
                  [
                    ['hideDaughtersInLaw', 'Ẩn dâu'],
                    ['hideSonsInLaw', 'Ẩn rể'],
                    ['hideDaughters', 'Ẩn con gái'],
                    ['hideSons', 'Ẩn con trai'],
                    ['hideMales', 'Ẩn nam'],
                    ['hideFemales', 'Ẩn nữ'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer select-none items-center gap-2.5 text-sm text-stone-600 transition-colors hover:text-stone-900"
                  >
                    <input
                      type="checkbox"
                      checked={filters[key]}
                      onChange={(e) => setFilter(key, e.target.checked)}
                      className="size-4 cursor-pointer rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                    />
                    {label}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-3 pb-8 sm:px-5 sm:pb-10 lg:px-8">
        <div className="flex min-h-full justify-start lg:justify-center">
          <div
            id="mindmap-export-container"
            className="min-w-max space-y-8 pb-16 font-sans sm:px-6"
          >
            {roots.map((root, index) => (
              <div key={root.id}>
                {roots.length > 1 && (
                  <div className="mb-2 flex items-center gap-2 pl-0">
                    <span className="rounded-full border border-amber-200/70 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                      Cội {index + 1}
                    </span>
                    <span className="truncate text-xs font-semibold text-stone-500">
                      {root.full_name}
                    </span>
                  </div>
                )}
                <OsMindmapNode
                  personId={root.id}
                  level={0}
                  isLast={index === roots.length - 1}
                  ctx={ctx}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
