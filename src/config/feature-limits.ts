/**
 * Feature configuration — Gia Phả 365 is 100% free & open-source with no paywall or tier caps.
 */

export type UserTier = 'free' | 'premium';

export interface CombinedViewLimits {
  maxLineages: number;
}

/** Unlimited lineages in combined view (no paywall or tier restrictions). */
export const UNLIMITED_LINEAGES = Number.MAX_SAFE_INTEGER;

/**
 * Get the maximum number of lineages allowed in combined view.
 * All features are 100% free and unlimited.
 */
export function getMaxCombinedLineages(tier?: UserTier): number {
  void tier;
  return UNLIMITED_LINEAGES;
}

/** Color palette for lineage differentiation in combined view (WCAG AA contrast) */
export const LINEAGE_COLORS: string[] = [
  '#3b82f6', // blue-500
  '#ef4444', // red-500
  '#22c55e', // green-500
  '#f59e0b', // amber-500
  '#8b5cf6', // violet-500
  '#06b6d4', // cyan-500
  '#ec4899', // pink-500
  '#14b8a6', // teal-500
  '#f97316', // orange-500
  '#6366f1', // indigo-500
];
