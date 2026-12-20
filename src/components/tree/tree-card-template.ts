import type {
  FamilyChartDatum,
  FamilyChartPersonData,
} from '@/lib/transforms/family-chart-transform';
import type { TreeDisplayModeId } from '@/lib/tree/tree-display-modes';
import {
  getAvatarPalette,
  getVietnameseInitials,
  resolvePersonAvatarSrc,
} from './tree-avatar-helpers';

let _starredIds: Set<string> = new Set();
let _collapsedIds: Set<string> = new Set();
let _hiddenCounts: Map<string, number> = new Map();
let _expandableChildCounts: Map<string, number> = new Map();
let _displayMode: TreeDisplayModeId = 'standard';
let _personById: Map<string, FamilyChartDatum> = new Map();
let _inferredGenById: Map<string, number> = new Map();

export function setStarredIds(ids: Set<string>): void {
  _starredIds = ids;
}

export function setCollapsedState(
  ids: Set<string>,
  counts: Map<string, number>,
): void {
  _collapsedIds = ids;
  _hiddenCounts = counts;
}

export function setExpandableChildCounts(counts: Map<string, number>): void {
  _expandableChildCounts = counts;
}

export function setTreeDisplayMode(mode: TreeDisplayModeId): void {
  _displayMode = mode;
}

export function getTreeDisplayMode(): TreeDisplayModeId {
  return _displayMode;
}

