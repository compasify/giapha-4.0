/**
 * Vietnamese kinship term lookup table supporting Bắc / Trung / Nam regional dialects.
 *
 * Terms are keyed by: generation_diff (positive = older generation),
 * side (paternal/maternal/direct), gender of the relative, and regional dialect.
 *
 * Birth order (anh/chị vs em, bác vs chú/cô/dì) is resolved at runtime by comparing
 * birth_year or generation_number.
 */

export type KinshipSide = 'paternal' | 'maternal' | 'direct';
export type Gender = 'M' | 'F';
export type KinshipRegion = 'bac' | 'trung' | 'nam';

export const KINSHIP_REGIONS: ReadonlyArray<{
  id: KinshipRegion;
  label: string;
  description: string;
}> = [
  { id: 'bac', label: 'Miền Bắc', description: 'Bố/Mẹ, Bác/Chú/Cô/Dì, Cụ/Kỵ' },
  { id: 'trung', label: 'Miền Trung', description: 'Ba/Mạ, Bác/Chú/O/Dì, Ông Cố/Ông Sơ' },
  { id: 'nam', label: 'Miền Nam', description: 'Ba/Má, Bác/Chú/Cô/Dì, Ông Cố/Ông Sơ' },
];

interface KinshipKey {
  genDiff: number;
  side: KinshipSide;
  gender: Gender;
  isOlder?: boolean;
}

function key(k: KinshipKey): string {
  const older = k.isOlder !== undefined ? (k.isOlder ? 'older' : 'younger') : '*';
  return `${k.genDiff}:${k.side}:${k.gender}:${older}`;
}

// Base terms (Miền Bắc — default for backward compatibility)
// genDiff = generation of B relative to A
// positive = B is older generation (ancestor direction)
// negative = B is younger generation (descendant direction)
// 0 = same generation
const TERMS = new Map<string, string>();

// ── Direct line (parent/child/grandparent/grandchild) ──────────────────────
TERMS.set(key({ genDiff: 1, side: 'direct', gender: 'M', isOlder: undefined }), 'Cha');
TERMS.set(key({ genDiff: 1, side: 'direct', gender: 'F', isOlder: undefined }), 'Mẹ');

// +2 = grandparent
TERMS.set(key({ genDiff: 2, side: 'paternal', gender: 'M' }), 'Ông nội');
TERMS.set(key({ genDiff: 2, side: 'paternal', gender: 'F' }), 'Bà nội');
TERMS.set(key({ genDiff: 2, side: 'maternal', gender: 'M' }), 'Ông ngoại');
TERMS.set(key({ genDiff: 2, side: 'maternal', gender: 'F' }), 'Bà ngoại');

// +3 = great-grandparent
TERMS.set(key({ genDiff: 3, side: 'paternal', gender: 'M' }), 'Cụ ông nội');
TERMS.set(key({ genDiff: 3, side: 'paternal', gender: 'F' }), 'Cụ bà nội');
TERMS.set(key({ genDiff: 3, side: 'maternal', gender: 'M' }), 'Cụ ông ngoại');
TERMS.set(key({ genDiff: 3, side: 'maternal', gender: 'F' }), 'Cụ bà ngoại');

// +4 = great-great-grandparent (kỵ)
TERMS.set(key({ genDiff: 4, side: 'paternal', gender: 'M' }), 'Kỵ ông nội');
TERMS.set(key({ genDiff: 4, side: 'paternal', gender: 'F' }), 'Kỵ bà nội');
TERMS.set(key({ genDiff: 4, side: 'maternal', gender: 'M' }), 'Kỵ ông ngoại');
TERMS.set(key({ genDiff: 4, side: 'maternal', gender: 'F' }), 'Kỵ bà ngoại');

// +5 (tổ)
TERMS.set(key({ genDiff: 5, side: 'paternal', gender: 'M' }), 'Ông Sơ nội');
TERMS.set(key({ genDiff: 5, side: 'paternal', gender: 'F' }), 'Bà Sơ nội');
TERMS.set(key({ genDiff: 5, side: 'maternal', gender: 'M' }), 'Ông Sơ ngoại');
TERMS.set(key({ genDiff: 5, side: 'maternal', gender: 'F' }), 'Bà Sơ ngoại');

