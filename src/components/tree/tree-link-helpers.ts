import type { LinkCategory } from '@/lib/transforms/family-chart-transform';
import type { LinkShapeId } from '@/lib/tree/tree-style-config';

const LINK_CLASSES = [
  'link-biological',
  'link-adoptive',
  'link-step',
  'link-sworn',
  'link-spouse',
  'link-other',
] as const;

function linkKey(a: string, b: string): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

interface D3Node {
  data?: { id?: string; data?: { id?: string } };
  id?: string;
}

interface D3LinkDatum {
  source?: D3Node;
  target?: D3Node;
}

function getNodeId(node: D3Node | undefined): string | null {
  if (!node) return null;
  if (node.data?.id) return String(node.data.id);
  if (node.data?.data?.id) return String(node.data.data.id);
  if (node.id) return String(node.id);
  return null;
}

function extractPathEndpoints(
  d: string,
): [number, number, number, number] | null {
  const nums = d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi);
  if (!nums || nums.length < 4) return null;
  const x1 = parseFloat(nums[0]);
  const y1 = parseFloat(nums[1]);
  const x2 = parseFloat(nums[nums.length - 2]);
  const y2 = parseFloat(nums[nums.length - 1]);
  if ([x1, y1, x2, y2].some((n) => Number.isNaN(n))) return null;
  return [x1, y1, x2, y2];
}

function applyLinkGeometry(path: SVGPathElement, shape: LinkShapeId): void {
  const currentD = path.getAttribute('d');
  if (!currentD) return;

  let origD = path.dataset.origD;
  const lastApplied = path.dataset.appliedD;
  if (!origD || (lastApplied && currentD !== lastApplied)) {
    origD = currentD;
    path.dataset.origD = origD;
  }

  const pts = extractPathEndpoints(origD);
  if (!pts) return;
  const [x1, y1, x2, y2] = pts;
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);

  let nextD: string;
  if (shape === 'straight' || dy < 2 || dx < 2) {
    nextD = `M ${x1} ${y1} L ${x2} ${y2}`;
  } else if (shape === 'orthogonal') {
    if (dy >= dx * 0.18) {
      const midY = Math.round(((y1 + y2) / 2) * 10) / 10;
      nextD = `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
    } else {
      const midX = Math.round(((x1 + x2) / 2) * 10) / 10;
      nextD = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    }
  } else {
    if (/[CcQqSs]/.test(origD)) {
      nextD = origD;
    } else if (dy >= dx * 0.18) {
      const midY = (y1 + y2) / 2;
      nextD = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
    } else {
      const midX = (x1 + x2) / 2;
      nextD = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
    }
  }

  if (currentD !== nextD) {
    path.dataset.appliedD = nextD;
    path.setAttribute('d', nextD);
  } else {
    path.dataset.appliedD = nextD;
  }
}

export function applyLinkStylesWithShape(
  svgEl: SVGElement | null | undefined,
  linkMap: Map<string, LinkCategory>,
  linkShape: LinkShapeId = 'orthogonal',
): void {
  if (!svgEl) return;

  const paths = svgEl.querySelectorAll<SVGPathElement>('path.link');
  paths.forEach((path) => {
    applyLinkGeometry(path, linkShape);

    if (linkMap.size === 0) return;

    for (const cls of LINK_CLASSES) {
      path.classList.remove(cls);
    }

    const d3data = (path as unknown as { __data__?: D3LinkDatum }).__data__;
    if (!d3data) return;

    const sourceId = getNodeId(d3data.source);
    const targetId = getNodeId(d3data.target);
    if (!sourceId || !targetId) return;

    const key = linkKey(sourceId, targetId);
    const category = linkMap.get(key);
    if (category) {
      path.classList.add(`link-${category}`);
    }
  });
}

export function observeLinkStylesWithShape(
  svgEl: SVGElement | null | undefined,
  linkMap: Map<string, LinkCategory>,
  linkShape: LinkShapeId = 'orthogonal',
): (() => void) | null {
  if (!svgEl) return null;

  let processing = false;

  function process() {
    if (processing) return;
    processing = true;
    applyLinkStylesWithShape(svgEl, linkMap, linkShape);
    processing = false;
  }

  process();

  const observer = new MutationObserver((mutations) => {
    const hasRelevantChange = mutations.some(
      (m) =>
        m.type === 'childList' ||
        (m.type === 'attributes' && m.attributeName === 'd'),
    );
    if (hasRelevantChange) process();
  });

  observer.observe(svgEl, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['d'],
  });

  return () => observer.disconnect();
}
