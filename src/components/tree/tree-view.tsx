'use client';

import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  type CSSProperties,
} from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BookOpen,
  Download,
  Focus,
  Scissors,
  Settings,
  Share2,
  X,
} from 'lucide-react';
import { FamilyTree, type FamilyChartInstance } from './family-tree';
import { TreeToolbar } from './tree-toolbar';
import { TreeControls, handleZoom } from './tree-controls';
import { RelationshipLegend } from './relationship-legend';
import { TreeDisplayModePicker } from './tree-display-mode-picker';
import { TreeListView } from './tree-list-view';
import { OsMindmapTree } from './os/mindmap-tree';
import { OsBubbleMapTree } from './os/bubble-map-tree';
import { FanChartTree } from './fan-chart-tree';
import { ExportDialog } from './export-dialog';
import { CanvasBackdropPicker } from './canvas-backdrop-picker';
import { TreeStyleCustomizer } from './tree-style-customizer';
import { DataHealthDialog } from './data-health-dialog';
import { ShareDialog } from './share-dialog';
import { XungHoTooltip } from './xung-ho-tooltip';
import {
  setStarredIds,
  setCollapsedState,
  setExpandableChildCounts,
} from './tree-card-template';
import {
  EditSidebar,
  type EditSidebarPerson,
  type ParentRelationType,
} from './edit-sidebar';
import { TreeContextMenu, type ContextMenuAction } from './tree-context-menu';
import { BiographyPopup } from './biography-popup';
import { BranchFilter, filterByBranch } from './branch-filter';
import { DepthSlider, getMaxGeneration, filterByDepth } from './depth-slider';
import { KeyboardShortcutsHelp } from './keyboard-shortcuts-help';
import type { EditTreeInstance } from './tree-edit-integration';
import { EmptyTreeState } from './empty-tree-state';
import { ReparentConfirmDialog } from './reparent-confirm-dialog';
import {
  TreeSelectionOverlay,
  getSubtreeIds,
  type SelectionMode,
} from './tree-selection';
import { SplitPreviewPanel } from './split-preview-panel';
import { SplitNameDialog } from './split-name-dialog';
import { ShareBranchDialog } from './share-branch-dialog';
import {
  isTreeDisplayModeId,
  loadTreeDisplayMode,
  saveTreeDisplayMode,
  TREE_DISPLAY_MODES,
  type TreeDisplayModeId,
} from '@/lib/tree/tree-display-modes';
import {
  HERITAGE_TEMPLATES,
  loadCanvasBackdrop,
  saveCanvasBackdrop,
  type HeritageTemplateId,
} from '@/lib/export/heritage-templates';
import {
  DEFAULT_TREE_STYLE,
  getEffectiveCardRadius,
  getLinkDashArray,
  loadTreeStyleConfig,
  resolveCardStyle,
  saveTreeStyleConfig,
  type TreeStyleConfig,
} from '@/lib/tree/tree-style-config';
import { filterByCollapsed } from '@/lib/utils/filter-collapsed-tree';
import type {
  FamilyChartDatum,
  RelationshipInfo,
} from '@/lib/transforms/family-chart-transform';
import { useStarredStore } from '@/stores/starred-store';
import { useFamilyTreeData } from '@/hooks/use-family-tree-data';
import { useLineage, useUpdateLineage } from '@/hooks/use-lineages';
import { useTreeDragDrop } from '@/hooks/use-tree-drag-drop';
import { useSplitLineage } from '@/hooks/use-split-lineage';
import {
  useTreeCrud,
  useAddAncestor,
  useReorderChildren,
  useReparent,
  useCreateRootPerson,
  useSetParent,
  useRemoveParent,
} from '@/app/(app)/lineage/[id]/tree-view-helpers';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import './tree-modes.css';

function findSiblings(personId: string, data: FamilyChartDatum[]): string[] {
  const dataMap = new Map(data.map((d) => [d.id, d]));
  const person = dataMap.get(personId);
  if (!person) return [personId];

  const parentId = person.rels.parents[0];
  if (!parentId) return [personId];

  const parent = dataMap.get(parentId);
  if (!parent) return [personId];

  return parent.rels.children.filter((cid) => dataMap.has(cid));
}

interface TreeViewProps {
  lineageId: number;
}

