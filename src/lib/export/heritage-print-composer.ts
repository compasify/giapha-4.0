import { toPng } from 'html-to-image'
import {
  HERITAGE_TEMPLATES,
  PRINT_PAPER_SIZES,
  getPaperDimensionsMm,
  type HeritageTemplate,
  type HeritageTemplateId,
  type Orientation,
  type PaperSize,
  type PrintDpiMode,
} from './heritage-templates'

/** Structural chart handle compatible with `FamilyChartInstance`. */
export interface HeritageChartHandle {
  updateTree?: (opts?: { tree_position?: string; transition_time?: number }) => unknown
}

export interface HeritagePrintOptions {
  templateId: HeritageTemplateId
  paperSize: PaperSize
  orientation: Orientation
  dpiMode?: PrintDpiMode
  title: string
  subtitle?: string
  showCouplets?: boolean
  coupletLeft?: string
  coupletRight?: string
  autoFitTree?: boolean
  filename?: string
  legendItems?: Array<{ name: string; color: string }>
}

const FOREIGN_OBJECT_FILTER = (node: HTMLElement) => node.tagName !== 'foreignObject'
const SVG_STROKE_PROPS = ['stroke', 'stroke-width', 'stroke-dasharray', 'stroke-opacity'] as const

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = (err) => reject(err)
    img.src = src
  })
}

function inlineLinkStyles(container: HTMLElement, overrideStroke?: string): () => void {
  const paths = container.querySelectorAll<SVGPathElement>('path.link')
  const originals: { el: SVGPathElement; prev: Map<string, string> }[] = []

  paths.forEach((path) => {
    const computed = getComputedStyle(path)
    const prev = new Map<string, string>()

    for (const prop of SVG_STROKE_PROPS) {
      prev.set(prop, path.style.getPropertyValue(prop))
      const value =
        prop === 'stroke' && overrideStroke && !path.classList.contains('f3-path-to-main')
          ? overrideStroke
          : computed.getPropertyValue(prop)
      if (value) {
        path.style.setProperty(prop, value)
      }
    }

    originals.push({ el: path, prev })
  })

  return () => {
    for (const { el, prev } of originals) {
      for (const prop of SVG_STROKE_PROPS) {
        const old = prev.get(prop) ?? ''
        if (old) el.style.setProperty(prop, old)
        else el.style.removeProperty(prop)
      }
    }
  }
}

function makeCanvasTransparent(container: HTMLElement): () => void {
  const f3Root = container.classList.contains('f3')
    ? container
    : container.querySelector<HTMLElement>('.f3')
  const targets = [container, ...(f3Root && f3Root !== container ? [f3Root] : [])]
  const prev = targets.map((el) => ({
    el,
    bg: el.style.background,
    bgColor: el.style.backgroundColor,
    bgImage: el.style.backgroundImage,
  }))

  for (const el of targets) {
    el.style.setProperty('background', 'transparent', 'important')
    el.style.setProperty('background-color', 'transparent', 'important')
    el.style.setProperty('background-image', 'none', 'important')
  }

  return () => {
    for (const item of prev) {
      item.el.style.background = item.bg
      item.el.style.backgroundColor = item.bgColor
      item.el.style.backgroundImage = item.bgImage
    }
  }
}

async function captureTransparentTreePng(
  element: HTMLElement,
  opts: {
    chart?: HeritageChartHandle | null
    autoFit?: boolean
    linkStroke?: string
    pixelRatio?: number
  },
): Promise<string> {
  if (opts.autoFit && opts.chart?.updateTree) {
    try {
      opts.chart.updateTree({ tree_position: 'fit', transition_time: 0 })
      await new Promise((r) => setTimeout(r, 120))
    } catch {
      /* continue with current view */
    }
  }

  const restoreLinks = inlineLinkStyles(element, opts.linkStroke)
  const restoreBg = makeCanvasTransparent(element)
  try {
    return await toPng(element, {
      pixelRatio: opts.pixelRatio ?? 2,
      cacheBust: true,
      filter: FOREIGN_OBJECT_FILTER,
    })
  } finally {
    restoreBg()
    restoreLinks()
  }
}

/**
 * Computes crisp print canvas pixel dimensions from physical mm and DPI target,
 * capped safely so desktop & mobile browsers never hit HTMLCanvas memory ceilings.
 */
