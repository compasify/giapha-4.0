'use client';

import { useRef, useEffect } from 'react';
import type {
  FamilyChartDatum,
  LinkCategory,
} from '@/lib/transforms/family-chart-transform';
import {
  TREE_DISPLAY_MODES,
  type TreeDisplayModeId,
} from '@/lib/tree/tree-display-modes';
import type { LinkShapeId } from '@/lib/tree/tree-style-config';
import { observeLinkStylesWithShape } from './tree-link-helpers';
import {
  vietnameseCardHtml,
  setTreeDisplayMode,
  setPersonIndex,
} from './tree-card-template';
import { initEditTree, type EditTreeInstance } from './tree-edit-integration';
import './tree-modes.css';

interface FamilyTreeProps {
  data: FamilyChartDatum[];
  linkMap?: Map<string, LinkCategory>;
  displayMode?: TreeDisplayModeId;
  linkShape?: LinkShapeId;
  spacingX?: number;
  spacingY?: number;
  onPersonClick?: (personId: number) => void;
  onPersonDoubleClick?: (personId: number) => void;
  onChartReady?: (chart: FamilyChartInstance) => void;
  onEditReady?: (editTree: EditTreeInstance) => void;
}

export interface FamilyChartInstance {
  updateMainId: (id: string) => void;
  updateData: (data: FamilyChartDatum[]) => FamilyChartInstance;
  updateTree: (props?: {
    initial?: boolean;
    tree_position?: string;
    transition_time?: number;
  }) => void;
  setTransitionTime?: (ms: number) => FamilyChartInstance;
  setOrientationHorizontal: () => FamilyChartInstance;
  setOrientationVertical: () => FamilyChartInstance;
  setCardXSpacing: (n: number) => FamilyChartInstance;
  setCardYSpacing: (n: number) => FamilyChartInstance;
  setPersonDropdown: (
    getLabel: (d: { data: { data: FamilyChartDatum['data'] } }) => string,
    config?: {
      cont?: HTMLElement;
      onSelect?: (id: string) => void;
      placeholder?: string;
    },
  ) => FamilyChartInstance;
  svg: SVGElement;
  cont: HTMLElement;
}

interface F3Card {
  setCardInnerHtmlCreator: (fn: (d: unknown) => string) => F3Card;
  setStyle: (s: string) => F3Card;
  setOnCardClick: (fn: (e: Event, d: unknown) => void) => F3Card;
  setCardDim: (dim: Record<string, number | boolean>) => F3Card;
}

interface F3Chart extends FamilyChartInstance {
  setCardHtml: () => F3Card;
  setSingleParentEmptyCard: (show: boolean) => F3Chart;
  setSortChildrenFunction: (
    fn: (
      a: { data: Record<string, unknown> },
      b: { data: Record<string, unknown> },
    ) => number,
  ) => F3Chart;
  setDuplicateBranchToggle: (show: boolean) => F3Chart;
  setModifyTreeHierarchy: (
    fn: ((root: unknown, isAncestry: boolean) => void) | undefined,
  ) => F3Chart;
  setTransitionTime: (ms: number) => F3Chart;
  editTree: () => unknown;
}

interface F3Module {
  createChart: (el: HTMLElement, data: FamilyChartDatum[]) => F3Chart;
  default?: F3Module;
}

function sortByBirthOrder(
  a: { data: Record<string, unknown> },
  b: { data: Record<string, unknown> },
): number {
  const orderA = (a.data.birth_order as number) ?? 0;
  const orderB = (b.data.birth_order as number) ?? 0;
  return orderA - orderB;
}

function cloneChartData(data: FamilyChartDatum[]): FamilyChartDatum[] {
  return data.map((d) => ({
    ...d,
    data: { ...d.data },
    rels: {
      parents: [...d.rels.parents],
      spouses: [...d.rels.spouses],
      children: [...d.rels.children],
    },
  }));
}

function dataStructureKey(data: FamilyChartDatum[]): string {
  return data
    .map(
      (d) =>
        `${d.id}:${d.rels.parents.join(',')};${d.rels.spouses.join(',')};${d.rels.children.join(',')}`,
    )
    .sort()
    .join('|');
}

