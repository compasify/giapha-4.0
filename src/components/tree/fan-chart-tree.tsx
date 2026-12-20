'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { arc as d3Arc } from 'd3-shape';
import { select as d3Select } from 'd3-selection';
import { zoom as d3Zoom, zoomIdentity } from 'd3-zoom';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { FamilyChartDatum } from '@/lib/transforms/family-chart-transform';
import { Button } from '@/components/ui/button';

interface FanChartTreeProps {
  data: FamilyChartDatum[];
  focusPersonId?: string | null;
  onSelectPerson?: (personId: string) => void;
  onEditPerson?: (person: FamilyChartDatum) => void;
}

interface FanArc {
  id: string;
  datum: FamilyChartDatum;
  depth: number;
  startAngle: number; // radians (0 = 12 o'clock, d3.arc convention)
  endAngle: number;
  innerR: number;
  outerR: number;
}

interface ZoomHandle {
  scaleBy: (selection: unknown, k: number) => void;
  transform: (selection: unknown, t: unknown) => void;
}

const RING_PALETTE = [
  { fill: '#7c1a15', text: '#fff5d6', stroke: '#e6ba5c' }, // Center (Root)
  { fill: '#c88d2c', text: '#2e1606', stroke: '#fff7e2' }, // Ring 1
  { fill: '#0e6b54', text: '#ffffff', stroke: '#e8f5ef' }, // Ring 2
  { fill: '#2c5a7a', text: '#ffffff', stroke: '#e6f0f7' }, // Ring 3
  { fill: '#8f5a38', text: '#ffffff', stroke: '#f7ece3' }, // Ring 4
  { fill: '#6c5a7a', text: '#ffffff', stroke: '#f2ecf7' }, // Ring 5
];

function shortDisplayName(d: FamilyChartDatum): string {
  const full = [d.data.ho, d.data.ten_dem, d.data.ten]
    .filter(Boolean)
    .join(' ');
  if (full.length <= 16) return full || '(Không rõ)';
  return (
    [d.data.ten_dem, d.data.ten].filter(Boolean).join(' ') ||
    d.data.ten ||
    '(Không rõ)'
  );
}

/**
 * Interactive 5-generation concentric Fan Chart (Biểu đồ Quạt) powered by D3 (`d3-shape` arc & `d3-zoom`).
 * Supports Descendants (từ Thủy tổ tỏa xuống) and Ancestors (từ 1 người tỏa lên),
 * zoom/pan, click to select/edit, and double-click any wedge to re-center.
 */