export function TreeView({ lineageId }: TreeViewProps) {
  const { data: lineage } = useLineage(lineageId);
  const updateLineageMutation = useUpdateLineage();
  const {
    data: transformResult,
    isLoading,
    error,
  } = useFamilyTreeData(lineageId);
  const treeData = useMemo(
    () => transformResult?.data ?? [],
    [transformResult],
  );
  const linkMap = useMemo(
    () => transformResult?.linkMap ?? new Map(),
    [transformResult],
  );
  const relationshipMap = useMemo(
    () => transformResult?.relationshipMap ?? new Map(),
    [transformResult],
  );

  const {
    handleSave,
    handleDelete,
    handleAddRelative,
    handleLinkExistingSpouse,
  } = useTreeCrud(lineageId);
  const handleAddAncestor = useAddAncestor(lineageId);
  const handleReorderChildren = useReorderChildren(lineageId);
  const handleReparent = useReparent(lineageId);
  const handleCreateRoot = useCreateRootPerson(lineageId);
  const handleSetParent = useSetParent(lineageId);
  const handleRemoveParent = useRemoveParent(lineageId);

  const [chart, setChart] = useState<FamilyChartInstance | null>(null);
  const [editTree, setEditTree] = useState<EditTreeInstance | null>(null);
  const editTreeRef = useRef<EditTreeInstance | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const treeContentRef = useRef<HTMLDivElement>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarPerson, setSidebarPerson] = useState<EditSidebarPerson | null>(
    null,
  );
  const [sidebarMode, setSidebarMode] = useState<'edit' | 'new'>('edit');
  const [sidebarRelativeType, setSidebarRelativeType] = useState<
    'father' | 'mother' | 'spouse' | 'son' | 'daughter' | undefined
  >(undefined);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showShare, setShowShare] = useState(false);

  // Backdrop & Tree Style appearance state (local optimistic + persisted to lineage.settings.tree_appearance)
  const [canvasBackdrop, setCanvasBackdrop] = useState<HeritageTemplateId>(() =>
    loadCanvasBackdrop(),
  );
  const [treeStyle, setTreeStyle] = useState<TreeStyleConfig>(() =>
    loadTreeStyleConfig(),
  );
  const appearanceHydratedRef = useRef<number | null>(null);
  const appearanceSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const searchParams = useSearchParams();
  const displayFromUrl = searchParams.get('display');

  const [displayMode, setDisplayMode] = useState<TreeDisplayModeId>(() => {
    if (displayFromUrl && isTreeDisplayModeId(displayFromUrl)) {
      return displayFromUrl;
    }
    return loadTreeDisplayMode();
  });

  // Hydrate backdrop, tree style, and preferred display mode from lineage.settings
  useEffect(() => {
    if (!lineage || appearanceHydratedRef.current === lineage.id) return;
    appearanceHydratedRef.current = lineage.id;

    const saved = lineage.settings?.tree_appearance as
      | { backdrop_id?: string; tree_style?: Partial<TreeStyleConfig> }
      | undefined;

    if (saved?.backdrop_id && saved.backdrop_id in HERITAGE_TEMPLATES) {
      const serverBackdrop = saved.backdrop_id as HeritageTemplateId;
      setCanvasBackdrop(serverBackdrop);
      saveCanvasBackdrop(serverBackdrop);
    }
    if (saved?.tree_style && typeof saved.tree_style === 'object') {
      const merged: TreeStyleConfig = {
        ...DEFAULT_TREE_STYLE,
        ...saved.tree_style,
      };
      setTreeStyle(merged);
      saveTreeStyleConfig(merged);
    }
    const savedMode = lineage.settings?.display_mode;
    if (
      !displayFromUrl &&
      typeof savedMode === 'string' &&
      isTreeDisplayModeId(savedMode)
    ) {
      setDisplayMode(savedMode);
      saveTreeDisplayMode(savedMode);
    }
  }, [lineage, displayFromUrl]);

  useEffect(() => {
    return () => {
      if (appearanceSaveTimerRef.current)
        clearTimeout(appearanceSaveTimerRef.current);
    };
  }, []);

  const persistAppearanceToServer = useCallback(
    (
      nextBackdrop: HeritageTemplateId,
      nextStyle: TreeStyleConfig,
      nextMode?: TreeDisplayModeId,
    ) => {
      if (!lineageId) return;
      if (appearanceSaveTimerRef.current)
        clearTimeout(appearanceSaveTimerRef.current);
      appearanceSaveTimerRef.current = setTimeout(() => {
        const nextSettings: Record<string, unknown> = {
          ...(lineage?.settings ?? {}),
          tree_appearance: {
            backdrop_id: nextBackdrop,
            tree_style: nextStyle,
          },
          ...(nextMode ? { display_mode: nextMode } : {}),
        };
        updateLineageMutation
          .mutateAsync({
            id: lineageId,
            payload: { settings: nextSettings },
          })
          .catch(() => {
            // Public/read-only viewers keep local preview silently
          });
      }, 650);
    },
    [lineageId, lineage?.settings, updateLineageMutation],
  );

  const handleBackdropChange = useCallback(
    (next: HeritageTemplateId) => {
      setCanvasBackdrop(next);
      saveCanvasBackdrop(next);
      persistAppearanceToServer(next, treeStyle);
    },
    [persistAppearanceToServer, treeStyle],
  );

  const handleTreeStyleChange = useCallback(
    (next: TreeStyleConfig) => {
      setTreeStyle(next);
      saveTreeStyleConfig(next);
      persistAppearanceToServer(canvasBackdrop, next);
    },
    [persistAppearanceToServer, canvasBackdrop],
  );

  const handleDisplayModeChange = useCallback(
    (mode: TreeDisplayModeId) => {
      setDisplayMode(mode);
      saveTreeDisplayMode(mode);
      if (TREE_DISPLAY_MODES[mode].engine !== 'chart') {
        setChart(null);
        setEditTree(null);
        editTreeRef.current = null;
      }
      persistAppearanceToServer(canvasBackdrop, treeStyle, mode);
    },
    [canvasBackdrop, treeStyle, persistAppearanceToServer],
  );

  // Sync URL ?display= changes
  useEffect(() => {
    if (
      displayFromUrl &&
      isTreeDisplayModeId(displayFromUrl) &&
      displayFromUrl !== displayMode
    ) {
      setDisplayMode(displayFromUrl);
      saveTreeDisplayMode(displayFromUrl);
      if (TREE_DISPLAY_MODES[displayFromUrl].engine !== 'chart') {
        setChart(null);
        setEditTree(null);
        editTreeRef.current = null;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayFromUrl]);

  const activeBackdrop = HERITAGE_TEMPLATES[canvasBackdrop];
  const resolvedCardStyle = resolveCardStyle(
    treeStyle.cardStyle,
    canvasBackdrop,
  );
  const effectiveCardRadius = getEffectiveCardRadius(
    treeStyle,
    resolvedCardStyle,
  );
  const effectiveLinkStroke =
    treeStyle.linkColor === 'auto'
      ? activeBackdrop.linkStroke
      : treeStyle.linkColor;
  const effectiveTopPad =
    treeStyle.topOffsetPct != null
      ? `${treeStyle.topOffsetPct}%`
      : activeBackdrop.canvasTopPad;

  const [branchFilter, setBranchFilter] = useState('all');
  const [focusPersonId, setFocusPersonId] = useState<string | null>(null);
  const [fanFocusId, setFanFocusId] = useState<string | null>(null);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const autoCollapsedLineageRef = useRef<number | null>(null);

  useEffect(() => {
    if (treeData.length <= 40 || autoCollapsedLineageRef.current === lineageId)
      return;
    autoCollapsedLineageRef.current = lineageId;
    const toCollapse = new Set<string>();
    for (const d of treeData) {
      if ((d.data.generation_number ?? 0) >= 4 && d.rels.children.length > 0) {
        toCollapse.add(d.id);
      }
    }
    if (toCollapse.size > 0) setCollapsedIds(toCollapse);
  }, [treeData, lineageId]);

  const [contextMenu, setContextMenu] = useState<{
    personId: string;
    x: number;
    y: number;
  } | null>(null);
  const [reparentPending, setReparentPending] = useState<{
    sourceId: string;
    targetId: string;
  } | null>(null);

  // Split mode state
  const [splitMode, setSplitMode] = useState(
    searchParams.get('mode') === 'split',
  );
  const [splitSelectedIds, setSplitSelectedIds] = useState<Set<string>>(
    new Set(),
  );
  const [splitSelectionMode, setSplitSelectionMode] =
    useState<SelectionMode>('subtree');
  const [showSplitPreview, setShowSplitPreview] = useState(false);
  const [showSplitNameDialog, setShowSplitNameDialog] = useState(false);
  const [showShareBranch, setShowShareBranch] = useState(false);
  const [xungHoOpen, setXungHoOpen] = useState(false);
  const splitMutation = useSplitLineage(lineageId);

  const starredIds = useStarredStore((s) => s.starredIds);
  const toggleStarred = useStarredStore((s) => s.toggle);

  useEffect(() => {
    setStarredIds(new Set(starredIds));
  }, [starredIds]);

  const maxGen = useMemo(
    () => (treeData.length > 0 ? getMaxGeneration(treeData) : 1),
    [treeData],
  );
  const [depthLimit, setDepthLimit] = useState(maxGen);

  useEffect(() => {
    setDepthLimit(maxGen);
  }, [maxGen]);

  const { scopedData, chartData, hiddenCounts, expandableChildCounts } =
    useMemo(() => {
      if (treeData.length === 0) {
        return {
          scopedData: [] as FamilyChartDatum[],
          chartData: [] as FamilyChartDatum[],
          hiddenCounts: new Map<string, number>(),
          expandableChildCounts: new Map<string, number>(),
        };
      }
      let result = filterByBranch(treeData, branchFilter);
      result = filterByDepth(result, depthLimit);

      if (focusPersonId) {
        const dataMap = new Map(result.map((d) => [d.id, d]));
        const included = new Set<string>();

        function collectRelatives(
          id: string,
          depth: number,
          direction: 'up' | 'down',
        ) {
          if (depth < 0 || included.has(id)) return;
          included.add(id);
          const person = dataMap.get(id);
          if (!person) return;
          for (const spouseId of person.rels.spouses) included.add(spouseId);
          const nextIds =
            direction === 'up' ? person.rels.parents : person.rels.children;
          for (const nextId of nextIds)
            collectRelatives(nextId, depth - 1, direction);
        }

        included.add(focusPersonId);
        const focal = dataMap.get(focusPersonId);
        if (focal) {
          for (const spouseId of focal.rels.spouses) included.add(spouseId);
          for (const parentId of focal.rels.parents)
            collectRelatives(parentId, 1, 'up');
          for (const childId of focal.rels.children)
            collectRelatives(childId, 1, 'down');
        }
        result = result.filter((d) => included.has(d.id));
      }

      const childCounts = new Map<string, number>();
      const scopedIds = new Set(result.map((d) => d.id));
      for (const d of result) {
        const cnt = d.rels.children.filter((cid) => scopedIds.has(cid)).length;
        if (cnt > 0) childCounts.set(d.id, cnt);
      }

      const { filtered, hiddenCounts } = filterByCollapsed(
        result,
        collapsedIds,
      );
      return {
        scopedData: result,
        chartData: filtered,
        hiddenCounts,
        expandableChildCounts: childCounts,
      };
    }, [treeData, branchFilter, depthLimit, focusPersonId, collapsedIds]);

  useEffect(() => {
    setCollapsedState(collapsedIds, hiddenCounts);
    setExpandableChildCounts(expandableChildCounts);
  }, [collapsedIds, hiddenCounts, expandableChildCounts]);

  const activeEngine = TREE_DISPLAY_MODES[displayMode].engine;

  const handleTreeDrop = useCallback((sourceId: string, targetId: string) => {
    setReparentPending({ sourceId, targetId });
  }, []);

  useTreeDragDrop({
    data: treeData,
    containerRef,
    onDrop: handleTreeDrop,
    enabled: treeData.length > 0 && activeEngine === 'chart',
  });

  const handleReparentConfirm = useCallback(
    async (relType: ParentRelationType) => {
      if (!reparentPending) return;
      const { sourceId, targetId } = reparentPending;

      const rels = relationshipMap.get(sourceId) ?? [];
      const sourcePerson = treeData.find((d) => d.id === sourceId);
      const parentRel = rels.find(
        (r: RelationshipInfo) =>
          r.toId === sourceId && sourcePerson?.rels.parents.includes(r.fromId),
      );

      if (parentRel) {
        await handleReparent(sourceId, targetId, relType, parentRel.id);
      }
      setReparentPending(null);
    },
    [reparentPending, relationshipMap, treeData, handleReparent],
  );

  const selectedPersonIdRef = useRef<string | null>(null);
  useEffect(() => {
    editTreeRef.current = editTree;
  }, [editTree]);
  useEffect(() => {
    if (sidebarPerson) selectedPersonIdRef.current = sidebarPerson.id;
  }, [sidebarPerson]);

  const openPersonInSidebar = useCallback(
    (id: string) => {
      selectedPersonIdRef.current = id;
      if (chart) {
        chart.updateMainId(id);
        chart.updateTree({ tree_position: 'main_to_middle' });
      }
      if (activeEngine === 'fan') {
        setFanFocusId(id);
      }
      const datum = treeData.find((d) => d.id === id);
      if (datum) {
        setSidebarPerson({ id: datum.id, data: datum.data });
        setSidebarMode('edit');
        setSidebarRelativeType(undefined);
        setSidebarOpen(true);
      }
    },
    [chart, treeData, activeEngine],
  );

  const searchSelectRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if (contextMenu) {
          setContextMenu(null);
          e.preventDefault();
          return;
        }
        if (splitMode) {
          setSplitMode(false);
          setSplitSelectedIds(new Set());
          e.preventDefault();
          return;
        }
        if (sidebarOpen) {
          setSidebarOpen(false);
          e.preventDefault();
          return;
        }
        if (focusPersonId) {
          setFocusPersonId(null);
          e.preventDefault();
          return;
        }
        return;
      }

      if (isInput) return;

      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        if (editTreeRef.current?.history.canBack()) {
          editTreeRef.current.history.back();
        }
        return;
      }
      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey) {
        e.preventDefault();
        if (editTreeRef.current?.history.canForward()) {
          editTreeRef.current.history.forward();
        }
        return;
      }
      if (e.key === 'f' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        searchSelectRef.current?.click();
        return;
      }

      if (e.key === '=' || e.key === '+') {
        handleZoom(chart, 1.2);
        return;
      }
      if (e.key === '-') {
        handleZoom(chart, 0.8);
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        chart?.updateTree({ tree_position: 'fit' });
        return;
      }
      if (e.key === '?') {
        setShowShortcutsHelp((p) => !p);
        return;
      }

      const currentId = selectedPersonIdRef.current;
      if (!currentId) return;
      const dataMap = new Map(chartData.map((d) => [d.id, d]));
      const current = dataMap.get(currentId);
      if (!current) return;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        const parentId = current.rels.parents[0];
        if (parentId && dataMap.has(parentId)) openPersonInSidebar(parentId);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const childId = current.rels.children[0];
        if (childId && dataMap.has(childId)) openPersonInSidebar(childId);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const siblings = findSiblings(currentId, chartData);
        if (siblings.length <= 1) return;
        const idx = siblings.indexOf(currentId);
        const next =
          e.key === 'ArrowRight'
            ? siblings[(idx + 1) % siblings.length]
            : siblings[(idx - 1 + siblings.length) % siblings.length];
        if (next) openPersonInSidebar(next);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        openPersonInSidebar(currentId);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    contextMenu,
    splitMode,
    focusPersonId,
    chart,
    chartData,
    openPersonInSidebar,
    sidebarOpen,
  ]);

  // Context menu on chart cards
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function findPersonIdFromTarget(target: EventTarget | null): string | null {
      let node = target as HTMLElement | null;
      while (node && node !== el) {
        if (node.classList?.contains('f3-vn-card')) {
          return node.getAttribute('data-person-id');
        }
        node = node.parentElement;
      }
      return null;
    }

    function handleContextMenu(e: MouseEvent) {
      const pid = findPersonIdFromTarget(e.target);
      if (!pid) return;
      e.preventDefault();
      setContextMenu({ personId: pid, x: e.clientX, y: e.clientY });
    }

    el.addEventListener('contextmenu', handleContextMenu);
    return () => el.removeEventListener('contextmenu', handleContextMenu);
  }, [treeData]);

  const chartRef = useRef(chart);
  chartRef.current = chart;

  // Card action buttons (edit / add / collapse ±)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function handleActionClick(e: MouseEvent) {
      const btn = (e.target as HTMLElement).closest(
        '.f3-vn-action-btn, .f3-vn-collapse-btn',
      ) as HTMLElement | null;
      if (!btn) return;

      e.stopPropagation();
      e.preventDefault();

      const action = btn.getAttribute('data-action');
      const card = btn.closest('.f3-vn-card') as HTMLElement | null;
      const personId = card?.getAttribute('data-person-id');
      if (!personId || !action) return;

      if (action === 'collapse') {
        setCollapsedIds((prev) => {
          const next = new Set(prev);
          if (next.has(personId)) next.delete(personId);
          else next.add(personId);
          return next;
        });
        return;
      }

      const datum = treeData.find((d) => d.id === personId);
      if (!datum) return;

      if (chartRef.current) {
        chartRef.current.updateMainId(personId);
        chartRef.current.updateTree({ tree_position: 'main_to_middle' });
      }

      setSidebarPerson({ id: datum.id, data: datum.data });
      const isNew = action === 'add';
      setSidebarMode(isNew ? 'new' : 'edit');
      setSidebarRelativeType(isNew ? 'son' : undefined);
      setSidebarOpen(true);
    }

    el.addEventListener('click', handleActionClick, true);
    return () => el.removeEventListener('click', handleActionClick, true);
  }, [treeData]);

  const handlePersonDoubleClick = useCallback((personId: number) => {
    const id = String(personId);
    setFocusPersonId((prev) => (prev === id ? null : id));
  }, []);

  // Touch long-press / double-tap support
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let longPressTimer: ReturnType<typeof setTimeout> | null = null;
    let lastTapTime = 0;
    let lastTapId = '';

    function isActionBtn(target: EventTarget | null): boolean {
      return !!(target as HTMLElement)?.closest?.(
        '.f3-vn-action-btn, .f3-vn-collapse-btn',
      );
    }

    function findPersonId(target: EventTarget | null): string | null {
      let node = target as HTMLElement | null;
      while (node && node !== el) {
        if (node.classList?.contains('f3-vn-card')) {
          return node.getAttribute('data-person-id');
        }
        node = node.parentElement;
      }
      return null;
    }

    function handleTouchStart(e: TouchEvent) {
      if (e.touches.length !== 1) return;
      if (isActionBtn(e.target)) return;
      const pid = findPersonId(e.target);
      if (!pid) return;

      longPressTimer = setTimeout(() => {
        longPressTimer = null;
        const datum = treeData.find((d) => d.id === pid);
        if (datum) {
          setSidebarPerson({ id: datum.id, data: datum.data });
          setSidebarMode('edit');
          setSidebarRelativeType(undefined);
          setSidebarOpen(true);
        }
      }, 500);
    }

    function handleTouchEnd(e: TouchEvent) {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
      if (isActionBtn(e.target)) return;

      const pid = findPersonId(e.target);
      if (!pid) return;

      const now = Date.now();
      if (pid === lastTapId && now - lastTapTime < 400) {
        handlePersonDoubleClick(Number(pid));
        lastTapId = '';
        lastTapTime = 0;
      } else {
        lastTapId = pid;
        lastTapTime = now;
      }
    }

    function handleTouchMove() {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    }

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchmove', handleTouchMove);
      if (longPressTimer) clearTimeout(longPressTimer);
    };
  }, [treeData, handlePersonDoubleClick]);

  const handleContextMenuAction = useCallback(
    (personId: string, action: ContextMenuAction) => {
      const datum = treeData.find((d) => d.id === personId);
      if (!datum) return;

      switch (action.type) {
        case 'add-child':
          setSidebarPerson({ id: datum.id, data: datum.data });
          setSidebarMode('new');
          setSidebarRelativeType('son');
          setSidebarOpen(true);
          break;
        case 'add-spouse':
          setSidebarPerson({ id: datum.id, data: datum.data });
          setSidebarMode('new');
          setSidebarRelativeType('spouse');
          setSidebarOpen(true);
          break;
        case 'add-parent': {
          const rootIds = new Set(
            treeData
              .filter((d) => d.rels.parents.length === 0)
              .map((d) => d.id),
          );
          if (rootIds.has(personId)) {
            handleAddAncestor(personId);
          }
          break;
        }
        case 'edit':
          setSidebarPerson({ id: datum.id, data: datum.data });
          setSidebarMode('edit');
          setSidebarRelativeType(undefined);
          setSidebarOpen(true);
          break;
        case 'delete':
          handleDelete(personId);
          break;
        case 'toggle-collapse':
          setCollapsedIds((prev) => {
            const next = new Set(prev);
            if (next.has(personId)) next.delete(personId);
            else next.add(personId);
            return next;
          });
          break;
        case 'focus':
          setFocusPersonId((prev) => (prev === personId ? null : personId));
          break;
        case 'view-kinship':
          openPersonInSidebar(personId);
          break;
        case 'split-from-here': {
          const subtreeIds = getSubtreeIds(personId, treeData);
          setSplitSelectedIds(subtreeIds);
          setSplitSelectionMode('subtree');
          setSplitMode(true);
          break;
        }
      }
    },
    [treeData, handleDelete, handleAddAncestor, openPersonInSidebar],
  );

  const handlePersonClick = useCallback(
    (personId: number) => {
      if (treeData.length === 0) return;
      const datum = treeData.find((d) => d.id === String(personId));
      if (!datum) return;
      selectedPersonIdRef.current = datum.id;
      setSidebarPerson({ id: datum.id, data: datum.data });
      setSidebarMode('edit');
      setSidebarRelativeType(undefined);
      setSidebarOpen(true);
    },
    [treeData],
  );

  const sidebarChildrenInfo = useMemo(() => {
    if (!sidebarPerson || sidebarMode !== 'edit') return [];
    const person = treeData.find((d) => d.id === sidebarPerson.id);
    if (!person || person.rels.children.length < 2) return [];
    return person.rels.children
      .map((cid) => {
        const child = treeData.find((d) => d.id === cid);
        if (!child) return null;
        return {
          id: child.id,
          name: child.data.full_name || '(Không rõ)',
          birthOrder: child.data.birth_order,
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);
  }, [sidebarPerson, sidebarMode, treeData]);

  const founderName = useMemo(() => {
    if (lineage?.founder_name) return lineage.founder_name;
    const root = treeData.find((d) => d.rels.parents.length === 0);
    if (!root) return null;
    return (
      root.data.full_name ||
      [root.data.ho, root.data.ten_dem, root.data.ten].filter(Boolean).join(' ')
    );
  }, [lineage?.founder_name, treeData]);

  if (isLoading) {
    return (
      <div className="-m-4 flex flex-col gap-2 p-4 md:-m-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[calc(100vh-180px)] w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-64 items-center justify-center text-destructive">
        Lỗi tải dữ liệu: {error.message}
      </div>
    );
  }

  if (treeData.length === 0) {
    return <EmptyTreeState onCreateRoot={handleCreateRoot} />;
  }

  const toolbarLeftExtras = (
    <>
      <BranchFilter
        data={treeData}
        value={branchFilter}
        onChange={setBranchFilter}
      />
      <DepthSlider value={depthLimit} max={maxGen} onChange={setDepthLimit} />
      {focusPersonId && (
        <Button
          variant="secondary"
          size="sm"
          className="h-8 gap-1 text-xs"
          onClick={() => setFocusPersonId(null)}
        >
          <Focus className="h-3 w-3" />
          Thoát focus
        </Button>
      )}
      {activeEngine === 'chart' &&
        (splitMode ? (
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="default"
                  size="sm"
                  className="h-8 gap-1 px-2.5 text-xs"
                  disabled={splitSelectedIds.size === 0}
                  onClick={() => setShowSplitPreview(true)}
                >
                  <Scissors className="h-3.5 w-3.5" />
                  <span>{splitSelectedIds.size}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                Xem preview nhánh tách ({splitSelectedIds.size})
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={splitSelectedIds.size === 0}
                  onClick={() => setShowShareBranch(true)}
                  aria-label="Chia sẻ nhánh đã chọn"
                >
                  <Share2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                Chia sẻ nhánh đã chọn
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    setSplitMode(false);
                    setSplitSelectedIds(new Set());
                  }}
                  aria-label="Thoát tách nhánh"
                >
                  <X className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Thoát tách nhánh</TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => {
                  setSplitMode(true);
                  setSplitSelectedIds(new Set());
                  setSplitSelectionMode('subtree');
                }}
                aria-label="Tách nhánh"
              >
                <Scissors className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Tách nhánh</TooltipContent>
          </Tooltip>
        ))}
    </>
  );

  const toolbarRightControls = (
    <>
      <CanvasBackdropPicker
        value={canvasBackdrop}
        onChange={handleBackdropChange}
      />
      <TreeStyleCustomizer
        value={treeStyle}
        backdrop={canvasBackdrop}
        onChange={handleTreeStyleChange}
      />
      <DataHealthDialog
        lineageId={lineageId}
        onFocusPerson={openPersonInSidebar}
      />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setShowExport(true)}
            aria-label="Xuất & In phả đồ"
          >
            <Download className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Xuất &amp; In phả đồ</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            asChild
            variant="outline"
            size="icon-sm"
            aria-label="Sách Gia Phả"
          >
            <Link href={`/book?lineage_id=${lineageId}`}>
              <BookOpen className="h-4 w-4" />
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Sách Gia Phả in A4/A5</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setShowShare(true)}
            aria-label="Chia sẻ gia phả"
          >
            <Share2 className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Chia sẻ gia phả</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            asChild
            variant="outline"
            size="icon-sm"
            aria-label="Cài đặt gia phả"
          >
            <Link href={`/lineage/${lineageId}/settings`}>
              <Settings className="h-4 w-4" />
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Cài đặt dòng họ</TooltipContent>
      </Tooltip>
    </>
  );

  return (
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden md:-m-6">
      <div className="shrink-0 border-b border-border/80 bg-card/70 px-4 backdrop-blur-xs md:px-6">
        <TreeToolbar
          chart={chart}
          data={treeData}
          editTree={editTree}
          leftExtras={toolbarLeftExtras}
          centerContent={
            <TreeDisplayModePicker
              value={displayMode}
              onChange={handleDisplayModeChange}
            />
          }
          rightControls={toolbarRightControls}
          onSelectPerson={openPersonInSidebar}
          searchSelectRef={searchSelectRef}
        />
      </div>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div
          className="gia-pha-canvas-stage relative min-h-0 min-w-0 flex-1 overflow-hidden"
          data-heritage-backdrop={canvasBackdrop}
          data-card-style={resolvedCardStyle}
          data-link-shape={treeStyle.linkShape}
          ref={containerRef}
          style={
            {
              backgroundColor: activeBackdrop.imageUrl
                ? activeBackdrop.isDarkCanvas
                  ? '#360908'
                  : '#e8e0cf'
                : activeBackdrop.paperBg,
              '--tree-card-radius': `${effectiveCardRadius}px`,
              '--tree-link-stroke': effectiveLinkStroke,
              '--tree-link-width': `${treeStyle.linkWidth}px`,
              '--tree-link-dash': getLinkDashArray(treeStyle.linkPattern),
            } as CSSProperties
          }
        >
          {/* Aspect-locked 3:2 traditional Vietnamese Phả Đồ backdrop */}
          {activeBackdrop.imageUrl && activeEngine !== 'list' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 flex select-none items-start justify-center overflow-hidden"
              style={{ containerType: 'size' }}
            >
              <div
                className="relative shadow-[0_14px_40px_-14px_rgba(25,18,10,0.38)] ring-1 ring-black/10"
                style={{
                  width: 'min(100cqw, calc(100cqh * 1.5))',
                  height: 'min(100cqh, calc(100cqw / 1.5))',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeBackdrop.imageUrl}
                  alt=""
                  className="size-full object-contain opacity-95"
                />

                {canvasBackdrop !== 'modern' &&
                  lineage?.name &&
                  (() => {
                    const rawName = lineage.name.trim();
                    const fullTitle = (
                      /^gia\s*phả/i.test(rawName)
                        ? rawName
                        : `Gia Phả ${rawName}`
                    ).toUpperCase();
                    const scrollArc = activeBackdrop.scrollArc;
                    const titleFontSize =
                      fullTitle.length > 26
                        ? 18
                        : fullTitle.length > 20
                          ? 22
                          : 26;

                    if (scrollArc) {
                      return (
                        <>
                          <div
                            className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
                            style={{
                              top: `${scrollArc.topPct * 100}%`,
                              width: `${scrollArc.widthPct * 100}%`,
                            }}
                          >
                            <svg
                              viewBox="0 0 500 96"
                              className="h-auto w-full overflow-visible"
                            >
                              <defs>
                                <path
                                  id={`canvas-scroll-arc-${canvasBackdrop}`}
                                  d={scrollArc.svgPath}
                                />
                              </defs>
                              <text
                                fill={activeBackdrop.titleColor}
                                fontSize={titleFontSize}
                                fontWeight="700"
                                letterSpacing="1.4"
                                style={{ fontFamily: 'Lora, Georgia, serif' }}
                              >
                                <textPath
                                  href={`#canvas-scroll-arc-${canvasBackdrop}`}
                                  startOffset="50%"
                                  textAnchor="middle"
                                >
                                  {fullTitle}
                                </textPath>
                              </text>
                            </svg>
                          </div>
                          {lineage.origin_location && (
                            <p
                              className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 text-center text-[11px] font-medium tracking-wide sm:text-xs"
                              style={{
                                top: `${activeBackdrop.landscapeLayout.subtitleY * 100}%`,
                                color: activeBackdrop.subtitleColor,
                              }}
                            >
                              {lineage.origin_location}
                            </p>
                          )}
                        </>
                      );
                    }

                    return (
                      <div
                        className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 text-center"
                        style={{
                          top: `${activeBackdrop.landscapeLayout.titleY * 100}%`,
                          width: '56%',
                        }}
                      >
                        <p
                          className="truncate font-serif text-sm font-bold tracking-[0.08em] uppercase sm:text-base md:text-lg"
                          style={{ color: activeBackdrop.titleColor }}
                        >
                          {fullTitle}
                        </p>
                        {lineage.origin_location && (
                          <p
                            className="mt-0.5 text-[11px] font-medium sm:text-xs"
                            style={{ color: activeBackdrop.subtitleColor }}
                          >
                            {lineage.origin_location}
                          </p>
                        )}
                      </div>
                    );
                  })()}
              </div>
            </div>
          )}

          {/* Active Tree Display Mode Engine */}
          <div
            className="relative z-10 size-full"
            ref={treeContentRef}
            style={
              activeEngine !== 'list' &&
              effectiveTopPad !== '0px' &&
              effectiveTopPad !== '0%'
                ? { paddingTop: effectiveTopPad }
                : undefined
            }
          >
            {activeEngine === 'list' && (
              <TreeListView
                data={scopedData}
                onPersonClick={handlePersonClick}
                onPersonNameClick={handlePersonClick}
              />
            )}
            {activeEngine === 'mindmap' && (
              <OsMindmapTree
                data={scopedData}
                onPersonClick={handlePersonClick}
                onPersonNameClick={handlePersonClick}
              />
            )}
            {activeEngine === 'bubble' && (
              <OsBubbleMapTree
                data={scopedData}
                onPersonClick={handlePersonClick}
                onPersonNameClick={handlePersonClick}
              />
            )}
            {activeEngine === 'fan' && (
              <FanChartTree
                data={scopedData}
                focusPersonId={fanFocusId}
                onSelectPerson={(pid) => handlePersonClick(Number(pid))}
              />
            )}
            {activeEngine === 'chart' && (
              <FamilyTree
                data={chartData}
                linkMap={linkMap}
                displayMode={displayMode}
                linkShape={treeStyle.linkShape}
                spacingX={treeStyle.spacingX}
                spacingY={treeStyle.spacingY}
                onPersonClick={handlePersonClick}
                onPersonDoubleClick={handlePersonDoubleClick}
                onChartReady={setChart}
                onEditReady={(et) => {
                  setEditTree(et);
                  editTreeRef.current = et;
                }}
              />
            )}
          </div>

          {activeEngine === 'chart' && (
            <>
              <BiographyPopup container={containerRef.current} data={treeData} />
              <RelationshipLegend />
              <TreeControls
                chart={chart}
                onShowShortcuts={() => setShowShortcutsHelp(true)}
                xungHoOpen={xungHoOpen}
                onToggleXungHo={() => setXungHoOpen((p) => !p)}
              />
              <XungHoTooltip
                data={treeData}
                container={containerRef.current}
                isOpen={xungHoOpen}
                onClose={() => setXungHoOpen(false)}
              />
            </>
          )}

          {splitMode && activeEngine === 'chart' && (
            <div className="absolute bottom-4 left-1/2 z-40 -translate-x-1/2">
              <TreeSelectionOverlay
                chartContainer={containerRef.current}
                data={treeData}
                selectedIds={splitSelectedIds}
                onSelectionChange={setSplitSelectedIds}
                mode={splitSelectionMode}
                onModeChange={setSplitSelectionMode}
              />
            </div>
          )}

          {contextMenu &&
            (() => {
              const datum = treeData.find(
                (d) => d.id === contextMenu.personId,
              );
              if (!datum) return null;
              const fullName =
                [datum.data.ho, datum.data.ten_dem, datum.data.ten]
                  .filter(Boolean)
                  .join(' ') || '(Không rõ)';
              const rootIds = new Set(
                treeData
                  .filter((d) => d.rels.parents.length === 0)
                  .map((d) => d.id),
              );
              return (
                <TreeContextMenu
                  personName={fullName}
                  position={{ x: contextMenu.x, y: contextMenu.y }}
                  isCollapsed={collapsedIds.has(contextMenu.personId)}
                  hasChildren={datum.rels.children.length > 0}
                  isRoot={rootIds.has(contextMenu.personId)}
                  onClose={() => setContextMenu(null)}
                  onAction={(action) =>
                    handleContextMenuAction(contextMenu.personId, action)
                  }
                />
              );
            })()}

          <div
            className="sr-only"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {sidebarPerson
              ? `Đã chọn: ${treeData.find((d) => d.id === sidebarPerson.id)?.data.full_name ?? ''}`
              : ''}
          </div>
        </div>

        <EditSidebar
          open={sidebarOpen}
          onOpenChange={setSidebarOpen}
          person={sidebarPerson}
          mode={sidebarMode}
          relativeType={sidebarRelativeType}
          isStarred={
            sidebarPerson ? starredIds.includes(sidebarPerson.id) : false
          }
          onToggleStar={toggleStarred}
          onSave={handleSave}
          onDelete={handleDelete}
          onAddRelative={handleAddRelative}
          onAddRelativeClick={() => {
            setSidebarMode('new');
            setSidebarRelativeType('son');
          }}
          childrenOfPerson={sidebarChildrenInfo}
          onReorderChildren={handleReorderChildren}
          onLinkExistingSpouse={handleLinkExistingSpouse}
          treeData={treeData}
          relationshipMap={relationshipMap}
          onSetParent={handleSetParent}
          onRemoveParent={handleRemoveParent}
        />
      </div>

      <KeyboardShortcutsHelp
        open={showShortcutsHelp}
        onOpenChange={setShowShortcutsHelp}
      />
      <ExportDialog
        open={showExport}
        onOpenChange={setShowExport}
        chart={chart}
        canvasContainer={treeContentRef.current}
        lineageName={lineage?.name}
        originLocation={lineage?.origin_location}
        founderName={founderName}
        initialTemplateId={canvasBackdrop}
      />
      <ShareDialog
        open={showShare}
        onOpenChange={setShowShare}
        lineageId={lineageId}
        accessCodeRequired={lineage?.privacy_level === 2}
      />
      <SplitPreviewPanel
        open={showSplitPreview}
        onOpenChange={setShowSplitPreview}
        selectedIds={splitSelectedIds}
        data={treeData}
        relationshipMap={relationshipMap}
        onConfirm={() => {
          setShowSplitPreview(false);
          setShowSplitNameDialog(true);
        }}
      />
      <SplitNameDialog
        open={showSplitNameDialog}
        onOpenChange={setShowSplitNameDialog}
        sourceLineageName={lineage?.name ?? ''}
        suggestedName={`${lineage?.name ?? 'Gia phả'} - Nhánh tách`}
        isPending={splitMutation.isPending}
        onConfirm={(name, mode, createSnapshot) => {
          splitMutation.mutate({
            newName: name,
            personIds: [...splitSelectedIds].map(Number),
            splitMode: mode,
            createSnapshot,
            sourceLineageName: lineage?.name ?? '',
          });
        }}
      />
      {reparentPending &&
        (() => {
          const source = treeData.find(
            (d) => d.id === reparentPending.sourceId,
          );
          const target = treeData.find(
            (d) => d.id === reparentPending.targetId,
          );
          if (!source || !target) return null;
          return (
            <ReparentConfirmDialog
              open={true}
              onOpenChange={(open) => {
                if (!open) setReparentPending(null);
              }}
              childName={source.data.full_name || '(Không rõ)'}
              newParentName={target.data.full_name || '(Không rõ)'}
              onConfirm={handleReparentConfirm}
            />
          );
        })()}
      <ShareBranchDialog
        open={showShareBranch}
        onOpenChange={setShowShareBranch}
        selectedIds={splitSelectedIds}
        lineageId={lineageId}
        lineageName={lineage?.name ?? 'Gia phả'}
        chart={chart}
        chartContainer={containerRef.current}
      />
    </div>
  );
}
