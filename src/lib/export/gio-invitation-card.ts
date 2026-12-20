/**
 * Client-side Canvas PNG composer for Thiệp Mời Giỗ / Họp Họ (Zalo-ready)
 * in Hoàng Kim & Sơn Son traditional themes.
 * Ported from `amlich-backend/app/frontend/components/events/gio-invitation-dialog.tsx`.
 */

export type GioInvitationTheme = 'hoang-kim' | 'son-son'

export interface GioInvitationOptions {
  theme?: GioInvitationTheme
  lineageName: string
  title: string
  solarDate?: string
  lunarDate?: string
  timeText?: string
  location?: string
  message?: string
  footerBrand?: string
}

export const GIO_CARD_WIDTH = 900
export const GIO_CARD_HEIGHT = 1160

export const DEFAULT_GIO_MESSAGE =
  'Kính mời toàn thể con cháu, dâu rể nội ngoại sắp xếp thời gian về dâng hương tưởng nhớ công đức Tổ tiên và sum họp gia tộc.'

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = w
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

/**
 * Render a traditional Vietnamese Giỗ invitation card onto the supplied HTMLCanvasElement.
 */
export function renderGioInvitationCanvas(
  canvas: HTMLCanvasElement,
  options: GioInvitationOptions,
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Không khởi tạo được canvas tạo thiệp mời')

  const W = GIO_CARD_WIDTH
  const H = GIO_CARD_HEIGHT
  canvas.width = W
  canvas.height = H

  const theme = options.theme ?? 'hoang-kim'
  const isRed = theme === 'son-son'

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H)
  if (isRed) {
    grad.addColorStop(0, '#6e1111')
    grad.addColorStop(0.5, '#590c0c')
    grad.addColorStop(1, '#3f0707')
  } else {
    grad.addColorStop(0, '#fffaf0')
    grad.addColorStop(1, '#f4e6c8')
  }
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  const borderCol = isRed ? '#e3b859' : '#b7822e'
  const accentCol = isRed ? '#ffe6a3' : '#7b1912'
  const bodyCol = isRed ? '#fbead0' : '#3a2614'
  const subCol = isRed ? '#f0d49c' : '#6e4a22'

  // Double ornamental border
  ctx.strokeStyle = borderCol
  ctx.lineWidth = 4
  ctx.strokeRect(36, 36, W - 72, H - 72)
  ctx.lineWidth = 1.5
  ctx.strokeRect(50, 50, W - 100, H - 100)

  // Corner studs
  const corners = [
    [50, 50],
    [W - 50, 50],
    [50, H - 50],
    [W - 50, H - 50],
  ] as const
  ctx.fillStyle = borderCol
  for (const [cx, cy] of corners) {
    ctx.beginPath()
    ctx.arc(cx, cy, 7, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.textAlign = 'center'

  // Header kicker
  ctx.fillStyle = subCol
  ctx.font = '600 22px "Be Vietnam Pro", sans-serif'
  ctx.fillText('THIỆP MỜI DÒNG HỌ', W / 2, 130)

  ctx.fillStyle = accentCol
  ctx.font = '700 32px "Lora", Georgia, serif'
  ctx.fillText(options.lineageName.toUpperCase(), W / 2, 182)

  // Ornament divider
  ctx.fillStyle = borderCol
  ctx.font = '24px Georgia, serif'
  ctx.fillText('❖   ✦   ❖', W / 2, 232)

  // Main Title
  ctx.fillStyle = accentCol
  ctx.font = '700 44px "Lora", Georgia, serif'
  const titleText = options.title || `Lễ Giỗ & Họp Mặt ${options.lineageName}`
  const titleLines = wrapCanvasText(ctx, titleText, W - 180)
  let y = 305
  for (const ln of titleLines.slice(0, 3)) {
    ctx.fillText(ln, W / 2, y)
    y += 56
  }

  // Details panel
  const boxY = Math.max(y + 18, 430)
  const boxH = 290
  ctx.fillStyle = isRed ? 'rgba(255, 240, 200, 0.08)' : 'rgba(255, 255, 255, 0.72)'
  ctx.fillRect(96, boxY, W - 192, boxH)
  ctx.strokeStyle = borderCol
  ctx.lineWidth = 1.5
  ctx.strokeRect(96, boxY, W - 192, boxH)

  ctx.fillStyle = subCol
  ctx.font = '600 20px "Be Vietnam Pro", sans-serif'
  ctx.fillText('THỜI GIAN & ĐỊA ĐIỂM', W / 2, boxY + 46)

  ctx.fillStyle = accentCol
  ctx.font = '700 28px "Be Vietnam Pro", sans-serif'
  const timeSolar = [options.timeText?.trim(), options.solarDate?.trim()]
    .filter(Boolean)
    .join(' · ')
  ctx.fillText(timeSolar || 'Theo thông báo dòng họ', W / 2, boxY + 104)

  if (options.lunarDate?.trim()) {
    ctx.fillStyle = bodyCol
    ctx.font = '500 22px "Be Vietnam Pro", sans-serif'
    ctx.fillText(`(Nhằm ngày ${options.lunarDate.trim()})`, W / 2, boxY + 148)
  }

  ctx.fillStyle = bodyCol
  ctx.font = '500 22px "Be Vietnam Pro", sans-serif'
  const locationText = options.location?.trim() || `Tại Nhà thờ ${options.lineageName}`
  const locLines = wrapCanvasText(ctx, `Địa điểm: ${locationText}`, W - 250)
  let ly = boxY + 204
  for (const ln of locLines.slice(0, 2)) {
    ctx.fillText(ln, W / 2, ly)
    ly += 34
  }

  // Warm invitation prose
  ctx.fillStyle = bodyCol
  ctx.font = '400 23px "Be Vietnam Pro", sans-serif'
  const msgLines = wrapCanvasText(ctx, options.message?.trim() || DEFAULT_GIO_MESSAGE, W - 190)
  let my = boxY + boxH + 68
  for (const ln of msgLines.slice(0, 5)) {
    ctx.fillText(ln, W / 2, my)
    my += 36
  }

  // Footer
  ctx.fillStyle = subCol
  ctx.font = '600 18px "Be Vietnam Pro", sans-serif'
  ctx.fillText(
    options.footerBrand || 'Trân trọng kính mời! · Gia Phả 365',
    W / 2,
    H - 82,
  )

  return canvas
}

/** Render a Giỗ invitation card onto an offscreen canvas and return a PNG data URL. */
export function exportGioInvitationDataUrl(options: GioInvitationOptions): string {
  const canvas = document.createElement('canvas')
  renderGioInvitationCanvas(canvas, options)
  return canvas.toDataURL('image/png')
}

/** Download a rendered Giỗ invitation PNG file. */
export function downloadGioInvitationPng(
  canvasOrOptions: HTMLCanvasElement | GioInvitationOptions,
  filename?: string,
): void {
  const url =
    canvasOrOptions instanceof HTMLCanvasElement
      ? canvasOrOptions.toDataURL('image/png')
      : exportGioInvitationDataUrl(canvasOrOptions)
  const a = document.createElement('a')
  a.href = url
  a.download = filename || `thiep-moi-gio-${Date.now()}.png`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}
