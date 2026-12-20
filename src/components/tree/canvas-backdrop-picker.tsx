'use client';

import { Check, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  HERITAGE_TEMPLATES,
  HERITAGE_TEMPLATE_ORDER,
  type HeritageTemplateId,
} from '@/lib/export/heritage-templates';
import { cn } from '@/lib/utils';

interface CanvasBackdropPickerProps {
  value: HeritageTemplateId;
  onChange: (id: HeritageTemplateId) => void;
}

export function CanvasBackdropPicker({
  value,
  onChange,
}: CanvasBackdropPickerProps) {
  const current = HERITAGE_TEMPLATES[value];

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant={value !== 'modern' ? 'secondary' : 'outline'}
              size="icon-sm"
              className={cn(
                value !== 'modern' && 'border border-primary/25 text-primary',
              )}
              aria-label={`Nền phả đồ: ${current.name}`}
            >
              <Palette className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          Nền phả đồ: {current.name}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-72 p-1.5">
        <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">
          Nền phả đồ mô phỏng thực tế
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {HERITAGE_TEMPLATE_ORDER.map((id) => {
          const tpl = HERITAGE_TEMPLATES[id];
          const active = value === id;
          return (
            <DropdownMenuItem
              key={id}
              onSelect={() => onChange(id)}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg p-2"
            >
              <div
                className="h-9 w-12 shrink-0 overflow-hidden rounded border border-black/10"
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
                    <span className="h-5 w-7 rounded-xs border border-primary/35 bg-white" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  {tpl.name}
                </p>
                <p className="line-clamp-1 text-[11px] text-muted-foreground">
                  {tpl.subtitle}
                </p>
              </div>
              {active && <Check className="size-4 shrink-0 text-primary" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