export function computeCanvasPixels(
  widthMm: number,
  heightMm: number,
  dpiMode: PrintDpiMode,
): { widthPx: number; heightPx: number; effectiveDpi: number } {
  const targetDpi = dpiMode === 'ultra' ? 300 : 150
  const maxLongEdge = dpiMode === 'ultra' ? 4800 : 3200
  const rawW = (widthMm / 25.4) * targetDpi
  const rawH = (heightMm / 25.4) * targetDpi
  const longEdge = Math.max(rawW, rawH)
  const scale = longEdge > maxLongEdge ? maxLongEdge / longEdge : 1
  return {
    widthPx: Math.round(rawW * scale),
    heightPx: Math.round(rawH * scale),
    effectiveDpi: Math.round(targetDpi * scale),
  }
}

function drawVectorHeritageFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  template: HeritageTemplate,
) {
  const m = Math.min(w, h) * 0.036
  const inner = m + Math.min(w, h) * 0.014
  const corner = Math.min(w, h) * 0.042

  ctx.save()
  ctx.strokeStyle = template.borderPrimary
  ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.0045)
  ctx.strokeRect(m, m, w - m * 2, h - m * 2)

  ctx.strokeStyle = template.borderSecondary
  ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.0022)
  ctx.strokeRect(inner, inner, w - inner * 2, h - inner * 2)

  ctx.strokeStyle = template.borderPrimary
  ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.0038)
  const corners = [
    [inner, inner, 1, 1],
    [w - inner, inner, -1, 1],
    [inner, h - inner, 1, -1],
    [w - inner, h - inner, -1, -1],
  ] as const
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath()
    ctx.moveTo(cx + sx * corner, cy)
    ctx.lineTo(cx, cy)
    ctx.lineTo(cx, cy + sy * corner)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(cx + sx * (corner * 0.55), cy + sy * (corner * 0.25))
    ctx.lineTo(cx + sx * (corner * 0.25), cy + sy * (corner * 0.25))
    ctx.lineTo(cx + sx * (corner * 0.25), cy + sy * (corner * 0.55))
    ctx.stroke()
  }

  if (template.id !== 'modern') {
    const plaqueW = w * 0.52
    const plaqueH = h * 0.072
    const px = (w - plaqueW) / 2
    const py = h * 0.062
    const r = plaqueH * 0.24

    ctx.fillStyle = template.id === 'son-son' ? '#f9eed5' : '#fbf4e3'
    ctx.beginPath()
    ctx.roundRect(px, py, plaqueW, plaqueH, r)
    ctx.fill()

    ctx.strokeStyle = template.borderPrimary
    ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.0032)
    ctx.stroke()

    ctx.strokeStyle = template.borderSecondary
    ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.0016)
    ctx.beginPath()
    ctx.roundRect(px + 6, py + 6, plaqueW - 12, plaqueH - 12, Math.max(4, r - 4))
    ctx.stroke()
  }

  ctx.restore()
}

function drawPortraitBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  template: HeritageTemplate,
  bgImg: HTMLImageElement | null,
) {
  ctx.fillStyle = template.paperBg
  ctx.fillRect(0, 0, w, h)

  if (bgImg) {
    const cropX = bgImg.naturalWidth * 0.12
    const cropY = bgImg.naturalHeight * 0.16
    const cropW = bgImg.naturalWidth * 0.76
    const cropH = bgImg.naturalHeight * 0.7
    ctx.save()
    ctx.globalAlpha = 0.85
    const scale = Math.max(w / cropW, h / cropH)
    const dw = cropW * scale
    const dh = cropH * scale
    ctx.drawImage(bgImg, cropX, cropY, cropW, cropH, (w - dw) / 2, (h - dh) / 2, dw, dh)
    ctx.restore()
  }

  const grad = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.25,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.65,
  )
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(1, 'rgba(90, 56, 20, 0.08)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  drawVectorHeritageFrame(ctx, w, h, template)
}

