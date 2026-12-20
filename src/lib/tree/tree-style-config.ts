import type { HeritageTemplateId } from '@/lib/export/heritage-templates'

export type TreeCardStyleId =
  | 'auto'
  | 'modern'
  | 'classic-square'
  | 'imperial-red'
  | 'parchment-gold'
  | 'generation-tier'

export type ResolvedCardStyleId = Exclude<TreeCardStyleId, 'auto'>
export type LinkShapeId = 'orthogonal' | 'curved' | 'straight'
export type LinkPatternId = 'solid' | 'dashed' | 'dotted'

export interface TreeStyleConfig {
  cardStyle: TreeCardStyleId
  /** Explicit border-radius in px, or null to use the card style's default */
  cardRadius: number | null
  linkShape: LinkShapeId
  linkPattern: LinkPatternId
  linkWidth: number
  /** 'auto' uses backdrop's linkStroke, otherwise any CSS hex color */
  linkColor: 'auto' | string
  /** Multiplier for horizontal spacing (0.75 .. 1.45) */
  spacingX: number
  /** Multiplier for vertical spacing (0.75 .. 1.45) */
  spacingY: number
  /** Optional manual top padding % override (0 .. 25), or null for backdrop default */
  topOffsetPct: number | null
}

export const DEFAULT_TREE_STYLE: TreeStyleConfig = {
  cardStyle: 'auto',
  cardRadius: null,
  linkShape: 'orthogonal',
  linkPattern: 'solid',
  linkWidth: 1.75,
  linkColor: 'auto',
  spacingX: 1,
  spacingY: 1,
  topOffsetPct: null,
}

export interface CardStyleMeta {
  id: TreeCardStyleId
  label: string
  shortLabel: string
  description: string
  defaultRadius: number
  previewBg: string
  previewBorder: string
  previewText: string
}

export const CARD_STYLE_LIST: CardStyleMeta[] = [
  {
    id: 'auto',
    label: 'Tự hợp nền',
    shortLabel: 'Tự động',
    description: 'Tự đổi kiểu thẻ theo mẫu nền phả đồ đang chọn',
    defaultRadius: 6,
    previewBg: 'linear-gradient(135deg, #fbf3df 50%, #7b1815 50%)',
    previewBorder: '#c49a52',
    previewText: '#5c2414',
  },
  {
    id: 'parchment-gold',
    label: 'Giấy cổ · Viền đồng',
    shortLabel: 'Giấy cổ',
    description: 'Khung phả đồ giấy cổ viền kép vàng đồng, chữ serif',
    defaultRadius: 4,
    previewBg: '#fbf3df',
    previewBorder: '#b0833e',
    previewText: '#3b2110',
  },
  {
    id: 'imperial-red',
    label: 'Sơn son · Thếp vàng',
    shortLabel: 'Sơn son',
    description: 'Thẻ đỏ son viền vàng kim chữ ngà — chuẩn nhà thờ họ',
    defaultRadius: 3,
    previewBg: '#7a1714',
    previewBorder: '#e2b75b',
    previewText: '#fff5d6',
  },
  {
    id: 'generation-tier',
    label: 'Phân màu theo Đời',
    shortLabel: 'Theo Đời',
    description: 'Mỗi thế hệ một màu truyền thống — dễ đọc khi nhiều đời',
    defaultRadius: 4,
    previewBg: 'linear-gradient(90deg, #b83227 0 33%, #d99126 33% 66%, #1f7a63 66% 100%)',
    previewBorder: '#8c6230',
    previewText: '#ffffff',
  },
  {
    id: 'classic-square',
    label: 'Vuông cổ điển',
    shortLabel: 'Vuông cổ',
    description: 'Khung chữ nhật nét mảnh, trang nghiêm gọn gàng',
    defaultRadius: 2,
    previewBg: '#ffffff',
    previewBorder: '#8a7a62',
    previewText: '#1f2926',
  },
  {
    id: 'modern',
    label: 'Bo tròn hiện đại',
    shortLabel: 'Hiện đại',
    description: 'Thẻ bo mềm thanh lịch, viền trái theo giới tính',
    defaultRadius: 12,
    previewBg: '#ffffff',
    previewBorder: '#1f5e6b',
    previewText: '#192320',
  },
]

