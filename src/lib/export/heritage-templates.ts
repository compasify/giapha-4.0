/**
 * Authentic Vietnamese traditional family tree (Tranh Phả Đồ) templates
 * modeled after real Vietnamese large-format printed genealogy charts
 * and standard print paper sizes (A4, A3, A2, A1, A0, 60x90cm).
 */

export type HeritageTemplateId =
  | 'hoang-kim'
  | 'son-son'
  | 'bach-ngoc'
  | 'giay-do'
  | 'ngoc-bich'
  | 'modern'

export type PaperSize = 'A4' | 'A3' | 'A2' | 'A1' | 'A0' | 'POSTER_60x90'
export type Orientation = 'portrait' | 'landscape'
export type PrintDpiMode = 'standard' | 'ultra'

export interface PaperSizeSpec {
  id: PaperSize
  label: string
  /** [shortEdgeMm, longEdgeMm] */
  mm: readonly [number, number]
  cmLabel: string
  recommendedFor: string
  badge?: string
}

export const PRINT_PAPER_SIZES: Record<PaperSize, PaperSizeSpec> = {
  A4: {
    id: 'A4',
    label: 'Khổ A4',
    mm: [210, 297],
    cmLabel: '21 × 29.7 cm',
    recommendedFor: 'Lưu hồ sơ, đóng tập nhỏ (2–3 đời)',
  },
  A3: {
    id: 'A3',
    label: 'Khổ A3',
    mm: [297, 420],
    cmLabel: '29.7 × 42 cm',
    recommendedFor: 'Treo khung gọn, gia đình 3–4 đời',
  },
  A2: {
    id: 'A2',
    label: 'Khổ A2',
    mm: [420, 594],
    cmLabel: '42 × 59.4 cm',
    recommendedFor: 'Treo phòng khách, dòng họ 4–6 đời',
    badge: 'Khuyên dùng',
  },
  A1: {
    id: 'A1',
    label: 'Khổ A1',
    mm: [594, 841],
    cmLabel: '59.4 × 84.1 cm',
    recommendedFor: 'Nhà thờ họ, chi nhánh 6–8 đời',
  },
  A0: {
    id: 'A0',
    label: 'Khổ A0',
    mm: [841, 1189],
    cmLabel: '84.1 × 118.9 cm',
    recommendedFor: 'Đại gia tộc nhiều đời, in bạt / canvas lớn',
  },
  POSTER_60x90: {
    id: 'POSTER_60x90',
    label: 'Tranh 60×90 cm',
    mm: [600, 900],
    cmLabel: '60 × 90 cm',
    recommendedFor: 'Khung tranh chuẩn tiệm in Việt Nam',
  },
}

export const PAPER_SIZE_ORDER: PaperSize[] = [
  'A4',
  'A3',
  'A2',
  'A1',
  'A0',
  'POSTER_60x90',
]

export interface ScrollArcSpec {
  /** Vertical center of the SVG arc box on landscape artwork (0..1) */
  topPct: number
  /** Width of the SVG arc box on landscape artwork (0..1) */
  widthPct: number
  /** SVG quadratic path in viewBox 0 0 500 96 */
  svgPath: string
  /** Apex Y coordinate on print canvas (0..1) */
  printApexY: number
  /** Arch vertical drop at edges on print canvas (0..1) */
  printArchDrop: number
}

export interface HeritageTemplate {
  id: HeritageTemplateId
  name: string
  shortName: string
  subtitle: string
  /** High-resolution 3:2 landscape backdrop artwork in public/templates/gia-pha/ */
  imageUrl: string | null
  isDarkCanvas?: boolean
  paperBg: string
  borderPrimary: string
  borderSecondary: string
  titleColor: string
  subtitleColor: string
  coupletBg: string
  coupletBorder: string
  coupletText: string
  linkStroke: string
  /** Live canvas top padding so root ancestor clears the scroll/crown */
  canvasTopPad: string
  /** Optional arched scroll geometry for cuốn thư templates */
  scrollArc?: ScrollArcSpec
  /** Layout proportions on landscape artwork (0..1) */
  landscapeLayout: {
    titleY: number
    titleMaxWidth: number
    subtitleY: number
    treeTop: number
    treeBottom: number
    treeSideMargin: number
  }
}

