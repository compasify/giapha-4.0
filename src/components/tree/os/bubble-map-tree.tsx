'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { select as d3Select } from 'd3-selection';
import { zoom as d3Zoom, zoomIdentity } from 'd3-zoom';
import { drag as d3Drag } from 'd3-drag';
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
import { Circle, Move } from 'lucide-react';
import type { FamilyChartDatum } from '@/lib/transforms/family-chart-transform';
import { cn } from '@/lib/utils';
import {
  getAvatarPalette,
  resolvePersonAvatarSrc,
} from '../tree-avatar-helpers';
import { chartDataToOsGraph } from './os-adapter';
import {
  dedupeChildrenUnderBloodline,
  getFilteredTreeData,
} from './os-tree-helpers';
import { DEFAULT_OS_FILTERS, type OsPerson } from './os-types';

type Props = {
  data: FamilyChartDatum[];
  onPersonClick?: (personId: number) => void;
  onPersonNameClick?: (personId: number) => void;
  className?: string;
};

interface GraphNode extends SimulationNodeDatum {
  id: string;
  people: OsPerson[];
  radius: number;
  width: number;
  isRoot: boolean;
}

interface GraphLink extends SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
  type: string;
}

export function OsBubbleMapTree({
  data,
  onPersonClick,
  onPersonNameClick,
  className,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [error, setError] = useState<Error | null>(null);
  const onClickRef = useRef(onPersonClick);
  const onNameClickRef = useRef(onPersonNameClick);
  useEffect(() => {
    onClickRef.current = onPersonClick;
    onNameClickRef.current = onPersonNameClick;
  }, [onPersonClick, onPersonNameClick]);

  const { personsMap, adj, roots } = useMemo(
    () => chartDataToOsGraph(data),
    [data],
  );

  const { nodes, links } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const linkArray: GraphLink[] = [];

    const addUnit = (main: OsPerson, spouses: OsPerson[], isRoot: boolean) => {
      if (nodeMap.has(main.id)) return;
      const people = [main, ...spouses];
      const radius = isRoot ? 40 : 30;
      const width = radius * 2 + (people.length - 1) * (radius * 1.5);
      nodeMap.set(main.id, { id: main.id, people, radius, width, isRoot });
    };

    const walk = (personId: string, visited: Set<string>) => {
      if (visited.has(personId)) return;
      visited.add(personId);
      const raw = getFilteredTreeData(
        personId,
        personsMap,
        adj,
        DEFAULT_OS_FILTERS,
      );
      if (!raw.person) return;
      const children = dedupeChildrenUnderBloodline(
        personId,
        raw.children,
        adj,
        personsMap,
      );
      addUnit(
        raw.person,
        raw.spouses.map((s) => s.person),
        roots.some((r) => r.id === personId),
      );
      for (const child of children) {
        linkArray.push({ source: personId, target: child.id, type: 'child' });
        walk(child.id, new Set(visited));
      }
    };

    roots.forEach((r) => walk(r.id, new Set()));
    return { nodes: Array.from(nodeMap.values()), links: linkArray };
  }, [roots, personsMap, adj]);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || nodes.length === 0) return;

    try {
      const width = containerRef.current.clientWidth || 800;
      const height = containerRef.current.clientHeight || 600;
      const topPad = 88;
      const centerY = Math.max(height * 0.48, topPad + 40);

      const simNodes: GraphNode[] = nodes.map((n) => ({ ...n }));
      const simLinks: GraphLink[] = links.map((l) => ({
        source: typeof l.source === 'string' ? l.source : l.source.id,
        target: typeof l.target === 'string' ? l.target : l.target.id,
        type: l.type,
      }));

      const rootNodes = simNodes.filter((n) => n.isRoot);
      if (rootNodes.length === 1) {
        rootNodes[0].fx = width / 2;
        rootNodes[0].fy = centerY;
      } else if (rootNodes.length > 1) {
        rootNodes.forEach((n, i) => {
          n.fx = width / 2 + (i - (rootNodes.length - 1) / 2) * 160;
          n.fy = centerY;
        });
      }

      const svg = d3Select(svgRef.current)
        .attr('viewBox', `0 0 ${width} ${height}`)
        .style('cursor', 'grab');
      svg.selectAll('*').remove();

      const g = svg.append('g');
      const defs = svg.append('defs');

      const shadow = defs
        .append('filter')
        .attr('id', 'os-bubble-shadow')
        .attr('x', '-40%')
        .attr('y', '-40%')
        .attr('width', '180%')
        .attr('height', '180%');
      shadow
        .append('feDropShadow')
        .attr('dx', 0)
        .attr('dy', 2)
        .attr('stdDeviation', 3)
        .attr('flood-color', '#78716c')
        .attr('flood-opacity', 0.18);

      defs
        .append('clipPath')
        .attr('id', 'os-avatar-clip')
        .append('circle')
        .attr('r', 26)
        .attr('cx', 0)
        .attr('cy', 0);
      defs
        .append('clipPath')
        .attr('id', 'os-avatar-clip-root')
        .append('circle')
        .attr('r', 36)
        .attr('cx', 0)
        .attr('cy', 0);

      const zoom = d3Zoom()
        .scaleExtent([0.15, 4])
        .on('zoom', (event: { transform: { toString: () => string } }) => {
          g.attr('transform', event.transform.toString());
        });
      svg.call(zoom);
      svg.call(zoom.transform, zoomIdentity.translate(0, 0).scale(1));
      svg.call(zoom.translateTo, width / 2, centerY);

      const simulation = forceSimulation<GraphNode>(simNodes)
        .force(
          'link',
          forceLink<GraphNode, GraphLink>(simLinks)
            .id((d) => d.id)
            .distance(160),
        )
        .force('charge', forceManyBody().strength(-1300))
        .force(
          'collide',
          forceCollide<GraphNode>()
            .radius((d) => d.width / 2 + 18)
            .iterations(2),
        )
        .force('y', forceY(centerY).strength(0.02));

      const link = g
        .append('g')
        .attr('stroke-opacity', 0.55)
        .selectAll('line')
        .data(simLinks)
        .join('line')
        .attr('stroke', '#d6d3d1')
        .attr('stroke-width', 2)
        .attr('stroke-linecap', 'round');

      const dragBehavior = d3Drag<SVGGElement, GraphNode>()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
          svg.style('cursor', 'grabbing');
        })
        .on('drag', (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          if (!d.isRoot) {
            d.fx = null;
            d.fy = null;
          }
          svg.style('cursor', 'grab');
        });

      const node = g
        .append('g')
        .selectAll('g')
        .data(simNodes)
        .join('g')
        .style('cursor', 'pointer')
        .attr('filter', 'url(#os-bubble-shadow)')
        .on('click', (event: MouseEvent, d: GraphNode) => {
          if (event.defaultPrevented) return;
          if (onNameClickRef.current) onNameClickRef.current(Number(d.id));
          else onClickRef.current?.(Number(d.id));
        })
        .call(dragBehavior);

      node
        .append('rect')
        .attr('x', (d: GraphNode) => -d.width / 2)
        .attr('y', (d: GraphNode) => -d.radius)
        .attr('rx', (d: GraphNode) => d.radius)
        .attr('ry', (d: GraphNode) => d.radius)
        .attr('width', (d: GraphNode) => d.width)
        .attr('height', (d: GraphNode) => d.radius * 2)
        .attr('fill', '#ffffff')
        .attr('stroke', (d: GraphNode) =>
          d.people[0].is_deceased
            ? '#b5a288'
            : d.people[0].gender === 'male'
              ? '#1f5e6b'
              : '#9b4a4e',
        )
        .attr('stroke-width', (d: GraphNode) => (d.isRoot ? 3 : 2));

      node
        .filter((d: GraphNode) => d.isRoot)
        .append('rect')
        .attr('x', (d: GraphNode) => -d.width / 2 - 4)
        .attr('y', (d: GraphNode) => -d.radius - 4)
        .attr('rx', (d: GraphNode) => d.radius + 4)
        .attr('ry', (d: GraphNode) => d.radius + 4)
        .attr('width', (d: GraphNode) => d.width + 8)
        .attr('height', (d: GraphNode) => d.radius * 2 + 8)
        .attr('fill', 'none')
        .attr('stroke', 'rgba(0, 128, 96, 0.28)')
        .attr('stroke-width', 2)
        .attr('pointer-events', 'none')
        .lower();

      node.each((d: GraphNode, idx: number, groups: ArrayLike<SVGGElement>) => {
        const unit = d3Select(groups[idx]);
        d.people.forEach((person: OsPerson, index: number) => {
          const totalSpacing = d.width - d.radius * 2;
          const spacingStep =
            d.people.length > 1 ? totalSpacing / (d.people.length - 1) : 0;
          const startX = -(totalSpacing / 2);
          const cx = startX + index * spacingStep;
          const avatarGroup = unit
            .append('g')
            .attr('transform', `translate(${cx}, 0)`);
          const palette = getAvatarPalette({
            gender: person.gender,
            isDeceased: person.is_deceased,
            seed: person.id,
          });

          avatarGroup
            .append('circle')
            .attr('r', d.radius - 2)
            .attr('fill', palette.bgTo);

          avatarGroup
            .append('image')
            .attr('x', -d.radius + 4)
            .attr('y', -d.radius + 4)
            .attr('width', (d.radius - 4) * 2)
            .attr('height', (d.radius - 4) * 2)
            .attr(
              'clip-path',
              d.isRoot ? 'url(#os-avatar-clip-root)' : 'url(#os-avatar-clip)',
            )
            .attr('preserveAspectRatio', 'xMidYMid slice')
            .attr(
              'href',
              resolvePersonAvatarSrc({
                avatarUrl: person.avatar_url,
                name: person.full_name,
                gender: person.gender,
                isDeceased: person.is_deceased,
                seed: person.id,
              }),
            );
        });
      });

      node
        .append('text')
        .attr('class', 'os-bubble-name')
        .attr('dy', (d: GraphNode) => d.radius + 18)
        .attr('text-anchor', 'middle')
        .attr('fill', '#44403c')
        .attr('font-size', (d: GraphNode) => (d.isRoot ? '13px' : '11.5px'))
        .attr('font-weight', (d: GraphNode) => (d.isRoot ? '700' : '600'))
        .attr('paint-order', 'stroke')
        .attr('stroke', '#faf9f7')
        .attr('stroke-width', 4)
        .style('cursor', 'pointer')
        .style('pointer-events', 'all')
        .text((d: GraphNode) =>
          d.people
            .map((p: OsPerson) => p.full_name.split(' ').pop())
            .join(' & '),
        )
        .on('click', (event: MouseEvent, d: GraphNode) => {
          event.stopPropagation();
          if (onNameClickRef.current) onNameClickRef.current(Number(d.id));
          else onClickRef.current?.(Number(d.id));
        });

      node.append('title').text((d: GraphNode) =>
        d.people
          .map(
            (p: OsPerson) => p.full_name + (p.is_in_law ? ' (dâu/rể)' : ''),
          )
          .join(' · '),
      );

      simulation.on('tick', () => {
        link
          .attr('x1', (d: GraphLink) => (d.source as GraphNode).x ?? 0)
          .attr('y1', (d: GraphLink) => (d.source as GraphNode).y ?? 0)
          .attr('x2', (d: GraphLink) => (d.target as GraphNode).x ?? 0)
          .attr('y2', (d: GraphLink) => (d.target as GraphNode).y ?? 0);
        node.attr(
          'transform',
          (d: GraphNode) => `translate(${d.x ?? 0},${d.y ?? 0})`,
        );
      });

      return () => {
        simulation.stop();
      };
    } catch (err) {
      console.error(err);
      const nextErr = err instanceof Error ? err : new Error('Unknown error');
      queueMicrotask(() => setError(nextErr));
    }
  }, [nodes, links]);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center bg-[#faf9f7] p-4 text-center text-stone-500">
        Bong bóng không hỗ trợ trên trình duyệt này ({error.message}).
      </div>
    );
  }

  if (nodes.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#faf9f7] p-12 text-stone-500">
        <div className="mb-4 inline-flex size-16 items-center justify-center rounded-full bg-stone-100 shadow-inner">
          <Circle className="size-8 text-stone-300" />
        </div>
        <p className="font-medium tracking-wide text-stone-600">Gia phả trống</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'absolute inset-0 overflow-hidden bg-transparent',
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-background/70 to-transparent"
        aria-hidden
      />
      <div ref={containerRef} className="h-full w-full">
        <svg ref={svgRef} className="block h-full w-full" />
      </div>
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-stone-200/60 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-stone-500 shadow-sm backdrop-blur-md">
        <Move className="size-3.5 text-stone-400" aria-hidden />
        Kéo / zoom · click bong bóng xem/sửa hồ sơ
      </div>
    </div>
  );
}