export const LINK_COLOR_SWATCHES: { id: string; label: string; color: string }[] = [
  { id: 'auto', label: 'Tự hợp nền', color: 'auto' },
  { id: 'gold', label: 'Vàng kim', color: '#e5bc63' },
  { id: 'bronze', label: 'Nâu đồng', color: '#9c7236' },
  { id: 'crimson', label: 'Đỏ son', color: '#9e2a24' },
  { id: 'jade', label: 'Ngọc bích', color: '#008060' },
  { id: 'slate', label: 'Xám đá', color: '#64748b' },
]

export interface TreeStylePreset {
  id: string
  label: string
  config: Partial<TreeStyleConfig>
}

export const TREE_STYLE_PRESETS: TreeStylePreset[] = [
  {
    id: 'auto-traditional',
    label: 'Tự hợp nền (90°)',
    config: {
      cardStyle: 'auto',
      cardRadius: null,
      linkShape: 'orthogonal',
      linkPattern: 'solid',
      linkWidth: 1.75,
      linkColor: 'auto',
    },
  },
  {
    id: 'son-son-hall',
    label: 'Nhà thờ họ',
    config: {
      cardStyle: 'imperial-red',
      cardRadius: 3,
      linkShape: 'orthogonal',
      linkPattern: 'solid',
      linkWidth: 2,
      linkColor: '#e5bc63',
    },
  },
  {
    id: 'multi-gen',
    label: 'Phân màu Đời',
    config: {
      cardStyle: 'generation-tier',
      cardRadius: 4,
      linkShape: 'orthogonal',
      linkPattern: 'solid',
      linkWidth: 1.5,
      linkColor: '#9c7236',
    },
  },
  {
    id: 'modern-soft',
    label: 'Hiện đại cong',
    config: {
      cardStyle: 'modern',
      cardRadius: 12,
      linkShape: 'curved',
      linkPattern: 'solid',
      linkWidth: 1.5,
      linkColor: 'auto',
    },
  },
]

/** Resolves `'auto'` cardStyle to a concrete visual style matching the active backdrop. */
export function resolveCardStyle(
  cardStyle: TreeCardStyleId,
  backdrop: HeritageTemplateId,
): ResolvedCardStyleId {
  if (cardStyle !== 'auto') return cardStyle
  switch (backdrop) {
    case 'son-son':
      return 'imperial-red'
    case 'hoang-kim':
    case 'giay-do':
      return 'parchment-gold'
    case 'bach-ngoc':
      return 'classic-square'
    case 'ngoc-bich':
    case 'modern':
    default:
      return 'modern'
  }
}

export function getEffectiveCardRadius(
  config: TreeStyleConfig,
  resolvedStyle: ResolvedCardStyleId,
): number {
  if (config.cardRadius != null) return config.cardRadius
  const meta = CARD_STYLE_LIST.find((m) => m.id === resolvedStyle)
  return meta?.defaultRadius ?? 8
}

export function getLinkDashArray(pattern: LinkPatternId): string {
  switch (pattern) {
    case 'dashed':
      return '7 5'
    case 'dotted':
      return '2 4'
    case 'solid':
    default:
      return 'none'
  }
}

const TREE_STYLE_STORAGE_KEY = 'gia-pha-tree-style-v1'

export function loadTreeStyleConfig(): TreeStyleConfig {
  if (typeof window === 'undefined') return DEFAULT_TREE_STYLE
  try {
    const raw = localStorage.getItem(TREE_STYLE_STORAGE_KEY)
    if (!raw) return DEFAULT_TREE_STYLE
    const parsed = JSON.parse(raw) as Partial<TreeStyleConfig>
    return {
      ...DEFAULT_TREE_STYLE,
      ...parsed,
    }
  } catch {
    return DEFAULT_TREE_STYLE
  }
}

export function saveTreeStyleConfig(config: TreeStyleConfig): void {
  try {
    localStorage.setItem(TREE_STYLE_STORAGE_KEY, JSON.stringify(config))
  } catch {
    /* ignore */
  }
}