export const HERITAGE_TEMPLATES: Record<HeritageTemplateId, HeritageTemplate> = {
  'hoang-kim': {
    id: 'hoang-kim',
    name: 'Hoàng Kim · Lưỡng Long',
    shortName: 'Hoàng Kim',
    subtitle: 'Nền vàng hoàng kim, rồng chầu cuốn thư, viền hồi văn mảnh',
    imageUrl: '/templates/gia-pha/hoang-kim-luong-long.jpg',
    paperBg: '#fbf0be',
    borderPrimary: '#8c5319',
    borderSecondary: '#d4a348',
    titleColor: '#7a1912',
    subtitleColor: '#6d4515',
    coupletBg: 'rgba(253, 244, 206, 0.88)',
    coupletBorder: '#c28c36',
    coupletText: '#6b2810',
    linkStroke: '#9c6e2c',
    canvasTopPad: '9%',
    scrollArc: {
      topPct: 0.122,
      widthPct: 0.23,
      svgPath: 'M 24 62 Q 250 30 476 62',
      printApexY: 0.108,
      printArchDrop: 0.015,
    },
    landscapeLayout: {
      titleY: 0.122,
      titleMaxWidth: 0.22,
      subtitleY: 0.194,
      treeTop: 0.22,
      treeBottom: 0.92,
      treeSideMargin: 0.055,
    },
  },
  'son-son': {
    id: 'son-son',
    name: 'Sơn Son · Lưỡng Long',
    shortName: 'Sơn Son',
    subtitle: 'Nền đỏ son nhà thờ họ, lưỡng long thếp vàng, viền chữ Công',
    imageUrl: '/templates/gia-pha/son-son-luong-long.jpg',
    isDarkCanvas: true,
    paperBg: '#7a1614',
    borderPrimary: '#d8ad54',
    borderSecondary: '#a87d2e',
    titleColor: '#6e100e',
    subtitleColor: '#f5d88e',
    coupletBg: 'rgba(94, 15, 13, 0.88)',
    coupletBorder: '#dfb45d',
    coupletText: '#fce7b2',
    linkStroke: '#e5bc63',
    canvasTopPad: '18%',
    scrollArc: {
      topPct: 0.176,
      widthPct: 0.24,
      svgPath: 'M 24 64 Q 250 28 476 64',
      printApexY: 0.162,
      printArchDrop: 0.018,
    },
    landscapeLayout: {
      titleY: 0.168,
      titleMaxWidth: 0.23,
      subtitleY: 0.268,
      treeTop: 0.29,
      treeBottom: 0.91,
      treeSideMargin: 0.06,
    },
  },
  'bach-ngoc': {
    id: 'bach-ngoc',
    name: 'Bạch Ngọc · Trống Đồng',
    shortName: 'Bạch Ngọc',
    subtitle: 'Nền trắng ngà thoáng rộng, trống đồng chìm — lý tưởng nhiều đời',
    imageUrl: '/templates/gia-pha/bach-ngoc-trong-dong.jpg',
    paperBg: '#faf8f2',
    borderPrimary: '#946d34',
    borderSecondary: '#cbb07c',
    titleColor: '#731b16',
    subtitleColor: '#665038',
    coupletBg: 'rgba(250, 248, 242, 0.9)',
    coupletBorder: '#bfa065',
    coupletText: '#5e2c14',
    linkStroke: '#9c8055',
    canvasTopPad: '11.5%',
    scrollArc: {
      topPct: 0.126,
      widthPct: 0.285,
      svgPath: 'M 24 66 Q 250 26 476 66',
      printApexY: 0.112,
      printArchDrop: 0.019,
    },
    landscapeLayout: {
      titleY: 0.116,
      titleMaxWidth: 0.27,
      subtitleY: 0.194,
      treeTop: 0.215,
      treeBottom: 0.925,
      treeSideMargin: 0.05,
    },
  },
  'giay-do': {
    id: 'giay-do',
    name: 'Giấy Dó · Cổ Điển',
    shortName: 'Giấy Dó',
    subtitle: 'Giấy dó cổ, trống đồng Đông Sơn, hoa sen chân tranh',
    imageUrl: '/templates/gia-pha/giay-do-trong-dong.jpg',
    paperBg: '#f6ebd4',
    borderPrimary: '#8c6230',
    borderSecondary: '#c79f59',
    titleColor: '#5c2414',
    subtitleColor: '#6d4b24',
    coupletBg: 'rgba(249, 239, 217, 0.88)',
    coupletBorder: '#b88b4a',
    coupletText: '#5e2c14',
    linkStroke: '#9c7848',
    canvasTopPad: '7%',
    scrollArc: {
      topPct: 0.082,
      widthPct: 0.25,
      svgPath: 'M 28 64 Q 250 28 472 64',
      printApexY: 0.068,
      printArchDrop: 0.016,
    },
    landscapeLayout: {
      titleY: 0.082,
      titleMaxWidth: 0.23,
      subtitleY: 0.148,
      treeTop: 0.18,
      treeBottom: 0.87,
      treeSideMargin: 0.085,
    },
  },
  'ngoc-bich': {
    id: 'ngoc-bich',
    name: 'Ngọc Bích · Liên Hoa',
    shortName: 'Ngọc Bích',
    subtitle: 'Giấy lụa ngà, viền ngọc bích – vàng cổ, sen trúc thủy mặc',
    imageUrl: '/templates/gia-pha/ngoc-bich-lien-hoa.jpg',
    paperBg: '#faf7f0',
    borderPrimary: '#0b5d47',
    borderSecondary: '#c49a52',
    titleColor: '#0a4d3c',
    subtitleColor: '#5c584f',
    coupletBg: 'rgba(245, 250, 247, 0.88)',
    coupletBorder: '#0f6b53',
    coupletText: '#0a4d3c',
    linkStroke: '#5b8a7b',
    canvasTopPad: '7%',
    landscapeLayout: {
      titleY: 0.128,
      titleMaxWidth: 0.56,
      subtitleY: 0.175,
      treeTop: 0.21,
      treeBottom: 0.87,
      treeSideMargin: 0.08,
    },
  },
  modern: {
    id: 'modern',
    name: 'Giấy Sáng Tối Giản',
    shortName: 'Tối giản',
    subtitle: 'Nền giấy sáng sạch, viền mảnh hiện đại, tiết kiệm mực in',
    imageUrl: null,
    paperBg: '#faf8f4',
    borderPrimary: '#008060',
    borderSecondary: '#cfc6b6',
    titleColor: '#192320',
    subtitleColor: '#5c584f',
    coupletBg: 'rgba(255, 255, 255, 0.92)',
    coupletBorder: '#d7d0c3',
    coupletText: '#2c3d37',
    linkStroke: '#a69e90',
    canvasTopPad: '0px',
    landscapeLayout: {
      titleY: 0.095,
      titleMaxWidth: 0.68,
      subtitleY: 0.148,
      treeTop: 0.18,
      treeBottom: 0.9,
      treeSideMargin: 0.06,
    },
  },
}