export function setPersonIndex(data: FamilyChartDatum[]): void {
  _personById = new Map(data.map((d) => [d.id, d]));
  const genMap = new Map<string, number>();

  const queue: Array<{ id: string; gen: number }> = [];
  for (const d of data) {
    if (d.data.generation_number != null && d.data.generation_number > 0) {
      genMap.set(d.id, d.data.generation_number);
      queue.push({ id: d.id, gen: d.data.generation_number });
    }
  }
  if (queue.length === 0) {
    for (const d of data) {
      const hasKnownParent = d.rels.parents.some((pid) => _personById.has(pid));
      if (!hasKnownParent) {
        genMap.set(d.id, 1);
        queue.push({ id: d.id, gen: 1 });
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const { id, gen } = queue[head++];
    const node = _personById.get(id);
    if (!node) continue;
    for (const spId of node.rels.spouses) {
      if (_personById.has(spId) && !genMap.has(spId)) {
        genMap.set(spId, gen);
        queue.push({ id: spId, gen });
      }
    }
    for (const childId of node.rels.children) {
      if (_personById.has(childId) && !genMap.has(childId)) {
        genMap.set(childId, gen + 1);
        queue.push({ id: childId, gen: gen + 1 });
      }
    }
    for (const parentId of node.rels.parents) {
      if (_personById.has(parentId) && !genMap.has(parentId) && gen > 1) {
        genMap.set(parentId, gen - 1);
        queue.push({ id: parentId, gen: gen - 1 });
      }
    }
  }

  _inferredGenById = genMap;
}

interface CombinedCardFields {
  lineage_color?: string;
  lineage_badge?: string;
  is_external?: boolean;
}

interface TreeDatum {
  data: {
    id: string;
    data: FamilyChartPersonData & { main?: boolean } & CombinedCardFields;
    rels: { parents: string[]; spouses: string[]; children: string[] };
  };
  spouse?: unknown;
  spouses?: unknown[];
}

function escapeHtml(str: string | null | undefined): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildFullName(data: FamilyChartPersonData): string {
  return [data.ho, data.ten_dem, data.ten].filter(Boolean).join(' ');
}

function formatDate(
  year: number | null,
  month: number | null,
  day: number | null,
): string {
  if (!year) return '?';
  const parts: string[] = [];
  if (day) parts.push(String(day));
  if (month) parts.push(String(month).padStart(2, '0'));
  parts.push(String(year));
  return parts.join('/');
}

function buildLifespan(data: FamilyChartPersonData): string {
  const birth = formatDate(data.birth_year, data.birth_month, data.birth_day);
  const death = data.is_alive
    ? 'nay'
    : formatDate(data.death_year, data.death_month, data.death_day);
  return `${birth} – ${death}`;
}

function getInitials(data: FamilyChartPersonData): string {
  return getVietnameseInitials(buildFullName(data), data.ho, data.ten);
}

function editIconSvg(): string {
  return '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>';
}

function addPersonIconSvg(): string {
  return '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>';
}

function nameVerticalText(fullName: string): string {
  return `<span class="f3-vn-name-vtext">${escapeHtml(fullName || '(Không rõ)')}</span>`;
}

function nameHitHtml(inner: string, extraClass = ''): string {
  return `<span class="f3-vn-name-hit${extraClass ? ` ${extraClass}` : ''}" data-action="view-detail" title="Xem chi tiết">${inner}</span>`;
}

function commonMeta(d: TreeDatum) {
  const data = d.data.data;
  const isMain = data.main === true;
  const isFemale = data.gender === 'F';
  const isDeceased = !data.is_alive;
  const fullName = buildFullName(data);
  const lifespan = buildLifespan(data);
  const initials = getInitials(data);
  const gen = data.generation_number ?? _inferredGenById.get(d.data.id) ?? null;
  const hasBio = !!(data.biography || data.notes);
  const isStarred = _starredIds.has(d.data.id);
  const isCollapsed = _collapsedIds.has(d.data.id);
  const hiddenCount = _hiddenCounts.get(d.data.id) ?? 0;
  const isSpouseNode = !!d.spouse;
  const hasSpouses =
    (d.spouses?.length ?? 0) > 0 || d.data.rels.spouses.length > 0;
  const avatarUrl = data.avatar ? escapeHtml(data.avatar) : null;
  const genderLabel = isFemale ? 'Nữ' : 'Nam';
  const childCount =
    _expandableChildCounts.get(d.data.id) ?? d.data.rels.children.length;
  const hasChildren = childCount > 0 || isCollapsed || hiddenCount > 0;
  const ariaLabel = `${fullName || 'Không rõ'}, ${genderLabel}, ${lifespan}${gen != null ? `, đời ${gen}` : ''}${isDeceased ? ', đã mất' : ''}${hasChildren ? `, ${childCount || hiddenCount} con` : ''}`;
  const isPlaceholder = !!(
    (d.data as unknown as Record<string, unknown>)._new_rel_data
  );
  const lineageColor = (data as CombinedCardFields).lineage_color;
  const lineageBadge = (data as CombinedCardFields).lineage_badge;

  return {
    data,
    isMain,
    isFemale,
    isDeceased,
    fullName,
    lifespan,
    initials,
    gen,
    hasBio,
    isStarred,
    isCollapsed,
    hiddenCount,
    isSpouseNode,
    hasSpouses,
    avatarUrl,
    ariaLabel,
    hasChildren,
    isPlaceholder,
    lineageColor,
    lineageBadge,
  };
}

function shellClasses(
  meta: ReturnType<typeof commonMeta>,
  mode: string,
): string {
  return [
    'f3-vn-card',
    `f3-mode-${mode}`,
    meta.isFemale ? 'f3-card-female' : 'f3-card-male',
    meta.isMain ? 'f3-card-main' : '',
    meta.isDeceased ? 'f3-card-deceased' : '',
    meta.isStarred ? 'f3-card-starred' : '',
    meta.isCollapsed ? 'f3-card-collapsed' : '',
    meta.isSpouseNode ? 'f3-card-is-spouse' : '',
    meta.hasSpouses && !meta.isSpouseNode ? 'f3-card-has-spouses' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function actionsHtml(isPlaceholder: boolean): string {
  if (isPlaceholder) return '';
  return `
  <div class="f3-vn-actions" aria-label="Thao tác">
    <button class="f3-vn-action-btn" data-action="edit" title="Sửa thông tin" aria-label="Sửa">${editIconSvg()}</button>
    <button class="f3-vn-action-btn" data-action="add" title="Thêm người thân" aria-label="Thêm">${addPersonIconSvg()}</button>
  </div>`;
}

function collapseToggleHtml(meta: ReturnType<typeof commonMeta>): string {
  if (!meta.hasChildren || meta.isPlaceholder) return '';
  const expanded = !meta.isCollapsed;
  const title = expanded ? 'Thu gọn nhánh' : 'Mở nhánh';
  const body = expanded ? '−' : '+';
  return `<button type="button" class="f3-vn-collapse-btn${expanded ? '' : ' is-collapsed'}" data-action="collapse" title="${title}" aria-label="${title}" aria-expanded="${expanded}">${body}</button>`;
}

function badgesRow(meta: ReturnType<typeof commonMeta>): string {
  const genBadge =
    meta.gen != null
      ? `<span class="f3-vn-gen" title="Đời thứ ${meta.gen}">Đ${meta.gen}</span>`
      : '';
  const bioIndicator = meta.hasBio
    ? '<span class="f3-vn-bio-dot" title="Có tiểu sử">&#9679;</span>'
    : '';
  return `<div class="f3-vn-badges" aria-hidden="true">${genBadge}${bioIndicator}</div>`;
}

function avatarBlock(
  meta: ReturnType<typeof commonMeta>,
  sizeClass = '',
): string {
  const palette = getAvatarPalette({
    gender: meta.data.gender,
    isDeceased: meta.isDeceased,
    seed: meta.fullName,
  });
  const content = meta.avatarUrl
    ? `<img src="${meta.avatarUrl}" alt="" class="f3-vn-avatar-img" />`
    : `<span style="font-family:Lora,Georgia,serif;letter-spacing:0.04em">${escapeHtml(meta.initials)}</span>`;
  return `<div class="f3-vn-avatar ${sizeClass}" style="background:linear-gradient(145deg,${palette.bgFrom},${palette.bgTo});color:${palette.text};border-color:${palette.border}" aria-hidden="true">${content}</div>`;
}

function standardCard(
  d: TreeDatum,
  meta: ReturnType<typeof commonMeta>,
): string {
  const borderStyle = meta.lineageColor
    ? `border-left:4px solid ${meta.lineageColor};`
    : '';
  const lineageBadgeHtml =
    meta.lineageBadge && meta.lineageColor
      ? `<span class="f3-vn-lineage-badge" style="background:${meta.lineageColor}" title="Từ gia phả">${escapeHtml(meta.lineageBadge)}</span>`
      : '';
  const starIcon = meta.isStarred
    ? '<span class="f3-vn-star" title="Đánh dấu">&#9733;</span>'
    : '';
  const SPOUSE_GROUP_COLORS = [
    '#3b82f6',
    '#ef4444',
    '#22c55e',
    '#f59e0b',
    '#8b5cf6',
  ];
  const spouseGroupDot =
    meta.data.spouse_group != null
      ? `<span class="f3-vn-spouse-dot" style="background:${SPOUSE_GROUP_COLORS[meta.data.spouse_group % SPOUSE_GROUP_COLORS.length]}" title="Nhóm hôn phối ${meta.data.spouse_group + 1}"></span>`
      : '';

  return `
<div class="${shellClasses(meta, 'standard')}" data-person-id="${d.data.id}" data-gen="${meta.gen ?? ''}" role="treeitem" tabindex="0" aria-label="${escapeHtml(meta.ariaLabel)}" aria-expanded="${meta.hasChildren && !meta.isCollapsed}" style="${borderStyle}">
  ${starIcon}
  ${lineageBadgeHtml}
  ${avatarBlock(meta)}
  <div class="f3-vn-info">
    <div class="f3-vn-name">${nameHitHtml(escapeHtml(meta.fullName) || '(Không rõ)')}</div>
    <div class="f3-vn-lifespan">${escapeHtml(meta.lifespan)}</div>
  </div>
  ${badgesRow(meta)}
  ${spouseGroupDot}
  ${actionsHtml(meta.isPlaceholder)}
  ${collapseToggleHtml(meta)}
</div>`.trim();
}

function compactCard(
  d: TreeDatum,
  meta: ReturnType<typeof commonMeta>,
): string {
  const year =
    meta.data.birth_year != null
      ? String(meta.data.birth_year)
      : meta.isDeceased
        ? '†'
        : '';
  return `
<div class="${shellClasses(meta, 'compact')}" data-person-id="${d.data.id}" data-gen="${meta.gen ?? ''}" role="treeitem" tabindex="0" aria-label="${escapeHtml(meta.ariaLabel)}" aria-expanded="${meta.hasChildren && !meta.isCollapsed}">
  <div class="f3-vn-compact-bar" aria-hidden="true"></div>
  <div class="f3-vn-name f3-vn-name-vertical">${nameHitHtml(nameVerticalText(meta.fullName))}</div>
  ${year ? `<div class="f3-vn-year-tiny">${escapeHtml(year)}</div>` : ''}
  ${actionsHtml(meta.isPlaceholder)}
  ${collapseToggleHtml(meta)}
</div>`.trim();
}

const COUPLE_PERSON_W = 112;
const COUPLE_GAP = 22;
const COUPLE_PAD = 8;

function coupleMemberHtml(
  person: FamilyChartDatum,
  opts: { isPrimary: boolean; extraSpouseCount: number },
): string {
  const data = person.data;
  const isFemale = data.gender === 'F';
  const isDeceased = !data.is_alive;
  const fullName = buildFullName(data);
  const year =
    data.birth_year != null
      ? String(data.birth_year)
      : isDeceased
        ? '†'
        : '';
  const avatarSrc = escapeHtml(
    resolvePersonAvatarSrc({
      avatarUrl: data.avatar,
      name: fullName,
      ho: data.ho,
      ten: data.ten,
      gender: data.gender,
      isDeceased,
      seed: person.id,
    }),
  );
  const genderClass = isFemale ? 'f3-couple-female' : 'f3-couple-male';
  const deceasedClass = isDeceased ? 'f3-couple-deceased' : '';
  const primaryClass = opts.isPrimary ? 'f3-couple-primary' : '';
  const extraBadge =
    opts.extraSpouseCount > 0
      ? `<span class="f3-couple-extra" title="Còn ${opts.extraSpouseCount} quan hệ hôn nhân khác ngoài cặp này">+${opts.extraSpouseCount}</span>`
      : '';

  return `
<div class="f3-couple-person ${genderClass} ${deceasedClass} ${primaryClass}" data-person-id="${person.id}" title="${escapeHtml(fullName)}">
  <div class="f3-vn-avatar f3-couple-avatar ${isFemale ? 'f3-couple-avatar-f' : 'f3-couple-avatar-m'}" aria-hidden="true">
    <img src="${avatarSrc}" alt="" class="f3-vn-avatar-img" />
  </div>
  <div class="f3-vn-name f3-couple-name">${nameHitHtml(escapeHtml(fullName) || '(Không rõ)')}</div>
  ${year ? `<div class="f3-vn-year-tiny">${escapeHtml(year)}</div>` : ''}
  ${extraBadge}
</div>`.trim();
}

function coupleCard(
  d: TreeDatum,
  meta: ReturnType<typeof commonMeta>,
): string {
  const primaryId = d.data.id;
  const primary: FamilyChartDatum = _personById.get(primaryId) ?? {
    id: primaryId,
    data: meta.data as FamilyChartPersonData,
    rels: d.data.rels,
  };

  const spouses = (d.data.rels.spouses ?? [])
    .map((id) => _personById.get(id))
    .filter((p): p is FamilyChartDatum => {
      if (!p) return false;
      return !(p as FamilyChartDatum & { to_add?: boolean }).to_add;
    });

  const ordered: FamilyChartDatum[] = [primary, ...spouses];

  const memberHtml = ordered
    .map((person, index) => {
      const parts: string[] = [];
      if (index > 0) {
        const sep =
          index === 1
            ? '<span class="f3-couple-sep f3-couple-ring" title="Hôn nhân" aria-hidden="true">💍</span>'
            : '<span class="f3-couple-sep f3-couple-plus" title="Thêm hôn phối" aria-hidden="true">+</span>';
        parts.push(sep);
      }
      const extra =
        person.id === primaryId
          ? 0
          : (person.rels.spouses ?? []).filter((sid) => sid !== primaryId)
              .length;
      parts.push(
        coupleMemberHtml(person, {
          isPrimary: person.id === primaryId,
          extraSpouseCount: extra,
        }),
      );
      return parts.join('');
    })
    .join('');

  const n = ordered.length;
  const width =
    COUPLE_PAD * 2 + n * COUPLE_PERSON_W + Math.max(0, n - 1) * COUPLE_GAP;
  const unitClass = n > 1 ? 'f3-couple-unit-multi' : 'f3-couple-unit-solo';
  const names = ordered
    .map((p) => buildFullName(p.data) || 'Không rõ')
    .join(' · ');

  return `
<div class="${shellClasses(meta, 'couple')} f3-couple-unit ${unitClass}" data-person-id="${primaryId}" data-gen="${meta.gen ?? ''}" data-couple-size="${n}" role="treeitem" tabindex="0" aria-label="${escapeHtml(names)}" aria-expanded="${meta.hasChildren && !meta.isCollapsed}" style="width:${width}px;min-width:${width}px">
  <div class="f3-couple-row">
    ${memberHtml}
  </div>
  ${actionsHtml(meta.isPlaceholder)}
  ${collapseToggleHtml(meta)}
</div>`.trim();
}

function heritageCard(
  d: TreeDatum,
  meta: ReturnType<typeof commonMeta>,
): string {
  const genSeal =
    meta.gen != null
      ? `<span class="f3-vn-heritage-seal" title="Đời thứ ${meta.gen}"><span>Đời</span><strong>${meta.gen}</strong></span>`
      : '';
  const lifeMark = meta.isDeceased
    ? '<span class="f3-vn-heritage-life" title="Đã mất">†</span>'
    : '<span class="f3-vn-heritage-life f3-vn-heritage-alive" title="Còn sống">●</span>';

  return `
<div class="${shellClasses(meta, 'heritage')}" data-person-id="${d.data.id}" data-gen="${meta.gen ?? ''}" role="treeitem" tabindex="0" aria-label="${escapeHtml(meta.ariaLabel)}" aria-expanded="${meta.hasChildren && !meta.isCollapsed}">
  <div class="f3-vn-heritage-frame">
    <div class="f3-vn-heritage-top">
      ${avatarBlock(meta, 'f3-vn-avatar-md')}
      ${genSeal}
    </div>
    <div class="f3-vn-name f3-vn-heritage-name">${nameHitHtml(escapeHtml(meta.fullName) || '(Không rõ)')}</div>
    <div class="f3-vn-lifespan f3-vn-heritage-life-line">
      ${lifeMark}
      <span>${escapeHtml(meta.lifespan)}</span>
    </div>
  </div>
  ${actionsHtml(meta.isPlaceholder)}
  ${collapseToggleHtml(meta)}
</div>`.trim();
}

function bubbleCard(
  d: TreeDatum,
  meta: ReturnType<typeof commonMeta>,
): string {
  const avatarSrc = escapeHtml(
    resolvePersonAvatarSrc({
      avatarUrl: meta.data.avatar,
      name: meta.fullName,
      ho: meta.data.ho,
      ten: meta.data.ten,
      gender: meta.data.gender,
      isDeceased: meta.isDeceased,
      seed: d.data.id,
    }),
  );
  const year =
    meta.data.birth_year != null
      ? String(meta.data.birth_year)
      : meta.isDeceased
        ? '†'
        : '';

  return `
<div class="${shellClasses(meta, 'bubble')}" data-person-id="${d.data.id}" role="treeitem" tabindex="0" aria-label="${escapeHtml(meta.ariaLabel)}" aria-expanded="${meta.hasChildren && !meta.isCollapsed}">
  <div class="f3-bubble-orb" aria-hidden="true">
    <img src="${avatarSrc}" alt="" class="f3-bubble-img" />
  </div>
  <div class="f3-vn-name f3-bubble-name">${nameHitHtml(escapeHtml(meta.fullName) || '(Không rõ)')}</div>
  ${year ? `<div class="f3-vn-year-tiny f3-bubble-year">${escapeHtml(year)}</div>` : ''}
  ${actionsHtml(meta.isPlaceholder)}
  ${collapseToggleHtml(meta)}
</div>`.trim();
}

export function vietnameseCardHtml(d: TreeDatum): string {
  const meta = commonMeta(d);
  switch (_displayMode) {
    case 'compact':
      return compactCard(d, meta);
    case 'couple':
      return coupleCard(d, meta);
    case 'heritage':
      return heritageCard(d, meta);
    case 'bubble':
      return bubbleCard(d, meta);
    case 'list':
    case 'mindmap':
    case 'fan':
    case 'standard':
    default:
      return standardCard(d, meta);
  }
}