function destroyChart(
  container: HTMLElement | null,
  linkCleanup: (() => void) | null,
  editTree: EditTreeInstance | null,
) {
  linkCleanup?.();
  editTree?.destroy();
  if (container) container.innerHTML = '';
}

export function FamilyTree({
  data,
  linkMap,
  displayMode = 'standard',
  linkShape = 'orthogonal',
  spacingX = 1,
  spacingY = 1,
  onPersonClick,
  onPersonDoubleClick,
  onChartReady,
  onEditReady,
}: FamilyTreeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<FamilyChartInstance | null>(null);
  const linkObserverCleanupRef = useRef<(() => void) | null>(null);
  const f3ModuleRef = useRef<F3Module | null>(null);
  const editTreeRef = useRef<EditTreeInstance | null>(null);
  const renderedStructureKeyRef = useRef<string>('');
  const renderedModeRef = useRef<TreeDisplayModeId | null>(null);

  const onPersonClickRef = useRef(onPersonClick);
  onPersonClickRef.current = onPersonClick;
  const onPersonDoubleClickRef = useRef(onPersonDoubleClick);
  onPersonDoubleClickRef.current = onPersonDoubleClick;
  const onChartReadyRef = useRef(onChartReady);
  onChartReadyRef.current = onChartReady;
  const onEditReadyRef = useRef(onEditReady);
  onEditReadyRef.current = onEditReady;
  const linkMapRef = useRef(linkMap);
  linkMapRef.current = linkMap;
  const linkShapeRef = useRef(linkShape);
  linkShapeRef.current = linkShape;
  const spacingRef = useRef({ x: spacingX, y: spacingY });
  spacingRef.current = { x: spacingX, y: spacingY };

  useEffect(() => {
    if (!data || data.length === 0) return;

    setTreeDisplayMode(displayMode);
    const newKey = dataStructureKey(data);
    const modeChanged = renderedModeRef.current !== displayMode;

    if (chartRef.current && modeChanged) {
      destroyChart(
        containerRef.current,
        linkObserverCleanupRef.current,
        editTreeRef.current,
      );
      linkObserverCleanupRef.current = null;
      editTreeRef.current = null;
      chartRef.current = null;
    } else if (chartRef.current && !modeChanged) {
      setPersonIndex(data);
      setTreeDisplayMode(displayMode);
      chartRef.current.updateData(cloneChartData(data));
      chartRef.current.updateTree({
        tree_position: 'inherit',
        transition_time: 0,
      });
      renderedStructureKeyRef.current = newKey;
      return;
    }

    if (!containerRef.current) return;

    function createChart(
      f3: F3Module,
      container: HTMLElement,
      chartData: FamilyChartDatum[],
      mode: TreeDisplayModeId,
    ) {
      setTreeDisplayMode(mode);
      setPersonIndex(chartData);
      const cfg = TREE_DISPLAY_MODES[mode];
      const chart = f3.createChart(container, cloneChartData(chartData));
      chart.setSingleParentEmptyCard(false);
      chart.setDuplicateBranchToggle(true);
      chart.setSortChildrenFunction(sortByBirthOrder);

      if (mode === 'couple') {
        chart.setModifyTreeHierarchy((root) => {
          const r = root as {
            each: (
              cb: (node: {
                data?: { rels?: { spouses?: string[] } };
                _ignore_spouses?: string[];
              }) => void,
            ) => void;
          };
          r.each((node) => {
            const sps = node.data?.rels?.spouses;
            if (sps?.length) node._ignore_spouses = [...sps];
          });
        });
        const maxSpouses = chartData.reduce(
          (m, d) => Math.max(m, d.rels.spouses?.length ?? 0),
          0,
        );
        const unitW = 8 * 2 + (1 + maxSpouses) * 112 + maxSpouses * 22;
        chart.setCardXSpacing(
          Math.round(Math.max(unitW + 28, 200) * spacingRef.current.x),
        );
        chart.setCardYSpacing(Math.round(140 * spacingRef.current.y));
      } else {
        chart.setModifyTreeHierarchy(undefined);
        chart.setCardXSpacing(
          Math.round((cfg.cardXSpacing || 210) * spacingRef.current.x),
        );
        chart.setCardYSpacing(
          Math.round((cfg.cardYSpacing || 130) * spacingRef.current.y),
        );
      }

      chartRef.current = chart;

      const card = chart.setCardHtml();
      card.setCardDim(cfg.cardDim.w > 0 ? cfg.cardDim : { w: 168, h: 52 });
      card.setCardInnerHtmlCreator((d: unknown) =>
        vietnameseCardHtml(d as Parameters<typeof vietnameseCardHtml>[0]),
      );
      card.setStyle('image-rect');

      let lastClickId = '';
      let lastClickTime = 0;
      card.setOnCardClick((e: Event, d: unknown) => {
        const datum = d as { data: { id: string } };
        const fromTarget = (e.target as HTMLElement | null)?.closest?.(
          '[data-person-id]',
        ) as HTMLElement | null;
        const id = fromTarget?.getAttribute('data-person-id') || datum.data.id;
        const now = Date.now();

        if (id === lastClickId && now - lastClickTime < 400) {
          onPersonDoubleClickRef.current?.(Number(id));
          lastClickId = '';
          lastClickTime = 0;
          return;
        }

        lastClickId = id;
        lastClickTime = now;
        chart.updateMainId(id);
        chart.updateTree({ tree_position: 'main_to_middle' });
        onPersonClickRef.current?.(Number(id));
      });

      chart.updateTree({ initial: true });
      onChartReadyRef.current?.(chart);

      linkObserverCleanupRef.current = observeLinkStylesWithShape(
        chart.svg,
        linkMapRef.current ?? new Map(),
        linkShapeRef.current,
      );

      if (onEditReadyRef.current) {
        const et = initEditTree(
          chart as unknown as { editTree: () => EditTreeInstance },
        );
        editTreeRef.current = et;
        onEditReadyRef.current(et);
      }

      container.dataset.treeMode = mode;
    }

    function mount(f3: F3Module) {
      if (!containerRef.current || chartRef.current) return;
      createChart(f3, containerRef.current, data, displayMode);
      renderedStructureKeyRef.current = newKey;
      renderedModeRef.current = displayMode;
    }

    if (f3ModuleRef.current) {
      mount(f3ModuleRef.current);
      return;
    }

    let cancelled = false;
    import('family-chart').then((mod) => {
      if (cancelled) return;
      const f3 = (mod as unknown as F3Module).default ?? (mod as unknown as F3Module);
      f3ModuleRef.current = f3;
      mount(f3);
    });

    return () => {
      cancelled = true;
    };
  }, [data, displayMode]);

  useEffect(() => {
    const container = containerRef.current;
    return () => {
      destroyChart(
        container,
        linkObserverCleanupRef.current,
        editTreeRef.current,
      );
      linkObserverCleanupRef.current = null;
      editTreeRef.current = null;
      chartRef.current = null;
      f3ModuleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    linkObserverCleanupRef.current?.();
    linkObserverCleanupRef.current = observeLinkStylesWithShape(
      chart.svg,
      linkMap ?? new Map(),
      linkShape,
    );

    return () => {
      linkObserverCleanupRef.current?.();
      linkObserverCleanupRef.current = null;
    };
  }, [linkMap, linkShape]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const cfg = TREE_DISPLAY_MODES[displayMode];
    if (displayMode === 'couple') {
      const maxSpouses = data.reduce(
        (m, d) => Math.max(m, d.rels.spouses?.length ?? 0),
        0,
      );
      const unitW = 8 * 2 + (1 + maxSpouses) * 112 + maxSpouses * 22;
      chart.setCardXSpacing(Math.round(Math.max(unitW + 28, 200) * spacingX));
      chart.setCardYSpacing(Math.round(140 * spacingY));
    } else {
      chart.setCardXSpacing(Math.round((cfg.cardXSpacing || 210) * spacingX));
      chart.setCardYSpacing(Math.round((cfg.cardYSpacing || 130) * spacingY));
    }
    chart.updateTree({ tree_position: 'inherit', transition_time: 120 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spacingX, spacingY]);

  return (
    <div
      ref={containerRef}
      className="f3"
      data-tree-mode={displayMode}
      style={{ width: '100%', height: '100%' }}
      role="tree"
      aria-label="Cây gia phả"
    />
  );
}