export const HERITAGE_TEMPLATE_ORDER: HeritageTemplateId[] = [
  'hoang-kim',
  'son-son',
  'bach-ngoc',
  'giay-do',
  'ngoc-bich',
  'modern',
]

export interface CoupletPreset {
  id: string
  label: string
  left: string
  right: string
}

export const COUPLET_PRESETS: CoupletPreset[] = [
  {
    id: 'to-tong',
    label: 'Tổ tông công đức',
    left: 'Tổ tông công đức thiên niên thịnh',
    right: 'Tử hiếu tôn hiền vạn đại vinh',
  },
  {
    id: 'phuc-duc',
    label: 'Phúc đức tổ tiên',
    left: 'Phúc đức tổ tiên gieo trồng từ kiếp trước',
    right: 'Nhân tâm con cháu bồi đắp nối về sau',
  },
  {
    id: 'cay-coi',
    label: 'Cây có cội',
    left: 'Cây có cội mới nở cành xanh lá',
    right: 'Nước có nguồn mới tỏa khắp rạch sông',
  },
]

const CANVAS_BACKDROP_STORAGE_KEY = 'gia-pha-canvas-backdrop'

export function isHeritageTemplateId(v: string): v is HeritageTemplateId {
  return v in HERITAGE_TEMPLATES
}

export function loadCanvasBackdrop(): HeritageTemplateId {
  if (typeof window === 'undefined') return 'hoang-kim'
  try {
    const raw = localStorage.getItem(CANVAS_BACKDROP_STORAGE_KEY)
    if (raw && isHeritageTemplateId(raw)) return raw
  } catch {
    /* ignore */
  }
  return 'hoang-kim'
}

export function saveCanvasBackdrop(id: HeritageTemplateId): void {
  try {
    localStorage.setItem(CANVAS_BACKDROP_STORAGE_KEY, id)
  } catch {
    /* ignore */
  }
}

export function getPaperDimensionsMm(
  paperSize: PaperSize,
  orientation: Orientation,
): { widthMm: number; heightMm: number } {
  const [shortMm, longMm] = PRINT_PAPER_SIZES[paperSize].mm
  return orientation === 'landscape'
    ? { widthMm: longMm, heightMm: shortMm }
    : { widthMm: shortMm, heightMm: longMm }
}
