'use client';

import {
  Circle,
  HeartHandshake,
  LayoutList,
  List,
  ListTree,
  Network,
  PieChart,
  ScrollText,
  type LucideIcon,
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  TREE_DISPLAY_MODE_LIST,
  type TreeDisplayModeId,
} from '@/lib/tree/tree-display-modes';
import { cn } from '@/lib/utils';

type Props = {
  value: TreeDisplayModeId;
  onChange: (mode: TreeDisplayModeId) => void;
  className?: string;
};

const MODE_ICONS: Record<TreeDisplayModeId, LucideIcon> = {
  list: List,
  standard: Network,
  compact: LayoutList,
  couple: HeartHandshake,
  heritage: ScrollText,
  mindmap: ListTree,
  bubble: Circle,
  fan: PieChart,
};

/**
 * Compact icon-only segmented control for switching across all 8 tree display modes.
 */
export function TreeDisplayModePicker({ value, onChange, className }: Props) {
  return (
    <div
      role="tablist"
      aria-label="Kiểu hiển thị cây"
      className={cn(
        'relative inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg',
        'border border-border/80 bg-muted/65 p-0.5',
        'scrollbar-none [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      {TREE_DISPLAY_MODE_LIST.map((mode) => {
        const active = value === mode.id;
        const Icon = MODE_ICONS[mode.id];
        return (
          <Tooltip key={mode.id}>
            <TooltipTrigger asChild>
              <button
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={mode.label}
                onClick={() => onChange(mode.id)}
                className={cn(
                  'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-all duration-150',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                  active
                    ? 'border border-border/70 bg-card text-primary shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs">
              <span className="font-semibold">{mode.label}</span>
              <span className="opacity-80"> — {mode.description}</span>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