function drawCoupletPanel(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  topY: number,
  bottomY: number,
  stripW: number,
  template: HeritageTemplate,
) {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return

  const panelH = bottomY - topY
  const x = centerX - stripW / 2
  const radius = stripW * 0.18

  ctx.save()
  ctx.fillStyle = template.coupletBg
  ctx.beginPath()
  ctx.roundRect(x, topY, stripW, panelH, radius)
  ctx.fill()

  ctx.strokeStyle = template.coupletBorder
  ctx.lineWidth = Math.max(1.5, stripW * 0.032)
  ctx.stroke()

  ctx.strokeStyle = template.coupletBorder
  ctx.globalAlpha = 0.45
  ctx.lineWidth = Math.max(1, stripW * 0.015)
  ctx.beginPath()
  ctx.roundRect(x + 4, topY + 4, stripW - 8, panelH - 8, Math.max(2, radius - 3))
  ctx.stroke()
  ctx.globalAlpha = 1

  const padY = panelH * 0.07
  const usableH = panelH - padY * 2
  const slotH = usableH / words.length
  const fontSize = Math.min(stripW * 0.42, slotH * 0.56)

  ctx.fillStyle = template.coupletText
  ctx.font = `600 ${Math.round(fontSize)}px "Lora", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  words.forEach((word, i) => {
    const y = topY + padY + slotH * (i + 0.5)
    ctx.fillText(word, centerX, y, stripW * 0.84)
  })
  ctx.restore()
}

function drawFittedTitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  idealSize: number,
  minSize: number,
  color: string,
) {
  ctx.save()
  let size = idealSize
  ctx.font = `700 ${Math.round(size)}px "Lora", Georgia, serif`
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= 2
    ctx.font = `700 ${Math.round(size)}px "Lora", Georgia, serif`
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y, maxWidth)
  ctx.restore()
}

function drawArchedTitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  apexY: number,
  maxWidth: number,
  archDrop: number,
  idealSize: number,
  minSize: number,
  color: string,
) {
  ctx.save()
  let size = idealSize
  ctx.font = `700 ${Math.round(size)}px "Lora", Georgia, serif`
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= 2
    ctx.font = `700 ${Math.round(size)}px "Lora", Georgia, serif`
  }

  const chars = Array.from(text)
  const widths = chars.map((ch) => ctx.measureText(ch).width)
  const totalWidth = widths.reduce((sum, w) => sum + w, 0)
  const halfSpan = Math.max(maxWidth / 2, totalWidth / 2)

  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  let cursor = -totalWidth / 2
  for (let i = 0; i < chars.length; i++) {
    const charCenter = cursor + widths[i] / 2
    cursor += widths[i]

    const t = charCenter / halfSpan
    const y = apexY + archDrop * (t * t)
    const slope = (2 * archDrop * t) / halfSpan
    const angle = Math.atan(slope)

    ctx.save()
    ctx.translate(centerX + charCenter, y)
    ctx.rotate(angle)
    ctx.fillText(chars[i], 0, 0)
    ctx.restore()
  }
  ctx.restore()
}

export interface ComposedPosterResult {
  canvas: HTMLCanvasElement
  widthMm: number
  heightMm: number
  effectiveDpi: number
}

/**
 * Composites a complete, publication-grade Vietnamese family tree print sheet
 * onto an offscreen high-DPI canvas with real Vietnamese typography and authentic artwork.
 */
export async function composeHeritagePoster(
  treeElement: HTMLElement,
  chart: HeritageChartHandle | null,
  options: HeritagePrintOptions,
): Promise<ComposedPosterResult> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready
  }

  const template = HERITAGE_TEMPLATES[options.templateId] ?? HERITAGE_TEMPLATES['giay-do']
  const { widthMm, heightMm } = getPaperDimensionsMm(options.paperSize, options.orientation)
  const dpiMode = options.dpiMode ?? 'standard'
  const { widthPx, heightPx, effectiveDpi } = computeCanvasPixels(widthMm, heightMm, dpiMode)

  const [bgImg, treePngUrl] = await Promise.all([
    template.imageUrl ? loadImage(template.imageUrl).catch(() => null) : Promise.resolve(null),
    captureTransparentTreePng(treeElement, {
      chart,
      autoFit: options.autoFitTree ?? true,
      pixelRatio: dpiMode === 'ultra' ? 3 : 2,
    }),
  ])

  const treeImg = await loadImage(treePngUrl)

  const canvas = document.createElement('canvas')
  canvas.width = widthPx
  canvas.height = heightPx
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Không khởi tạo được canvas in ấn')

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // 1. Background & Heritage Border
  const isLandscape = options.orientation === 'landscape'
  if (isLandscape && bgImg) {
    ctx.drawImage(bgImg, 0, 0, widthPx, heightPx)
  } else if (!isLandscape) {
    drawPortraitBackdrop(ctx, widthPx, heightPx, template, bgImg)
  } else {
    ctx.fillStyle = template.paperBg
    ctx.fillRect(0, 0, widthPx, heightPx)
    drawVectorHeritageFrame(ctx, widthPx, heightPx, template)
  }

  // 2. Title & Subtitle
  const layout = isLandscape
    ? template.landscapeLayout
    : {
        titleY: template.id === 'modern' ? 0.08 : 0.098,
        titleMaxWidth: template.id === 'modern' ? 0.78 : 0.48,
        subtitleY: template.id === 'modern' ? 0.122 : 0.158,
        treeTop: template.id === 'modern' ? 0.155 : 0.19,
        treeBottom: 0.91,
        treeSideMargin: 0.075,
      }

  const displayTitle = (options.title || 'GIA PHẢ DÒNG HỌ').trim().toUpperCase()
  const idealTitlePx = Math.min(widthPx, heightPx) * (isLandscape ? 0.031 : 0.034)
  const minTitlePx = Math.min(widthPx, heightPx) * 0.014

  if (isLandscape && template.scrollArc) {
    drawArchedTitle(
      ctx,
      displayTitle,
      widthPx / 2,
      heightPx * template.scrollArc.printApexY,
      widthPx * layout.titleMaxWidth,
      heightPx * template.scrollArc.printArchDrop,
      idealTitlePx,
      minTitlePx,
      template.titleColor,
    )
  } else {
    drawFittedTitle(
      ctx,
      displayTitle,
      widthPx / 2,
      heightPx * layout.titleY,
      widthPx * layout.titleMaxWidth,
      idealTitlePx,
      minTitlePx,
      template.titleColor,
    )
  }

  if (options.subtitle?.trim()) {
    const subSize = Math.max(14, Math.round(Math.min(widthPx, heightPx) * 0.016))
    ctx.save()
    ctx.font = `500 ${subSize}px "Be Vietnam Pro", system-ui, sans-serif`
    ctx.fillStyle = template.subtitleColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(options.subtitle.trim(), widthPx / 2, heightPx * layout.subtitleY, widthPx * 0.68)
    ctx.restore()
  }

  // 3. Optional Vietnamese Vertical Couplets (Câu đối)
  const showCouplets = Boolean(
    options.showCouplets && (options.coupletLeft?.trim() || options.coupletRight?.trim()),
  )
  let extraSideInset = 0
  if (showCouplets) {
    const stripW = Math.min(widthPx * 0.056, heightPx * 0.072)
    const coupletTop = heightPx * (layout.treeTop + 0.02)
    const coupletBottom = heightPx * (layout.treeBottom - 0.02)
    const leftCenterX = widthPx * layout.treeSideMargin + stripW * 0.55
    const rightCenterX = widthPx * (1 - layout.treeSideMargin) - stripW * 0.55

    if (options.coupletLeft?.trim()) {
      drawCoupletPanel(ctx, options.coupletLeft, leftCenterX, coupletTop, coupletBottom, stripW, template)
    }
    if (options.coupletRight?.trim()) {
      drawCoupletPanel(ctx, options.coupletRight, rightCenterX, coupletTop, coupletBottom, stripW, template)
    }
    extraSideInset = stripW * 1.45
  }

  // 4. Family Tree inside safe print area
  const boxX = widthPx * layout.treeSideMargin + extraSideInset
  const boxY = heightPx * layout.treeTop
  const boxW = widthPx * (1 - layout.treeSideMargin * 2) - extraSideInset * 2
  const boxH = heightPx * (layout.treeBottom - layout.treeTop)

  const treeAspect = treeImg.naturalWidth / Math.max(1, treeImg.naturalHeight)
  const boxAspect = boxW / Math.max(1, boxH)
  let drawW: number
  let drawH: number
  if (treeAspect > boxAspect) {
    drawW = boxW
    drawH = boxW / treeAspect
  } else {
    drawH = boxH
    drawW = boxH * treeAspect
  }
  const drawX = boxX + (boxW - drawW) / 2
  const drawY = boxY + (boxH - drawH) / 2

  ctx.drawImage(treeImg, drawX, drawY, drawW, drawH)

  // 5. Archival footer stamp
  const paperSpec = PRINT_PAPER_SIZES[options.paperSize]
  const footerSize = Math.max(11, Math.round(Math.min(widthPx, heightPx) * 0.011))
  const footerY = heightPx * (isLandscape ? 0.945 : 0.955)
  const dateStr = new Date().toLocaleDateString('vi-VN')
  const orientLabel = isLandscape ? 'Ngang' : 'Dọc'
  const footerText = `Lập ngày ${dateStr} · ${paperSpec.label} ${orientLabel} (${widthMm}×${heightMm}mm) · Gia Phả 365`

  ctx.save()
  ctx.font = `500 ${footerSize}px "Be Vietnam Pro", system-ui, sans-serif`
  ctx.fillStyle = template.subtitleColor
  ctx.globalAlpha = 0.72
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(footerText, widthPx / 2, footerY, widthPx * 0.78)
  ctx.restore()

  return { canvas, widthMm, heightMm, effectiveDpi }
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

export async function exportHeritagePdf(
  treeElement: HTMLElement,
  chart: HeritageChartHandle | null,
  options: HeritagePrintOptions,
): Promise<void> {
  const [{ default: jsPDF }, composed] = await Promise.all([
    import('jspdf'),
    composeHeritagePoster(treeElement, chart, options),
  ])

  const { canvas, widthMm, heightMm } = composed
  const isLandscape = options.orientation === 'landscape'
  const pdf = new jsPDF({
    orientation: isLandscape ? 'l' : 'p',
    unit: 'mm',
    format: [widthMm, heightMm],
    compress: true,
  })

  const imgData = canvas.toDataURL('image/jpeg', 0.95)
  pdf.addImage(imgData, 'JPEG', 0, 0, widthMm, heightMm, undefined, 'FAST')

  const safeName = options.filename || 'gia-pha'
  pdf.save(`${safeName}-${options.paperSize.toLowerCase()}-${options.orientation}.pdf`)
}

export async function exportHeritagePng(
  treeElement: HTMLElement,
  chart: HeritageChartHandle | null,
  options: HeritagePrintOptions,
): Promise<void> {
  const { canvas } = await composeHeritagePoster(treeElement, chart, options)
  const dataUrl = canvas.toDataURL('image/png')
  const safeName = options.filename || 'gia-pha'
  triggerDownload(
    dataUrl,
    `${safeName}-${options.paperSize.toLowerCase()}-${options.orientation}.png`,
  )
}

export async function exportHeritageSvg(
  treeElement: HTMLElement,
  chart: HeritageChartHandle | null,
  options: HeritagePrintOptions,
): Promise<void> {
  const { canvas, widthMm, heightMm } = await composeHeritagePoster(treeElement, chart, options)
  const pngDataUrl = canvas.toDataURL('image/png')
  const svg = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${canvas.width} ${canvas.height}">`,
    `<image width="${canvas.width}" height="${canvas.height}" href="${pngDataUrl}" />`,
    '</svg>',
  ].join('\n')

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const safeName = options.filename || 'gia-pha'
  triggerDownload(
    url,
    `${safeName}-${options.paperSize.toLowerCase()}-${options.orientation}.svg`,
  )
  URL.revokeObjectURL(url)
}

export async function printHeritagePoster(
  treeElement: HTMLElement,
  chart: HeritageChartHandle | null,
  options: HeritagePrintOptions,
): Promise<void> {
  const { canvas, widthMm, heightMm } = await composeHeritagePoster(treeElement, chart, options)
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95)

  const win = window.open('', '_blank', 'width=1100,height=800')
  if (!win) {
    throw new Error('Trình duyệt chặn cửa sổ in. Hãy cho phép pop-up hoặc tải file PDF để in.')
  }

  win.document.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${(options.title || 'Gia phả').replace(/</g, '&lt;')}</title>
  <style>
    @page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; background: #f3efe7; display: flex; align-items: center; justify-content: center; }
    img { width: 100%; height: 100%; object-fit: contain; display: block; }
    @media print {
      html, body { background: #fff; }
      img { width: ${widthMm}mm; height: ${heightMm}mm; object-fit: fill; }
    }
  </style>
</head>
<body>
  <img src="${dataUrl}" alt="Bản in gia phả" />
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => window.print(), 250);
    });
  </script>
</body>
</html>`)
  win.document.close()
}
