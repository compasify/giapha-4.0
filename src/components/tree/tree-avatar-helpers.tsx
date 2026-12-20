'use client';

import { cn } from '@/lib/utils';

export type AvatarGender =
  | 'male'
  | 'female'
  | 'M'
  | 'F'
  | 'other'
  | 'unknown'
  | null
  | undefined;

export interface AvatarPalette {
  bgFrom: string;
  bgTo: string;
  text: string;
  border: string;
  ring: string;
  accent: string;
}

const MALE_PALETTES: readonly AvatarPalette[] = [
  {
    bgFrom: '#EDF6F6',
    bgTo: '#D9ECEE',
    text: '#164A57',
    border: '#7BAEB8',
    ring: 'rgba(31, 94, 107, 0.22)',
    accent: '#1F5E6B',
  },
  {
    bgFrom: '#EAF5F0',
    bgTo: '#D3EAE0',
    text: '#0C513F',
    border: '#6EB39A',
    ring: 'rgba(0, 128, 96, 0.22)',
    accent: '#008060',
  },
  {
    bgFrom: '#EEF2F7',
    bgTo: '#DCE4F0',
    text: '#233D63',
    border: '#829CC2',
    ring: 'rgba(35, 61, 99, 0.20)',
    accent: '#2F4F7A',
  },
];

const FEMALE_PALETTES: readonly AvatarPalette[] = [
  {
    bgFrom: '#FDF1EE',
    bgTo: '#F5DCD6',
    text: '#7C3236',
    border: '#CC8E8C',
    ring: 'rgba(155, 74, 78, 0.22)',
    accent: '#9B4A4E',
  },
  {
    bgFrom: '#FBF2E6',
    bgTo: '#F2E0C8',
    text: '#7A4618',
    border: '#C89963',
    ring: 'rgba(166, 99, 33, 0.22)',
    accent: '#A66321',
  },
  {
    bgFrom: '#F9EFF4',
    bgTo: '#EEDAE5',
    text: '#6E3151',
    border: '#BE8AA4',
    ring: 'rgba(110, 49, 81, 0.20)',
    accent: '#854065',
  },
];

const DECEASED_PALETTE: AvatarPalette = {
  bgFrom: '#F7F3EA',
  bgTo: '#EAE1D2',
  text: '#584735',
  border: '#C4B399',
  ring: 'rgba(138, 114, 82, 0.24)',
  accent: '#7D684E',
};

const NEUTRAL_PALETTE: AvatarPalette = {
  bgFrom: '#EEF5F1',
  bgTo: '#DCECE4',
  text: '#135342',
  border: '#84B9A6',
  ring: 'rgba(0, 128, 96, 0.20)',
  accent: '#008060',
};

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function normalizeGender(
  gender: AvatarGender,
): 'male' | 'female' | 'neutral' {
  if (gender === 'male' || gender === 'M') return 'male';
  if (gender === 'female' || gender === 'F') return 'female';
  return 'neutral';
}

/**
 * Extract readable 1-2 character Vietnamese initials.
 * For 3+ word names (e.g. "Nguyễn Văn Hùng"), uses đệm + tên ("VH").
 */
export function getVietnameseInitials(
  fullName?: string | null,
  ho?: string | null,
  ten?: string | null,
): string {
  const cleaned = (fullName ?? '').trim().replace(/\s+/g, ' ');
  if (cleaned) {
    const words = cleaned.split(' ').filter(Boolean);
    if (words.length >= 3) {
      const a = words[words.length - 2].charAt(0);
      const b = words[words.length - 1].charAt(0);
      return (a + b).toLocaleUpperCase('vi-VN');
    }
    if (words.length === 2) {
      return (words[0].charAt(0) + words[1].charAt(0)).toLocaleUpperCase('vi-VN');
    }
    if (words.length === 1) {
      return words[0].slice(0, 2).toLocaleUpperCase('vi-VN');
    }
  }

  const fallback = [ho?.trim().charAt(0), ten?.trim().charAt(0)]
    .filter(Boolean)
    .join('');
  return fallback ? fallback.toLocaleUpperCase('vi-VN') : '?';
}

