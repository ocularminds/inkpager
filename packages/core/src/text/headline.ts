import { HEADLINE_MAX } from '../model/common.js';

/** Collapse whitespace and strip control chars. */
export function cleanText(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Fit text into a pager headline (≤ max chars). Cuts on a word boundary when
 * possible and appends an ellipsis. Never returns an empty string.
 */
export function toHeadline(input: string, max = HEADLINE_MAX): string {
  const s = cleanText(input);
  if (!s) return '(no text)';
  const chars = Array.from(s); // count code points, not UTF-16 units
  if (chars.length <= max) return s;
  const hard = chars.slice(0, max - 1).join('');
  const lastSpace = hard.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(max * 0.6) ? hard.slice(0, lastSpace) : hard;
  return cut.replace(/[\s,;:.\-–—]+$/u, '') + '…';
}

export function clampPriority(n: unknown, fallback: 1 | 2 | 3 | 4 | 5 = 3): 1 | 2 | 3 | 4 | 5 {
  if (n === null || n === undefined || n === "") return fallback;
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(5, Math.max(1, Math.round(v))) as 1 | 2 | 3 | 4 | 5;
}