// -1 = child
TERMS.set(key({ genDiff: -1, side: 'direct', gender: 'M' }), 'Con trai');
TERMS.set(key({ genDiff: -1, side: 'direct', gender: 'F' }), 'Con gái');

// -2 = grandchild
TERMS.set(key({ genDiff: -2, side: 'direct', gender: 'M' }), 'Cháu trai');
TERMS.set(key({ genDiff: -2, side: 'direct', gender: 'F' }), 'Cháu gái');

// -3 = great-grandchild
TERMS.set(key({ genDiff: -3, side: 'direct', gender: 'M' }), 'Chắt trai');
TERMS.set(key({ genDiff: -3, side: 'direct', gender: 'F' }), 'Chắt gái');

// -4 = great-great-grandchild
TERMS.set(key({ genDiff: -4, side: 'direct', gender: 'M' }), 'Chút trai');
TERMS.set(key({ genDiff: -4, side: 'direct', gender: 'F' }), 'Chút gái');

// -5
TERMS.set(key({ genDiff: -5, side: 'direct', gender: 'M' }), 'Chít trai');
TERMS.set(key({ genDiff: -5, side: 'direct', gender: 'F' }), 'Chít gái');

// ── Same generation (siblings/cousins) ─────────────────────────────────────
TERMS.set(key({ genDiff: 0, side: 'direct', gender: 'M', isOlder: true }), 'Anh');
TERMS.set(key({ genDiff: 0, side: 'direct', gender: 'F', isOlder: true }), 'Chị');
TERMS.set(key({ genDiff: 0, side: 'direct', gender: 'M', isOlder: false }), 'Em trai');
TERMS.set(key({ genDiff: 0, side: 'direct', gender: 'F', isOlder: false }), 'Em gái');

// cousins (paternal)
TERMS.set(key({ genDiff: 0, side: 'paternal', gender: 'M', isOlder: true }), 'Anh họ (nội)');
TERMS.set(key({ genDiff: 0, side: 'paternal', gender: 'F', isOlder: true }), 'Chị họ (nội)');
TERMS.set(key({ genDiff: 0, side: 'paternal', gender: 'M', isOlder: false }), 'Em họ trai (nội)');
TERMS.set(key({ genDiff: 0, side: 'paternal', gender: 'F', isOlder: false }), 'Em họ gái (nội)');

// cousins (maternal)
TERMS.set(key({ genDiff: 0, side: 'maternal', gender: 'M', isOlder: true }), 'Anh họ (ngoại)');
TERMS.set(key({ genDiff: 0, side: 'maternal', gender: 'F', isOlder: true }), 'Chị họ (ngoại)');
TERMS.set(key({ genDiff: 0, side: 'maternal', gender: 'M', isOlder: false }), 'Em họ trai (ngoại)');
TERMS.set(key({ genDiff: 0, side: 'maternal', gender: 'F', isOlder: false }), 'Em họ gái (ngoại)');

// ── Paternal uncles/aunts (+1 gen, collateral) ─────────────────────────────
TERMS.set(key({ genDiff: 1, side: 'paternal', gender: 'M', isOlder: true }), 'Bác trai');
TERMS.set(key({ genDiff: 1, side: 'paternal', gender: 'M', isOlder: false }), 'Chú');
TERMS.set(key({ genDiff: 1, side: 'paternal', gender: 'F', isOlder: true }), 'Bác gái');
TERMS.set(key({ genDiff: 1, side: 'paternal', gender: 'F', isOlder: false }), 'Cô');

// ── Maternal uncles/aunts (+1 gen, collateral) ─────────────────────────────
TERMS.set(key({ genDiff: 1, side: 'maternal', gender: 'M', isOlder: true }), 'Cậu');
TERMS.set(key({ genDiff: 1, side: 'maternal', gender: 'M', isOlder: false }), 'Cậu');
TERMS.set(key({ genDiff: 1, side: 'maternal', gender: 'F', isOlder: true }), 'Bác gái');
TERMS.set(key({ genDiff: 1, side: 'maternal', gender: 'F', isOlder: false }), 'Dì');

