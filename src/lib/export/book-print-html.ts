/**
 * A4/A5 HTML print book composer for Sách Gia Phả with 3 cover themes
 * (Hoàng Kim / Sơn Son / Giấy Dó), Table of Contents, archival monogram avatars,
 * and Giỗ anniversary appendix.
 */

import type { BookAnniversaryEntry, BookChapter } from '@/lib/genealogy/book-generator'

export type BookPaperSize = 'A4' | 'A5'
export type BookCoverTheme = 'hoang-kim' | 'son-son' | 'giay-do'

export interface BookPrintOptions {
  lineageName: string
  originLocation?: string | null
  originStory?: string | null
  description?: string | null
  totalPersons: number
  chapters: BookChapter[]
  anniversaries: BookAnniversaryEntry[]
  paperSize: BookPaperSize
  coverTheme: BookCoverTheme
  includeAvatars: boolean
  includeToc: boolean
  includeGioAppendix: boolean
}

function esc(str: string | null | undefined): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Deterministic archival SVG monogram avatar data URI (zero external dependencies). */
export function buildMonogramAvatarDataUri(opts: {
  name?: string | null
  gender?: string | null
  isDeceased?: boolean
}): string {
  const cleaned = (opts.name ?? '').trim().replace(/\s+/g, ' ')
  let initials = '?'
  if (cleaned) {
    const words = cleaned.split(' ').filter(Boolean)
    if (words.length >= 3) {
      initials = (words[words.length - 2].charAt(0) + words[words.length - 1].charAt(0)).toLocaleUpperCase('vi-VN')
    } else if (words.length === 2) {
      initials = (words[0].charAt(0) + words[1].charAt(0)).toLocaleUpperCase('vi-VN')
    } else {
      initials = words[0].slice(0, 2).toLocaleUpperCase('vi-VN')
    }
  }

  const palette = opts.isDeceased
    ? { bgFrom: '#F7F3EA', bgTo: '#EAE1D2', text: '#584735', border: '#C4B399' }
    : opts.gender === 'male' || opts.gender === 'M'
      ? { bgFrom: '#EDF6F6', bgTo: '#D9ECEE', text: '#164A57', border: '#7BAEB8' }
      : opts.gender === 'female' || opts.gender === 'F'
        ? { bgFrom: '#FDF1EE', bgTo: '#F5DCD6', text: '#7C3236', border: '#CC8E8C' }
        : { bgFrom: '#EEF5F1', bgTo: '#DCECE4', text: '#135342', border: '#84B9A6' }

  const fontSize = initials.length > 1 ? 36 : 42
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">',
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    `<stop offset="0%" stop-color="${palette.bgFrom}"/>`,
    `<stop offset="100%" stop-color="${palette.bgTo}"/>`,
    '</linearGradient></defs>',
    '<rect width="120" height="120" rx="60" fill="url(#g)"/>',
    `<circle cx="60" cy="60" r="52" fill="none" stroke="${palette.border}" stroke-opacity="0.45" stroke-width="1.5"/>`,
    `<text x="60" y="62" text-anchor="middle" dominant-baseline="central" font-family="Lora, Georgia, serif" font-size="${fontSize}" font-weight="600" fill="${palette.text}">${esc(initials)}</text>`,
    '</svg>',
  ].join('')

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function getCoverStyle(theme: BookCoverTheme, origin: string) {
  if (theme === 'son-son') {
    return {
      bgCss: 'background: linear-gradient(180deg, #6e1111 0%, #580c0c 55%, #420808 100%);',
      fgColor: '#fbe9be',
      borderColor: '#dfb252',
      titleColor: '#ffe7a6',
      subColor: '#f2d493',
      sealBorder: '#e6ba5c',
      sealText: '#ffe7a6',
      sealBg: 'rgba(230, 186, 92, 0.12)',
      bgImg: '',
    }
  }
  if (theme === 'giay-do') {
    return {
      bgCss: 'background: #faf4e8;',
      fgColor: '#2a1f16',
      borderColor: '#8d7452',
      titleColor: '#2b1a10',
      subColor: '#6b553b',
      sealBorder: '#a5281e',
      sealText: '#a5281e',
      sealBg: 'rgba(165, 40, 30, 0.05)',
      bgImg: '',
    }
  }
  return {
    bgCss: 'background: #fbf4e1;',
    fgColor: '#451d0d',
    borderColor: '#b6822d',
    titleColor: '#6e1a12',
    subColor: '#6b461f',
    sealBorder: '#9e231b',
    sealText: '#9e231b',
    sealBg: 'rgba(158, 35, 27, 0.06)',
    bgImg: `${origin}/templates/gia-pha/hoang-kim-luong-long.jpg`,
  }
}

