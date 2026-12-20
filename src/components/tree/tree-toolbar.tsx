'use client';

import { useState, type ReactNode } from 'react';
import {
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  Search,
  Undo2,
  Redo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { FamilyChartInstance } from './family-tree';
import type { FamilyChartDatum } from '@/lib/transforms/family-chart-transform';
import type { EditTreeInstance } from './tree-edit-integration';

interface TreeToolbarProps {
  chart: FamilyChartInstance | null;
  data: FamilyChartDatum[];
  editTree?: EditTreeInstance | null;
  leftExtras?: ReactNode;
  centerContent?: ReactNode;
  rightControls?: ReactNode;
  /** Backwards-compatible alias for leftExtras */
  extraControls?: ReactNode;
  onSelectPerson?: (id: string) => void;
  searchSelectRef?: React.RefObject<HTMLButtonElement | null>;
}

export function TreeToolbar({
  chart,
  data,
  editTree,
  leftExtras,
  centerContent,
  rightControls,
  extraControls,
  onSelectPerson,
  searchSelectRef,
}: TreeToolbarProps) {
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>(
    'vertical',
  );
  const [, forceUpdate] = useState(0);

  function handlePersonSelect(id: string) {
    if (chart) {
      chart.updateMainId(id);
      chart.updateTree({ tree_position: 'main_to_middle' });
    }
    onSelectPerson?.(id);
  }

  function handleOrientationToggle(next: 'horizontal' | 'vertical') {
    if (!chart) return;
    if (next === 'horizontal') {
      chart.setOrientationHorizontal();
    } else {
      chart.setOrientationVertical();
    }
    chart.updateTree({ tree_position: 'fit' });
    setOrientation(next);
  }

  function handleUndo() {
    if (!editTree?.history.canBack()) return;
    editTree.history.back();
    forceUpdate((n) => n + 1);
  }

  function handleRedo() {
    if (!editTree?.history.canForward()) return;
    editTree.history.forward();
    forceUpdate((n) => n + 1);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-1.5 2xl:grid 2xl:grid-cols-[1fr_auto_1fr]">
      {/* Left: Search, Orientation, Undo/Redo, Branch & Split controls */}
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <Select onValueChange={handlePersonSelect}>
          <SelectTrigger
            ref={searchSelectRef}
            size="sm"
            className="h-8 w-44 gap-1.5 bg-background/80 text-xs sm:w-52"
          >
            <Search
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <SelectValue placeholder="Tìm thành viên..." />
          </SelectTrigger>
          <SelectContent>
            {data.map((d) => {
              const name = [d.data.ho, d.data.ten_dem, d.data.ten]
                .filter(Boolean)
                .join(' ');
              return (
                <SelectItem key={d.id} value={d.id}>
                  {name || '(Không rõ)'}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        {chart && (
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={orientation === 'horizontal' ? 'default' : 'outline'}
                  size="icon-sm"
                  onClick={() => handleOrientationToggle('horizontal')}
                  aria-label="Sơ đồ ngang"
                >
                  <AlignHorizontalJustifyCenter className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Sơ đồ ngang</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={orientation === 'vertical' ? 'default' : 'outline'}
                  size="icon-sm"
                  onClick={() => handleOrientationToggle('vertical')}
                  aria-label="Sơ đồ dọc"
                >
                  <AlignVerticalJustifyCenter className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Sơ đồ dọc</TooltipContent>
            </Tooltip>
          </div>
        )}

        {editTree && (
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={handleUndo}
                  disabled={!editTree.history.canBack()}
                  aria-label="Hoàn tác"
                >
                  <Undo2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Hoàn tác (Ctrl+Z)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={handleRedo}
                  disabled={!editTree.history.canForward()}
                  aria-label="Làm lại"
                >
                  <Redo2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                Làm lại (Ctrl+Shift+Z)
              </TooltipContent>
            </Tooltip>
          </div>
        )}

        {leftExtras}
        {extraControls}
      </div>

      {/* Center: 8-mode display switcher */}
      {centerContent && (
        <div className="flex justify-center">{centerContent}</div>
      )}

      {/* Right: Backdrop, Style, Health, Export, Book, Share, Settings */}
      {rightControls && (
        <div className="flex items-center justify-end gap-1">
          {rightControls}
        </div>
      )}
    </div>
  );
}