export function getAvatarPalette(opts: {
  gender?: AvatarGender;
  isDeceased?: boolean;
  seed?: string | number | null;
}): AvatarPalette {
  if (opts.isDeceased) return DECEASED_PALETTE;

  const norm = normalizeGender(opts.gender);
  const seedKey = opts.seed != null ? String(opts.seed) : '';
  const idx = seedKey ? hashSeed(seedKey) : 0;

  if (norm === 'male') return MALE_PALETTES[idx % MALE_PALETTES.length];
  if (norm === 'female') return FEMALE_PALETTES[idx % FEMALE_PALETTES.length];
  return NEUTRAL_PALETTE;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildMonogramAvatarDataUri(opts: {
  name?: string | null;
  ho?: string | null;
  ten?: string | null;
  gender?: AvatarGender;
  isDeceased?: boolean;
  seed?: string | number | null;
}): string {
  const initials = escapeXml(
    getVietnameseInitials(opts.name, opts.ho, opts.ten),
  );
  const p = getAvatarPalette({
    gender: opts.gender,
    isDeceased: opts.isDeceased,
    seed: opts.seed ?? opts.name,
  });
  const fontSize = initials.length > 1 ? 36 : 42;

  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">',
    '<defs>',
    '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    `<stop offset="0%" stop-color="${p.bgFrom}"/>`,
    `<stop offset="100%" stop-color="${p.bgTo}"/>`,
    '</linearGradient>',
    '</defs>',
    '<rect width="120" height="120" rx="60" fill="url(#g)"/>',
    `<circle cx="60" cy="60" r="52" fill="none" stroke="${p.border}" stroke-opacity="0.45" stroke-width="1.5"/>`,
    `<circle cx="60" cy="60" r="46" fill="none" stroke="${p.border}" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="2 4"/>`,
    `<text x="60" y="62" text-anchor="middle" dominant-baseline="central" font-family="Lora, Georgia, serif" font-size="${fontSize}" font-weight="600" letter-spacing="1.5" fill="${p.text}">${initials}</text>`,
    '</svg>',
  ].join('');

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function resolvePersonAvatarSrc(opts: {
  avatarUrl?: string | null;
  name?: string | null;
  ho?: string | null;
  ten?: string | null;
  gender?: AvatarGender;
  isDeceased?: boolean;
  seed?: string | number | null;
}): string {
  const url = opts.avatarUrl?.trim();
  if (url) return url;
  return buildMonogramAvatarDataUri(opts);
}

const AVATAR_SIZE_CLASSES = {
  sm: 'size-8 text-[11px]',
  md: 'size-10 text-xs',
  lg: 'size-12 text-sm',
} as const;

export function TreePersonAvatar({
  src,
  name,
  ho,
  ten,
  gender,
  isDeceased,
  seed,
  size = 'md',
  className,
}: {
  src?: string | null;
  name?: string | null;
  ho?: string | null;
  ten?: string | null;
  gender?: AvatarGender;
  isDeceased?: boolean;
  seed?: string | number | null;
  size?: keyof typeof AVATAR_SIZE_CLASSES;
  className?: string;
}) {
  const palette = getAvatarPalette({
    gender,
    isDeceased,
    seed: seed ?? name,
  });
  const initials = getVietnameseInitials(name, ho, ten);

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border font-semibold select-none',
        AVATAR_SIZE_CLASSES[size],
        className,
      )}
      style={{
        background: `linear-gradient(145deg, ${palette.bgFrom}, ${palette.bgTo})`,
        borderColor: palette.border,
        color: palette.text,
      }}
      aria-hidden="true"
    >
      {src?.trim() ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="size-full object-cover"
          loading="lazy"
        />
      ) : (
        <span style={{ fontFamily: 'Lora, Georgia, serif', letterSpacing: '0.03em' }}>
          {initials}
        </span>
      )}
    </div>
  );
}
