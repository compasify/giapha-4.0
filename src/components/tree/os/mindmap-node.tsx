'use client';

import { memo, useState } from 'react';
import { Calendar, ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TreePersonAvatar } from '../tree-avatar-helpers';
import type { OsAdjacency, OsPerson, OsTreeFilters } from './os-types';
import {
  dedupeChildrenUnderBloodline,
  getFilteredTreeData,
} from './os-tree-helpers';

export type MindmapCtx = {
  personsMap: Map<string, OsPerson>;
  adj: OsAdjacency;
  filters: OsTreeFilters;
  showAvatar: boolean;
  hideExpandButtons: boolean;
  autoCollapseLevel: number;
  expandSignal: { type: 'expand' | 'collapse'; ts: number } | null;
  onPersonClick?: (personId: number) => void;
  onPersonNameClick?: (personId: number) => void;
};

function treeData(personId: string, ctx: MindmapCtx) {
  const raw = getFilteredTreeData(
    personId,
    ctx.personsMap,
    ctx.adj,
    ctx.filters,
  );
  return {
    ...raw,
    children: dedupeChildrenUnderBloodline(
      personId,
      raw.children,
      ctx.adj,
      ctx.personsMap,
    ),
  };
}

function yearLine(p: OsPerson) {
  const birth = p.birth_year ?? 'Chưa rõ';
  if (p.is_deceased) return `${birth} → ${p.death_year ?? 'Chưa rõ'}`;
  return String(birth);
}