// ── Nephew/niece (-1 gen, collateral) ──────────────────────────────────────
TERMS.set(key({ genDiff: -1, side: 'paternal', gender: 'M' }), 'Cháu trai');
TERMS.set(key({ genDiff: -1, side: 'paternal', gender: 'F' }), 'Cháu gái');
TERMS.set(key({ genDiff: -1, side: 'maternal', gender: 'M' }), 'Cháu trai');
TERMS.set(key({ genDiff: -1, side: 'maternal', gender: 'F' }), 'Cháu gái');

// ── Spouse ─────────────────────────────────────────────────────────────────
TERMS.set('spouse:M', 'Chồng');
TERMS.set('spouse:F', 'Vợ');

// ── Regional Dialect Overrides (Miền Trung & Miền Nam) ─────────────────────

const REGIONAL_TERM_OVERRIDES: Record<Exclude<KinshipRegion, 'bac'>, Map<string, string>> = {
  trung: new Map<string, string>([
    // Parents
    [key({ genDiff: 1, side: 'direct', gender: 'M' }), 'Ba'],
    [key({ genDiff: 1, side: 'direct', gender: 'F' }), 'Mạ'],
    // Great-grandparents (+3 = Ông/Bà Cố, +4 = Ông/Bà Sơ)
    [key({ genDiff: 3, side: 'paternal', gender: 'M' }), 'Ông cố nội'],
    [key({ genDiff: 3, side: 'paternal', gender: 'F' }), 'Bà cố nội'],
    [key({ genDiff: 3, side: 'maternal', gender: 'M' }), 'Ông cố ngoại'],
    [key({ genDiff: 3, side: 'maternal', gender: 'F' }), 'Bà cố ngoại'],
    [key({ genDiff: 4, side: 'paternal', gender: 'M' }), 'Ông sơ nội'],
    [key({ genDiff: 4, side: 'paternal', gender: 'F' }), 'Bà sơ nội'],
    [key({ genDiff: 4, side: 'maternal', gender: 'M' }), 'Ông sơ ngoại'],
    [key({ genDiff: 4, side: 'maternal', gender: 'F' }), 'Bà sơ ngoại'],
    // Paternal aunt (older & younger) → O
    [key({ genDiff: 1, side: 'paternal', gender: 'F', isOlder: true }), 'O'],
    [key({ genDiff: 1, side: 'paternal', gender: 'F', isOlder: false }), 'O'],
    // Maternal aunt (older & younger) → Dì
    [key({ genDiff: 1, side: 'maternal', gender: 'F', isOlder: true }), 'Dì'],
    [key({ genDiff: 1, side: 'maternal', gender: 'F', isOlder: false }), 'Dì'],
  ]),
  nam: new Map<string, string>([
    // Parents
    [key({ genDiff: 1, side: 'direct', gender: 'M' }), 'Ba'],
    [key({ genDiff: 1, side: 'direct', gender: 'F' }), 'Má'],
    // Great-grandparents (+3 = Ông/Bà Cố, +4 = Ông/Bà Sơ)
    [key({ genDiff: 3, side: 'paternal', gender: 'M' }), 'Ông cố nội'],
    [key({ genDiff: 3, side: 'paternal', gender: 'F' }), 'Bà cố nội'],
    [key({ genDiff: 3, side: 'maternal', gender: 'M' }), 'Ông cố ngoại'],
    [key({ genDiff: 3, side: 'maternal', gender: 'F' }), 'Bà cố ngoại'],
    [key({ genDiff: 4, side: 'paternal', gender: 'M' }), 'Ông sơ nội'],
    [key({ genDiff: 4, side: 'paternal', gender: 'F' }), 'Bà sơ nội'],
    [key({ genDiff: 4, side: 'maternal', gender: 'M' }), 'Ông sơ ngoại'],
    [key({ genDiff: 4, side: 'maternal', gender: 'F' }), 'Bà sơ ngoại'],
    // Paternal aunt (older & younger) → Cô
    [key({ genDiff: 1, side: 'paternal', gender: 'F', isOlder: true }), 'Cô'],
    [key({ genDiff: 1, side: 'paternal', gender: 'F', isOlder: false }), 'Cô'],
    // Maternal aunt (older & younger) → Dì
    [key({ genDiff: 1, side: 'maternal', gender: 'F', isOlder: true }), 'Dì'],
    [key({ genDiff: 1, side: 'maternal', gender: 'F', isOlder: false }), 'Dì'],
  ]),
};

// ── In-law term mapping ────────────────────────────────────────────────────