export function FanChartTree({
  data,
  focusPersonId = null,
  onSelectPerson,
  onEditPerson,
}: FanChartTreeProps) {
  const byId = useMemo(() => new Map(data.map((d) => [d.id, d])), [data]);
  const defaultRootId = useMemo(() => {
    const noParents = data.find((d) => d.rels.parents.length === 0);
    return noParents?.id ?? data[0]?.id ?? null;
  }, [data]);

  const [manualCenter, setManualCenter] = useState<{
    forFocus: string | null;
    id: string | null;
  }>({ forFocus: focusPersonId, id: null });
  const [direction, setDirection] = useState<'descendants' | 'ancestors'>(
    'descendants',
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomHandle | null>(null);

  const preferredCenterId =
    manualCenter.forFocus === focusPersonId && manualCenter.id
      ? manualCenter.id
      : focusPersonId;

  const activeCenterId =
    preferredCenterId && byId.has(preferredCenterId)
      ? preferredCenterId
      : defaultRootId;
  const centerDatum = activeCenterId
    ? (byId.get(activeCenterId) ?? null)
    : null;

  const { arcs, maxDepth } = useMemo(() => {
    if (!centerDatum) return { arcs: [] as FanArc[], maxDepth: 0 };

    const MAX_RING = 5;
    const TOTAL_SPAN_RAD = (220 * Math.PI) / 180;
    const START_ANGLE_RAD = -TOTAL_SPAN_RAD / 2;
    const visited = new Set<string>([centerDatum.id]);

    type TreeNode = {
      datum: FamilyChartDatum;
      depth: number;
      children: TreeNode[];
      weight: number;
    };

    function buildSubtree(datum: FamilyChartDatum, depth: number): TreeNode {
      const nextIds =
        direction === 'descendants' ? datum.rels.children : datum.rels.parents;
      const children: TreeNode[] = [];
      if (depth < MAX_RING) {
        for (const nid of nextIds) {
          if (visited.has(nid)) continue;
          const target = byId.get(nid);
          if (!target) continue;
          visited.add(nid);
          children.push(buildSubtree(target, depth + 1));
        }
      }
      const weight =
        children.length === 0
          ? 1
          : children.reduce((sum, c) => sum + c.weight, 0);
      return { datum, depth, children, weight };
    }

    const rootNode = buildSubtree(centerDatum, 0);
    const built: FanArc[] = [];
    let deepest = 0;
    const BASE_R = 76;
    const RING_W = 74;

    function assignAngles(node: TreeNode, sAngle: number, eAngle: number) {
      if (node.depth > deepest) deepest = node.depth;
      if (node.depth > 0) {
        built.push({
          id: node.datum.id,
          datum: node.datum,
          depth: node.depth,
          startAngle: sAngle,
          endAngle: eAngle,
          innerR: BASE_R + (node.depth - 1) * RING_W,
          outerR: BASE_R + node.depth * RING_W - 4,
        });
      }
      if (node.children.length === 0) return;
      let cursor = sAngle;
      const totalW = node.children.reduce((s, c) => s + c.weight, 0);
      for (const child of node.children) {
        const span = ((eAngle - sAngle) * child.weight) / totalW;
        assignAngles(child, cursor, cursor + span);
        cursor += span;
      }
    }

    assignAngles(rootNode, START_ANGLE_RAD, START_ANGLE_RAD + TOTAL_SPAN_RAD);
    return { arcs: built, maxDepth: deepest };
  }, [centerDatum, direction, byId]);

  const arcGenerator = useMemo(
    () =>
      d3Arc<FanArc>()
        .innerRadius((d) => d.innerR)
        .outerRadius((d) => d.outerR)
        .startAngle((d) => d.startAngle)
        .endAngle((d) => d.endAngle)
        .padAngle(0.004)
        .cornerRadius(3),
    [],
  );

  // Attach smooth d3-zoom for pan & zoom on the fan SVG
  useEffect(() => {
    if (!svgRef.current || !gRef.current) return;
    const svg = d3Select(svgRef.current);
    const g = d3Select(gRef.current);

    const zoom = d3Zoom()
      .scaleExtent([0.45, 3.2])
      .on('zoom', (event: { transform: { toString: () => string } }) => {
        g.attr('transform', `translate(500, 500) ${event.transform.toString()}`);
      });

    zoomRef.current = zoom as ZoomHandle;
    svg.call(zoom);
    svg.call(zoom.transform, zoomIdentity);

    return () => {
      svg.on('.zoom', null);
    };
  }, [activeCenterId, direction]);

  function handleZoomBy(factor: number) {
    if (!svgRef.current || !zoomRef.current) return;
    d3Select(svgRef.current).call(zoomRef.current.scaleBy, factor);
  }

  function handleResetView() {
    if (!svgRef.current || !zoomRef.current) return;
    d3Select(svgRef.current).call(zoomRef.current.transform, zoomIdentity);
  }

  function handleNodeClick(datum: FamilyChartDatum) {
    onSelectPerson?.(datum.id);
    onEditPerson?.(datum);
  }

  if (!centerDatum) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-muted-foreground">
        Chưa có dữ liệu thành viên để vẽ Biểu đồ Quạt.
      </div>
    );
  }

  const hoveredDatum = hoveredId ? byId.get(hoveredId) : null;

  return (
    <div className="flex h-full w-full flex-col items-center justify-between overflow-hidden bg-transparent px-4 pb-3 pt-2">
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
        <svg
          ref={svgRef}
          viewBox="30 30 940 620"
          className="h-full max-h-full w-full max-w-[980px] cursor-grab select-none drop-shadow-sm active:cursor-grabbing"
          role="img"
          aria-label="Biểu đồ quạt gia phả 5 đời"
        >
          <g ref={gRef} transform="translate(500, 500)">
            {arcs.map((arc) => {
              const palette = RING_PALETTE[arc.depth % RING_PALETTE.length];
              const pathD = arcGenerator(arc) ?? '';
              const [cxPos, cyPos] = arcGenerator.centroid(arc);
              const midDeg =
                (((arc.startAngle + arc.endAngle) / 2) * 180) / Math.PI;
              const spanDeg = ((arc.endAngle - arc.startAngle) * 180) / Math.PI;
              const isHovered = hoveredId === arc.id;
              const textAngle =
                midDeg > 90 || midDeg < -90 ? midDeg + 180 : midDeg;

              return (
                <g
                  key={arc.id}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => setHoveredId(arc.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => handleNodeClick(arc.datum)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setManualCenter({ forFocus: focusPersonId, id: arc.id });
                  }}
                >
                  <path
                    d={pathD}
                    fill={palette.fill}
                    fillOpacity={isHovered ? 1 : 0.9}
                    stroke={palette.stroke}
                    strokeWidth={isHovered ? 2.6 : 1.4}
                  />
                  {spanDeg >= 10 && (
                    <text
                      x={cxPos}
                      y={cyPos}
                      fill={palette.text}
                      fontSize={spanDeg > 24 ? 12.5 : 10}
                      fontWeight={600}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${textAngle.toFixed(1)}, ${cxPos.toFixed(1)}, ${cyPos.toFixed(1)})`}
                    >
                      {shortDisplayName(arc.datum)}
                    </text>
                  )}
                </g>
              );
            })}

            <g
              className="cursor-pointer"
              onMouseEnter={() => setHoveredId(centerDatum.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => handleNodeClick(centerDatum)}
            >
              <circle
                cx={0}
                cy={0}
                r={70}
                fill={RING_PALETTE[0].fill}
                stroke={RING_PALETTE[0].stroke}
                strokeWidth={3}
              />
              <text
                x={0}
                y={-8}
                fill={RING_PALETTE[0].text}
                fontSize={13.5}
                fontWeight={700}
                textAnchor="middle"
              >
                {shortDisplayName(centerDatum)}
              </text>
              <text
                x={0}
                y={14}
                fill="#f3d696"
                fontSize={10.5}
                textAnchor="middle"
              >
                {centerDatum.data.birth_year || 'Trung tâm'}
              </text>
            </g>
          </g>
        </svg>

        <div className="absolute right-2 bottom-2 flex flex-col gap-1 rounded-xl border border-border/80 bg-card/90 p-1 shadow-sm backdrop-blur-md">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => handleZoomBy(1.25)}
            title="Phóng to"
            aria-label="Phóng to"
          >
            <ZoomIn className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => handleZoomBy(0.8)}
            title="Thu nhỏ"
            aria-label="Thu nhỏ"
          >
            <ZoomOut className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={handleResetView}
            title="Đặt lại khung nhìn"
            aria-label="Đặt lại khung nhìn"
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>
      </div>

      <div className="z-20 flex flex-wrap items-center justify-center gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-full border border-border/80 bg-card/92 p-1 text-xs shadow-sm backdrop-blur-md">
          <button
            type="button"
            onClick={() => setDirection('descendants')}
            className={`rounded-full px-3 py-1 font-medium transition-colors ${
              direction === 'descendants'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Tỏa xuống Hậu duệ
          </button>
          <button
            type="button"
            onClick={() => setDirection('ancestors')}
            className={`rounded-full px-3 py-1 font-medium transition-colors ${
              direction === 'ancestors'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Ngược lên Tổ tiên
          </button>
          {activeCenterId !== defaultRootId && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 gap-1 rounded-full px-2 text-xs"
              onClick={() =>
                setManualCenter({
                  forFocus: focusPersonId,
                  id: defaultRootId,
                })
              }
            >
              <RotateCcw className="h-3 w-3" />
              Về Thủy tổ
            </Button>
          )}
        </div>

        <div className="rounded-full border border-border/70 bg-card/90 px-4 py-1.5 text-xs text-muted-foreground shadow-xs backdrop-blur-sm">
          {hoveredDatum ? (
            <span>
              <strong className="text-foreground">
                {[
                  hoveredDatum.data.ho,
                  hoveredDatum.data.ten_dem,
                  hoveredDatum.data.ten,
                ]
                  .filter(Boolean)
                  .join(' ')}
              </strong>{' '}
              {hoveredDatum.data.birth_year
                ? `(${hoveredDatum.data.birth_year})`
                : ''}{' '}
              · Bấm xem/sửa · Nhấp đúp đổi tâm
            </span>
          ) : (
            <span>
              {arcs.length + 1} thành viên ({maxDepth + 1} vòng đời) · Kéo/zoom
              · Bấm chọn · Nhấp đúp đổi tâm quạt
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