export const OsMindmapNode = memo(function OsMindmapNode({
  personId,
  level = 0,
  isLast = false,
  ctx,
}: {
  personId: string;
  level?: number;
  isLast?: boolean;
  ctx: MindmapCtx;
}) {
  const data = treeData(personId, ctx);
  const [isExpanded, setIsExpanded] = useState(
    ctx.autoCollapseLevel > 0 ? level < ctx.autoCollapseLevel : level < 2,
  );
  const [lastSignalTs, setLastSignalTs] = useState(0);
  const [lastCollapseLevel, setLastCollapseLevel] = useState(
    ctx.autoCollapseLevel,
  );

  if (ctx.expandSignal && ctx.expandSignal.ts !== lastSignalTs) {
    setIsExpanded(ctx.expandSignal.type === 'expand');
    setLastSignalTs(ctx.expandSignal.ts);
  }
  if (ctx.autoCollapseLevel !== lastCollapseLevel) {
    setLastCollapseLevel(ctx.autoCollapseLevel);
    if (ctx.autoCollapseLevel > 0) setIsExpanded(level < ctx.autoCollapseLevel);
  }

  if (!data.person) return null;
  const hasChildren = data.children.length > 0;
  const p = data.person;
  const male = p.gender === 'male';
  const openDetail = (id: string) => {
    const n = Number(id);
    if (ctx.onPersonNameClick) ctx.onPersonNameClick(n);
    else ctx.onPersonClick?.(n);
  };

  return (
    <div className={cn('relative py-1.5', level > 0 ? 'pl-6' : 'pl-0')}>
      {level > 0 && (
        <>
          <div
            className="absolute border-l-[1.5px] border-stone-300"
            style={{
              left: 0,
              top: -16,
              bottom: isLast ? 'auto' : -16,
              height: isLast ? 40 : '100%',
            }}
          />
          <div
            className="absolute rounded-bl-xl border-b-[1.5px] border-l-[1.5px] border-stone-300"
            style={{ left: 0, top: 24, width: 24, height: 24 }}
          />
        </>
      )}

      <div className="group relative z-10 flex items-center gap-2">
        <div className="z-10 flex size-5 shrink-0 items-center justify-center bg-transparent">
          {hasChildren && !ctx.hideExpandButtons ? (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="flex size-5 items-center justify-center rounded border border-stone-200 bg-white text-stone-500 shadow-sm transition-colors hover:bg-amber-50 hover:text-amber-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
              aria-label={isExpanded ? 'Thu gọn' : 'Mở rộng'}
            >
              {isExpanded ? (
                <ChevronDown className="size-3.5" strokeWidth={2.5} />
              ) : (
                <ChevronRight className="size-3.5" strokeWidth={2.5} />
              )}
            </button>
          ) : (
            <div className="size-1.5 rounded-full bg-stone-300 ring-2 ring-white" />
          )}
        </div>

        <div
          className={cn(
            'group/card relative flex cursor-pointer flex-wrap items-center gap-2 overflow-hidden rounded-2xl border border-border/80 bg-card/95 p-2 shadow-xs transition-all duration-200',
            'hover:-translate-y-px hover:border-primary/35 hover:bg-card hover:shadow-md sm:p-2.5',
            'focus-within:ring-2 focus-within:ring-primary/30',
            p.is_deceased && 'bg-muted/45',
            male
              ? 'border-l-[3px] border-l-[#1f5e6b]'
              : 'border-l-[3px] border-l-[#9b4a4e]',
          )}
          onClick={() => openDetail(p.id)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openDetail(p.id);
            }
          }}
        >
          <div className="relative z-10 flex w-full items-center gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              {ctx.showAvatar && (
                <div className="relative shrink-0">
                  <TreePersonAvatar
                    src={p.avatar_url}
                    name={p.full_name}
                    gender={p.gender}
                    isDeceased={p.is_deceased}
                    seed={p.id}
                    size="md"
                    className="ring-2 ring-white transition-transform duration-200 group-hover/card:scale-105"
                  />
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="mb-0.5 truncate text-[14px] font-semibold leading-tight text-foreground transition-colors group-hover/card:text-primary">
                  {p.full_name}
                </span>
                <span className="flex items-center gap-1 truncate text-[11px] font-medium text-muted-foreground tabular-nums">
                  <Calendar className="size-3 shrink-0 opacity-70" aria-hidden />
                  <span className="truncate">{yearLine(p)}</span>
                </span>
                {p.is_in_law && (
                  <div className="mt-1.5 flex shrink-0 flex-wrap items-center gap-1">
                    <span
                      className={cn(
                        'inline-flex items-center rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider',
                        male
                          ? 'border-[#b5d2d8] bg-[#edf6f6] text-[#164a57]'
                          : 'border-[#e4c1be] bg-[#fdf1ee] text-[#7c3236]',
                      )}
                    >
                      {male ? 'Rể' : 'Dâu'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {data.spouses.length > 0 && (
              <div className="relative ml-1 flex flex-wrap gap-1.5 pl-2 before:absolute before:top-1/2 before:left-0 before:h-[70%] before:w-px before:-translate-y-1/2 before:bg-border">
                {data.spouses.map((sp) => {
                  const sm = sp.person.gender === 'male';
                  return (
                    <button
                      key={sp.person.id}
                      type="button"
                      title={sp.note || (sm ? 'Chồng' : 'Vợ')}
                      onClick={(e) => {
                        e.stopPropagation();
                        openDetail(sp.person.id);
                      }}
                      className={cn(
                        'group/spouse flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-border/70 bg-muted/40 p-1.5 shadow-xs transition-all hover:border-primary/35 hover:bg-card hover:shadow-sm',
                        sp.person.is_deceased && 'bg-muted/70',
                      )}
                    >
                      {ctx.showAvatar && (
                        <TreePersonAvatar
                          src={sp.person.avatar_url}
                          name={sp.person.full_name}
                          gender={sp.person.gender}
                          isDeceased={sp.person.is_deceased}
                          seed={sp.person.id}
                          size="sm"
                          className="ring-2 ring-white transition-transform duration-200 group-hover/spouse:scale-105"
                        />
                      )}
                      <span className="max-w-[54px] truncate text-center text-[10px] font-semibold text-foreground/80">
                        {sp.person.full_name.split(' ').pop()}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {hasChildren && isExpanded && (
        <div className="relative z-0 mt-[-16px] origin-top overflow-hidden pt-[16px]">
          <div className="pb-1">
            {data.children.map((child, index) => (
              <OsMindmapNode
                key={child.id}
                personId={child.id}
                level={level + 1}
                isLast={index === data.children.length - 1}
                ctx={ctx}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