const IN_LAW_TERMS = new Map<string, string>();

// Child's spouse (con dâu / con rể)
IN_LAW_TERMS.set('Con trai:F', 'Con dâu');
IN_LAW_TERMS.set('Con gái:M', 'Con rể');

// Grandchild's spouse (cháu dâu / cháu rể)
IN_LAW_TERMS.set('Cháu trai:F', 'Cháu dâu');
IN_LAW_TERMS.set('Cháu gái:M', 'Cháu rể');

// Great-grandchild's spouse
IN_LAW_TERMS.set('Chắt trai:F', 'Chắt dâu');
IN_LAW_TERMS.set('Chắt gái:M', 'Chắt rể');

// Sibling's spouse (anh/chị/em dâu/rể)
IN_LAW_TERMS.set('Anh:F', 'Chị dâu');
IN_LAW_TERMS.set('Chị:M', 'Anh rể');
IN_LAW_TERMS.set('Em trai:F', 'Em dâu');
IN_LAW_TERMS.set('Em gái:M', 'Em rể');

// Cousin's spouse
IN_LAW_TERMS.set('Anh họ (nội):F', 'Chị dâu họ (nội)');
IN_LAW_TERMS.set('Chị họ (nội):M', 'Anh rể họ (nội)');
IN_LAW_TERMS.set('Em họ trai (nội):F', 'Em dâu họ (nội)');
IN_LAW_TERMS.set('Em họ gái (nội):M', 'Em rể họ (nội)');
IN_LAW_TERMS.set('Anh họ (ngoại):F', 'Chị dâu họ (ngoại)');
IN_LAW_TERMS.set('Chị họ (ngoại):M', 'Anh rể họ (ngoại)');
IN_LAW_TERMS.set('Em họ trai (ngoại):F', 'Em dâu họ (ngoại)');
IN_LAW_TERMS.set('Em họ gái (ngoại):M', 'Em rể họ (ngoại)');

// Paternal uncle/aunt's spouse (thím, dượng, bác dâu)
IN_LAW_TERMS.set('Chú:F', 'Thím');
IN_LAW_TERMS.set('Cô:M', 'Dượng');
IN_LAW_TERMS.set('O:M', 'Dượng');
IN_LAW_TERMS.set('Bác trai:F', 'Bác dâu');
IN_LAW_TERMS.set('Bác gái:M', 'Bác rể');

// Maternal uncle/aunt's spouse (mợ, dượng)
IN_LAW_TERMS.set('Cậu:F', 'Mợ');
IN_LAW_TERMS.set('Dì:M', 'Dượng');

// ── Spouse's relative term mapping ──────────────────────────────────────────

const SPOUSE_RELATIVE_TERMS = new Map<string, string>();

// Spouse's parent (bố/mẹ/ba/má/mạ vợ/chồng)
SPOUSE_RELATIVE_TERMS.set('Cha:F', 'Bố vợ');
SPOUSE_RELATIVE_TERMS.set('Cha:M', 'Bố chồng');
SPOUSE_RELATIVE_TERMS.set('Mẹ:F', 'Mẹ vợ');
SPOUSE_RELATIVE_TERMS.set('Mẹ:M', 'Mẹ chồng');
SPOUSE_RELATIVE_TERMS.set('Ba:F', 'Ba vợ');
SPOUSE_RELATIVE_TERMS.set('Ba:M', 'Ba chồng');
SPOUSE_RELATIVE_TERMS.set('Má:F', 'Má vợ');
SPOUSE_RELATIVE_TERMS.set('Má:M', 'Má chồng');
SPOUSE_RELATIVE_TERMS.set('Mạ:F', 'Mạ vợ');
SPOUSE_RELATIVE_TERMS.set('Mạ:M', 'Mạ chồng');

// Spouse's sibling
SPOUSE_RELATIVE_TERMS.set('Anh:F', 'Anh vợ');
SPOUSE_RELATIVE_TERMS.set('Anh:M', 'Anh chồng');
SPOUSE_RELATIVE_TERMS.set('Chị:F', 'Chị vợ');
SPOUSE_RELATIVE_TERMS.set('Chị:M', 'Chị chồng');
SPOUSE_RELATIVE_TERMS.set('Em trai:F', 'Em vợ');
SPOUSE_RELATIVE_TERMS.set('Em trai:M', 'Em chồng');
SPOUSE_RELATIVE_TERMS.set('Em gái:F', 'Em vợ');
SPOUSE_RELATIVE_TERMS.set('Em gái:M', 'Em chồng');

