/**
 * 8 Tree display modes:
 * - chart: family-chart HTML cards (`standard`, `compact`, `couple`, `heritage`)
 * - extra engines: `list`, `mindmap`, `bubble`, `fan` (5-generation concentric fan chart)
 */

export type TreeDisplayModeId =
  | 'list'
  | 'standard'
  | 'compact'
  | 'couple'
  | 'heritage'
  | 'mindmap'
  | 'bubble'
  | 'fan'

export type TreeDisplayEngine = 'chart' | 'list' | 'mindmap' | 'bubble' | 'fan'

export interface TreeDisplayMode {
  id: TreeDisplayModeId
  label: string
  shortLabel: string
  description: string
  engine: TreeDisplayEngine
  /** family-chart only */
  cardXSpacing: number
  cardYSpacing: number
  cardDim: { w: number; h: number; height_auto?: boolean }
}

export const TREE_DISPLAY_MODES: Record<TreeDisplayModeId, TreeDisplayMode> = {
  list: {
    id: 'list',
    label: 'Danh sách',
    shortLabel: 'DS',
    description: 'Danh sách phân hệ theo đời, nhóm gia đình',
    engine: 'list',
    cardXSpacing: 0,
    cardYSpacing: 0,
    cardDim: { w: 0, h: 0 },
  },
  standard: {
    id: 'standard',
    label: 'Chuẩn',
    shortLabel: 'Chuẩn',
    description: 'Thẻ ngang: avatar, họ tên, năm sinh–mất',
    engine: 'chart',
    cardXSpacing: 210,
    cardYSpacing: 130,
    cardDim: { w: 168, h: 52 },
  },
  compact: {
    id: 'compact',
    label: 'Gọn dọc',
    shortLabel: 'Gọn',
    description: 'Tên dọc, card hẹp — nhìn được nhiều người cùng lúc',
    engine: 'chart',
    cardXSpacing: 52,
    cardYSpacing: 150,
    cardDim: { w: 36, h: 108 },
  },
  couple: {
    id: 'couple',
    label: 'Ghép đôi',
    shortLabel: 'Đôi',
    description: 'Vợ chồng gộp 1 card, nhẫn giữa; đa thê xếp + trong unit',
    engine: 'chart',
    cardXSpacing: 260,
    cardYSpacing: 140,
    cardDim: { w: 132, h: 96, height_auto: true },
  },
  heritage: {
    id: 'heritage',
    label: 'Di sản',
    shortLabel: 'Đẹp',
    description: 'Phong cách phả đồ cổ: nền giấy, chữ serif, ấn đời',
    engine: 'chart',
    cardXSpacing: 200,
    cardYSpacing: 150,
    cardDim: { w: 156, h: 92 },
  },
  mindmap: {
    id: 'mindmap',
    label: 'Mindmap',
    shortLabel: 'Map',
    description: 'Sơ đồ tư duy — thu/mở nhánh theo đời',
    engine: 'mindmap',
    cardXSpacing: 0,
    cardYSpacing: 0,
    cardDim: { w: 0, h: 0 },
  },
  bubble: {
    id: 'bubble',
    label: 'Bong bóng',
    shortLabel: 'Bóng',
    description: 'Force graph D3 — unit vợ chồng dạng bong bóng',
    engine: 'bubble',
    cardXSpacing: 110,
    cardYSpacing: 120,
    cardDim: { w: 92, h: 100 },
  },
  fan: {
    id: 'fan',
    label: 'Biểu đồ Quạt',
    shortLabel: 'Quạt',
    description: 'Biểu đồ hình quạt đồng tâm 5 đời (Tổ tiên / Hậu duệ)',
    engine: 'fan',
    cardXSpacing: 0,
    cardYSpacing: 0,
    cardDim: { w: 0, h: 0 },
  },
}

/** Picker order — list first, then chart styles, then extra views */
export const TREE_DISPLAY_MODE_ORDER: TreeDisplayModeId[] = [
  'list',
  'standard',
  'compact',
  'couple',
  'heritage',
  'mindmap',
  'bubble',
  'fan',
]

export const TREE_DISPLAY_MODE_LIST: TreeDisplayMode[] = TREE_DISPLAY_MODE_ORDER.map(
  (id) => TREE_DISPLAY_MODES[id],
)

export const TREE_DISPLAY_MODE_STORAGE_KEY = 'gia-pha-tree-display-mode'
export const TREE_CANVAS_TOP_PAD = 'pt-4 sm:pt-5'

export function isTreeDisplayModeId(v: string): v is TreeDisplayModeId {
  return v in TREE_DISPLAY_MODES
}

export function loadTreeDisplayMode(): TreeDisplayModeId {
  if (typeof window === 'undefined') return 'standard'
  try {
    const raw = localStorage.getItem(TREE_DISPLAY_MODE_STORAGE_KEY)
    if (raw && isTreeDisplayModeId(raw)) return raw
    if (raw === 'tree' || raw === 'portrait') return 'standard'
  } catch {
    /* ignore */
  }
  return 'standard'
}

export function saveTreeDisplayMode(mode: TreeDisplayModeId): void {
  try {
    localStorage.setItem(TREE_DISPLAY_MODE_STORAGE_KEY, mode)
  } catch {
    /* ignore */
  }
}

export function isChartDisplayMode(mode: TreeDisplayModeId): boolean {
  return TREE_DISPLAY_MODES[mode].engine === 'chart'
}