export function buildFamilyBookPrintHtml(opts: BookPrintOptions): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const isA5 = opts.paperSize === 'A5'
  const pageW = isA5 ? '148mm' : '210mm'
  const pageH = isA5 ? '209.5mm' : '296.5mm'
  const bodyMargin = isA5 ? '12mm 11mm 14mm 11mm' : '16mm 15mm 18mm 15mm'
  const baseFont = isA5 ? '9.2pt' : '10.5pt'
  const cover = getCoverStyle(opts.coverTheme, origin)
  const year = new Date().getFullYear()

  const coverHtml = `
    <section class="cover-page">
      ${cover.bgImg ? `<img class="cover-bg" src="${esc(cover.bgImg)}" alt="" />` : ''}
      <div class="cover-frame">
        <div class="cover-top">
          <div class="cover-kicker">TỘC PHẢ LƯU TRUYỀN</div>
          <div class="cover-rule"></div>
        </div>
        <div class="cover-center">
          <div class="cover-eyebrow">GIA PHẢ</div>
          <h1 class="cover-title">${esc(opts.lineageName)}</h1>
          ${opts.originLocation ? `<div class="cover-location">${esc(opts.originLocation)}</div>` : ''}
          <div class="cover-seal">UỐNG NƯỚC NHỚ NGUỒN</div>
        </div>
        <div class="cover-footer">
          <div>${opts.totalPersons} thành viên · ${opts.chapters.length} thế hệ</div>
          <div>Biên soạn &amp; lưu trữ tại Gia Phả 365 · Năm ${year}</div>
        </div>
      </div>
    </section>
  `

  const hasIntro = Boolean(opts.originStory || opts.description || opts.includeToc)
  const introHtml = hasIntro
    ? `
    <section class="content-section page-break-after">
      <div class="section-header">
        <div class="section-kicker">Phần Mở Đầu</div>
        <h2 class="section-title">Phả Ký &amp; Mục Lục</h2>
      </div>
      ${
        opts.originStory || opts.description
          ? `
        <div class="intro-block">
          <h3 class="sub-heading">Lời nói đầu &amp; Nguồn gốc dòng họ</h3>
          <p class="prose">${esc(opts.originStory || opts.description).replace(/\n/g, '<br/>')}</p>
        </div>
      `
          : ''
      }
      ${
        opts.includeToc
          ? `
        <div class="toc-block">
          <h3 class="sub-heading">Mục lục các thế hệ</h3>
          <div class="toc-list">
            ${opts.chapters
              .map(
                (ch) => `
              <div class="toc-row">
                <span class="toc-name">Chương ${ch.generation}: ${esc(ch.title)}</span>
                <span class="toc-dots"></span>
                <span class="toc-count">${ch.entries.length} thành viên</span>
              </div>
            `,
              )
              .join('')}
            ${
              opts.includeGioAppendix && opts.anniversaries.length > 0
                ? `
              <div class="toc-row toc-row--accent">
                <span class="toc-name">Phụ lục: Bảng Tổng Hợp Ngày Giỗ Âm Trong Năm</span>
                <span class="toc-dots"></span>
                <span class="toc-count">${opts.anniversaries.length} ngày giỗ</span>
              </div>
            `
                : ''
            }
          </div>
        </div>
      `
          : ''
      }
    </section>
  `
    : ''

  const chaptersHtml = opts.chapters
    .map((ch) => {
      const entriesHtml = ch.entries
        .map((e, idx) => {
          const fullName =
            e.person.full_name ||
            [e.person.ho, e.person.ten_dem, e.person.ten].filter(Boolean).join(' ')
          const avatarSrc = opts.includeAvatars
            ? e.person.avatar ||
              buildMonogramAvatarDataUri({
                name: fullName,
                gender: e.person.gender,
                isDeceased: !e.person.is_alive,
              })
            : ''
          const titles = [
            e.person.ten_huy ? `Tên húy: ${e.person.ten_huy}` : null,
            e.person.ten_thuy ? `Tên thụy: ${e.person.ten_thuy}` : null,
            e.person.ten_hieu ? `Tên hiệu: ${e.person.ten_hieu}` : null,
          ].filter(Boolean)

          const metaBits = [
            e.person.gender === 'male' ? 'Nam' : e.person.gender === 'female' ? 'Nữ' : null,
            e.conGiap,
            !e.person.is_alive ? 'Đã khuất' : null,
          ].filter(Boolean)

          const facts: Array<{ label: string; value: string; wide?: boolean }> = [
            { label: 'Sinh', value: e.birthLine },
          ]
          if (e.deathLine) facts.push({ label: 'Mất / Giỗ', value: e.deathLine })
          if (e.fatherName && e.fatherName !== '—') facts.push({ label: 'Cha', value: e.fatherName })
          if (e.motherName && e.motherName !== '—') facts.push({ label: 'Mẹ', value: e.motherName })
          if (e.spouseNames.length > 0)
            facts.push({ label: 'Phối ngẫu', value: e.spouseNames.join(', '), wide: true })
          if (e.childrenNames.length > 0)
            facts.push({ label: 'Con cái', value: e.childrenNames.join(', '), wide: true })
          if (e.person.birth_place) facts.push({ label: 'Quê quán', value: e.person.birth_place })
          if (e.person.burial_place) facts.push({ label: 'An táng', value: e.person.burial_place })

          return `
            <article class="person-card">
              ${
                opts.includeAvatars
                  ? `<img class="person-avatar ${!e.person.is_alive ? 'is-deceased' : ''}" src="${esc(avatarSrc)}" alt="" />`
                  : ''
              }
              <div class="person-body">
                <div class="person-head">
                  <div class="person-name">
                    <span class="person-index">${ch.generation}.${idx + 1}</span>
                    ${esc(fullName)}
                    ${e.person.han_nom_name ? `<span class="han-nom">(${esc(e.person.han_nom_name)})</span>` : ''}
                  </div>
                  ${metaBits.length ? `<div class="person-meta">${esc(metaBits.join(' · '))}</div>` : ''}
                </div>
                ${titles.length ? `<div class="person-titles">${esc(titles.join(' · '))}</div>` : ''}
                <div class="fact-grid">
                  ${facts
                    .map(
                      (f) => `
                    <div class="fact ${f.wide ? 'fact--wide' : ''}">
                      <span class="fact-label">${esc(f.label)}:</span>
                      <span>${esc(f.value)}</span>
                    </div>
                  `,
                    )
                    .join('')}
                </div>
                ${e.person.biography ? `<div class="person-bio">${esc(e.person.biography)}</div>` : ''}
              </div>
            </article>
          `
        })
        .join('')

      return `
        <section class="content-section chapter-section">
          <div class="chapter-header">
            <h2 class="chapter-title">Chương ${ch.generation} · ${esc(ch.title)}</h2>
            <span class="chapter-badge">${ch.entries.length} thành viên</span>
          </div>
          <div class="person-list">${entriesHtml}</div>
        </section>
      `
    })
    .join('')

  const appendixHtml =
    opts.includeGioAppendix && opts.anniversaries.length > 0
      ? `
      <section class="content-section page-break-before">
        <div class="section-header">
          <div class="section-kicker">Phụ Lục Nghi Lễ</div>
          <h2 class="section-title">Bảng Tổng Hợp Ngày Giỗ Âm Trong Năm</h2>
        </div>
        <table class="gio-table">
          <thead>
            <tr>
              <th>Ngày Giỗ</th>
              <th>Họ Tên Cụ</th>
              <th>Đời</th>
              <th>Dương Lịch Tới</th>
              <th>Nơi An Táng</th>
            </tr>
          </thead>
          <tbody>
            ${opts.anniversaries
              .map(
                (a) => `
              <tr>
                <td class="gio-date">${esc(a.lunar_label)}</td>
                <td class="gio-name">${esc(a.full_name)}${a.ten_huy ? ` (Húy: ${esc(a.ten_huy)})` : ''}</td>
                <td>${a.generation_number ? `Đời ${a.generation_number}` : '—'}</td>
                <td>${esc(a.next_solar_display || '—')}</td>
                <td>${esc(a.burial_place || '—')}</td>
              </tr>
            `,
              )
              .join('')}
          </tbody>
        </table>
      </section>
    `
      : ''

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Sách Gia Phả — ${esc(opts.lineageName)}</title>
  <style>
    @page {
      size: ${opts.paperSize} portrait;
      margin: ${bodyMargin};
    }
    @page cover {
      size: ${opts.paperSize} portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #231f1b;
      font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: ${baseFont};
      line-height: 1.5;
    }
    .cover-page {
      page: cover;
      position: relative;
      width: ${pageW};
      height: ${pageH};
      padding: ${isA5 ? '10mm' : '14mm'};
      overflow: hidden;
      ${cover.bgCss}
      color: ${cover.fgColor};
      page-break-after: always;
      break-after: page;
    }
    .cover-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.24;
      pointer-events: none;
    }
    .cover-frame {
      position: relative;
      z-index: 1;
      width: 100%;
      height: 100%;
      border: 2.5px double ${cover.borderColor};
      outline: 1px solid ${cover.borderColor};
      outline-offset: 4px;
      padding: ${isA5 ? '12mm 9mm' : '18mm 14mm'};
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
    }
    .cover-kicker { font-size: ${isA5 ? '8pt' : '9.5pt'}; font-weight: 600; letter-spacing: 0.28em; color: ${cover.subColor}; }
    .cover-rule { width: 34mm; height: 1px; background: ${cover.borderColor}; margin: 3mm auto 0; }
    .cover-eyebrow { font-family: 'Lora', Georgia, serif; font-size: ${isA5 ? '11pt' : '13pt'}; letter-spacing: 0.26em; color: ${cover.subColor}; margin-bottom: 4mm; }
    .cover-title { font-family: 'Lora', Georgia, serif; font-size: ${isA5 ? '22pt' : '30pt'}; line-height: 1.2; font-weight: 700; color: ${cover.titleColor}; margin: 0; }
    .cover-location { margin-top: 4mm; font-size: ${isA5 ? '9.5pt' : '11pt'}; color: ${cover.subColor}; }
    .cover-seal {
      display: inline-block; margin-top: 8mm; padding: 2.5mm 6mm;
      border: 1.5px solid ${cover.sealBorder}; border-radius: 4px; background: ${cover.sealBg}; color: ${cover.sealText};
      font-family: 'Lora', Georgia, serif; font-size: ${isA5 ? '8pt' : '9.5pt'}; font-weight: 700; letter-spacing: 0.22em;
    }
    .cover-footer { font-size: ${isA5 ? '8pt' : '9pt'}; color: ${cover.subColor}; line-height: 1.65; }
    .page-break-after { page-break-after: always; break-after: page; }
    .page-break-before { page-break-before: always; break-before: page; }
    .chapter-section { margin-bottom: 8mm; }
    .chapter-section + .chapter-section { page-break-before: always; break-before: page; }
    .section-header, .chapter-header {
      border-bottom: 1.5px solid rgba(139, 69, 19, 0.35); padding-bottom: 2.5mm; margin-bottom: 5mm;
      page-break-after: avoid; break-after: avoid;
    }
    .chapter-header { display: flex; align-items: baseline; justify-content: space-between; gap: 4mm; }
    .section-kicker { font-size: 8pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.2em; color: #8b4513; }
    .section-title, .chapter-title { font-family: 'Lora', Georgia, serif; font-size: ${isA5 ? '14pt' : '17pt'}; font-weight: 700; color: #5a1c12; margin: 1mm 0 0; }
    .chapter-badge { font-size: 8.5pt; color: #7c4d1f; border: 1px solid rgba(139, 69, 19, 0.28); border-radius: 999px; padding: 0.6mm 3mm; white-space: nowrap; }
    .sub-heading { font-family: 'Lora', Georgia, serif; font-size: ${isA5 ? '11pt' : '12.5pt'}; color: #3b1f0e; margin: 5mm 0 2mm; }
    .prose { margin: 0; text-align: justify; color: #3a332d; }
    .toc-list { border: 1px solid rgba(139, 69, 19, 0.2); border-radius: 6px; background: #fdfaf3; padding: 2mm 4mm; }
    .toc-row { display: flex; align-items: baseline; gap: 2mm; padding: 2mm 0; border-bottom: 1px dashed rgba(139, 69, 19, 0.16); }
    .toc-row:last-child { border-bottom: none; }
    .toc-row--accent .toc-name { color: #6e1a12; font-weight: 600; }
    .toc-name { font-weight: 500; }
    .toc-dots { flex: 1; border-bottom: 1px dotted rgba(120, 100, 80, 0.35); margin: 0 2mm; }
    .toc-count { color: #6b625a; font-size: 8.5pt; white-space: nowrap; }
    .person-list { display: block; }
    .person-card {
      display: flex; align-items: flex-start; gap: 3.5mm;
      border: 1px solid #dfd7c8; border-radius: 6px; background: #fffefb;
      padding: ${isA5 ? '2.8mm 3.2mm' : '3.5mm 4mm'}; margin-bottom: 3.2mm;
      page-break-inside: avoid; break-inside: avoid;
    }
    .person-avatar { width: ${isA5 ? '11mm' : '13mm'}; height: ${isA5 ? '11mm' : '13mm'}; border-radius: 50%; object-fit: cover; flex-shrink: 0; border: 1px solid #d5cab6; }
    .person-avatar.is-deceased { filter: grayscale(0.45); }
    .person-body { flex: 1; min-width: 0; }
    .person-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2mm; }
    .person-name { font-family: 'Lora', Georgia, serif; font-size: ${isA5 ? '10.5pt' : '11.5pt'}; font-weight: 700; color: #1f1b18; }
    .person-index { font-family: 'Be Vietnam Pro', sans-serif; font-size: 8pt; font-weight: 500; color: #7c7166; margin-right: 1.5mm; }
    .han-nom { font-weight: 400; color: #7c4d1f; margin-left: 1mm; }
    .person-meta { font-size: 8pt; color: #6b625a; }
    .person-titles { font-size: 8.5pt; color: #7c3a14; margin-top: 0.8mm; }
    .fact-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1mm 4mm; margin-top: 2mm; font-size: ${isA5 ? '8.5pt' : '9.2pt'}; color: #36302a; }
    .fact--wide { grid-column: span 2; }
    .fact-label { font-weight: 600; color: #6b625a; margin-right: 1mm; }
    .person-bio { margin-top: 2mm; padding-top: 1.8mm; border-top: 1px dashed #e2d9c9; font-size: ${isA5 ? '8.4pt' : '9.2pt'}; color: #3f3831; text-align: justify; }
    .gio-table { width: 100%; border-collapse: collapse; font-size: ${isA5 ? '8.2pt' : '9.2pt'}; }
    .gio-table thead { display: table-header-group; }
    .gio-table tr { page-break-inside: avoid; break-inside: avoid; }
    .gio-table th { background: #f8eed9; color: #5a1c12; font-weight: 600; text-align: left; padding: 2.2mm 2.5mm; border: 1px solid #d9c7a4; }
    .gio-table td { padding: 2mm 2.5mm; border: 1px solid #e4d8c1; vertical-align: top; }
    .gio-date { font-weight: 600; color: #8b3a12; white-space: nowrap; }
    .gio-name { font-weight: 500; }
  </style>
</head>
<body>
  ${coverHtml}
  ${introHtml}
  ${chaptersHtml}
  ${appendixHtml}
</body>
</html>`
}

/**
 * Renders the Family Book into a clean, isolated hidden iframe and triggers print / Save as PDF.
 */
export async function printFamilyBook(opts: BookPrintOptions): Promise<void> {
  const html = buildFamilyBookPrintHtml(opts)

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument || iframe.contentWindow?.document
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe)
    window.print()
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  await new Promise<void>((resolve) => {
    const win = iframe.contentWindow!
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      resolve()
    }

    const timer = window.setTimeout(finish, 1800)

    const waitAssets = async () => {
      try {
        if ('fonts' in doc && doc.fonts?.ready) {
          await doc.fonts.ready
        }
        const imgs = Array.from(doc.images)
        await Promise.all(
          imgs.map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise<void>((res) => {
                  img.onload = () => res()
                  img.onerror = () => res()
                }),
          ),
        )
      } catch {
        /* ignore */
      }
      window.clearTimeout(timer)
      finish()
    }

    if (doc.readyState === 'complete') {
      void waitAssets()
    } else {
      win.addEventListener('load', () => void waitAssets(), { once: true })
    }
  })

  const win = iframe.contentWindow
  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
    }, 1000)
  }

  win.addEventListener('afterprint', cleanup, { once: true })
  win.focus()
  win.print()
  setTimeout(cleanup, 60_000)
}