// Spouse's grandparent
SPOUSE_RELATIVE_TERMS.set('Ông nội:F', 'Ông nội vợ');
SPOUSE_RELATIVE_TERMS.set('Ông nội:M', 'Ông nội chồng');
SPOUSE_RELATIVE_TERMS.set('Bà nội:F', 'Bà nội vợ');
SPOUSE_RELATIVE_TERMS.set('Bà nội:M', 'Bà nội chồng');
SPOUSE_RELATIVE_TERMS.set('Ông ngoại:F', 'Ông ngoại vợ');
SPOUSE_RELATIVE_TERMS.set('Ông ngoại:M', 'Ông ngoại chồng');
SPOUSE_RELATIVE_TERMS.set('Bà ngoại:F', 'Bà ngoại vợ');
SPOUSE_RELATIVE_TERMS.set('Bà ngoại:M', 'Bà ngoại chồng');

function getTermForRegion(k: KinshipKey, region: KinshipRegion): string | undefined {
  const mapKey = key(k);
  if (region !== 'bac') {
    const regional = REGIONAL_TERM_OVERRIDES[region].get(mapKey);
    if (regional) return regional;
  }
  return TERMS.get(mapKey);
}

/**
 * Look up Vietnamese kinship term with optional regional dialect (`bac` | `trung` | `nam`).
 * Returns the term string or null if no match found.
 */
export function lookupKinshipTerm(
  genDiff: number,
  side: KinshipSide,
  gender: Gender,
  isOlder?: boolean,
  region: KinshipRegion = 'bac',
): string | null {
  // Try exact match with isOlder
  if (isOlder !== undefined) {
    const exact = getTermForRegion({ genDiff, side, gender, isOlder }, region);
    if (exact) return exact;
  }

  // Try without isOlder (wildcard)
  const wildcard = getTermForRegion({ genDiff, side, gender }, region);
  if (wildcard) return wildcard;

  // Fallback: try direct side for collateral relationships
  if (side !== 'direct') {
    const direct = getTermForRegion({ genDiff, side: 'direct', gender, isOlder }, region);
    if (direct) return direct;
    const directWild = getTermForRegion({ genDiff, side: 'direct', gender }, region);
    if (directWild) return directWild;
  }

  // Generic fallback for deep generations
  if (genDiff > 5) return `Tổ tiên ${genDiff} đời`;
  if (genDiff < -5) return `Hậu duệ ${Math.abs(genDiff)} đời`;

  return null;
}

export function lookupSpouseTerm(gender: Gender): string {
  return TERMS.get(`spouse:${gender}`) ?? 'Vợ/Chồng';
}

/**
 * Look up in-law term when BFS path ends with a spouse edge.
 */
export function lookupInLawTerm(
  bloodRelativeTerm: string,
  targetGender: Gender,
  region: KinshipRegion = 'bac',
): string {
  // In Miền Nam & Miền Trung, wife of father's older brother (Bác trai) is often called "Bác gái"
  if (region !== 'bac' && bloodRelativeTerm === 'Bác trai' && targetGender === 'F') {
    return 'Bác gái';
  }

  const inLaw = IN_LAW_TERMS.get(`${bloodRelativeTerm}:${targetGender}`);
  if (inLaw) return inLaw;

  // Generic fallback: "Vợ/Chồng [bloodTerm]"
  const spouseWord = targetGender === 'F' ? 'Vợ' : 'Chồng';
  return `${spouseWord} ${bloodRelativeTerm.charAt(0).toLowerCase()}${bloodRelativeTerm.slice(1)}`;
}

/**
 * Look up term for a blood relative of A's spouse (path starts with spouse edge).
 */
export function lookupSpouseRelativeTerm(
  relativeTermToSpouse: string,
  spouseGender: Gender,
): string {
  const term = SPOUSE_RELATIVE_TERMS.get(`${relativeTermToSpouse}:${spouseGender}`);
  if (term) return term;

  // Generic fallback
  const spouseWord = spouseGender === 'F' ? 'vợ' : 'chồng';
  return `${relativeTermToSpouse} ${spouseWord}`;
}
