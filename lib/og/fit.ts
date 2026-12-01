import { faceMetrics, type OgFace } from "./fonts";

/**
 * Measures a card's text before it is drawn. Satori wraps text by itself and clips what runs past its box, so a long
 * title would lose its last words in a chat preview. Instead every title is measured here with the face's own advance
 * widths (lib/og/fonts.ts), set at the largest size on its ladder whose lines all fit, and drawn line by line, so what
 * was measured is exactly what is drawn. A card whose text does not fit even at its smallest size says so in its
 * X-Og-Fit header, and the share-card check fails it.
 */

/** "❤️" in "Reddit ❤️ Score" is drawn as a heart the size of a capital (lib/og/card.tsx), not as a font glyph. */
export const HEART = "❤";
const HEART_EM = 0.9;

/** Kerning and Satori's rounding are not in the advance widths: measure 3% wide so a line never touches its edge. */
const SLACK = 1.03;

/** The width of `text` at `size` px in `face`, with `tracking` (em) added after every character. */
export function textWidth(text: string, face: OgFace, size: number, tracking = 0): number {
  const m = faceMetrics(face);
  let em = 0;
  let chars = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code === 0xfe0f) continue;
    chars++;
    em += code === 0x2764 ? HEART_EM : (m.advance.get(code) ?? m.fallback) / m.unitsPerEm;
  }
  return (em * size + chars * tracking * size) * SLACK;
}

/** Greedy word wrap at one size: the lines, or null when one word alone is wider than the box. */
export function wrap(text: string, face: OgFace, size: number, maxWidth: number, tracking = 0): string[] | null {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, face, size, tracking) <= maxWidth) {
      line = next;
      continue;
    }
    if (!line || textWidth(word, face, size, tracking) > maxWidth) return null;
    lines.push(line);
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Evens the lines out: the narrowest box (down to 60% of the width) that keeps the same number of lines. */
function balance(text: string, face: OgFace, size: number, maxWidth: number, count: number, tracking: number): string[] {
  let best = wrap(text, face, size, maxWidth, tracking)!;
  for (let w = maxWidth - 8; w >= maxWidth * 0.6; w -= 8) {
    const lines = wrap(text, face, size, w, tracking);
    if (!lines || lines.length !== count) break;
    best = lines;
  }
  return best;
}

/** A break that reads badly: a line other than the last holding one short word ("On" over "Reddit: Loved & Hated"). */
function orphaned(lines: string[], face: OgFace, size: number, tracking: number): boolean {
  return lines.slice(0, -1).some((l, i) =>
    !l.includes(" ") && textWidth(l, face, size, tracking) < 0.45 * textWidth(lines[i + 1]!, face, size, tracking));
}

export interface Fit {
  size: number;
  lines: string[];
  /** false when even the smallest size needs more than `maxLines` lines: the card is flagged, never cut */
  ok: boolean;
}

export interface FitOptions {
  face: OgFace;
  /** sizes, largest first */
  ladder: readonly number[];
  maxWidth: number;
  maxLines: number;
  /** with `lineHeight`, the most the lines may take together */
  maxHeight?: number;
  lineHeight?: number;
  tracking?: number;
  /** balance the lines (titles); false keeps the greedy break (one-line labels) */
  even?: boolean;
}

/**
 * The largest size on `ladder` at which `text` fits in `maxLines` lines of `maxWidth` px (and `maxHeight`); a size
 * whose break strands a short word on a line of its own yields to the next one that does not.
 */
export function fit(text: string, opts: FitOptions): Fit {
  const tracking = opts.tracking ?? 0;
  const fits: Fit[] = [];
  for (const size of opts.ladder) {
    const lines = wrap(text, opts.face, size, opts.maxWidth, tracking);
    if (!lines || lines.length > opts.maxLines) continue;
    if (opts.maxHeight && lines.length * size * (opts.lineHeight ?? 1.1) > opts.maxHeight) continue;
    const set = opts.even === false ? lines : balance(text, opts.face, size, opts.maxWidth, lines.length, tracking);
    const chosen = [set, lines].find((l) => !orphaned(l, opts.face, size, tracking));
    if (chosen) return { size, lines: chosen, ok: true };
    fits.push({ size, lines: set, ok: true });
  }
  if (fits[0]) return fits[0];
  // A single word wider than the box at the smallest size (a long one-word brand name): break it between letters
  // rather than let Satori clip it. Only when even that needs too many lines is the card flagged.
  const size = opts.ladder[opts.ladder.length - 1]!;
  const lines = breakLetters(text, opts.face, size, opts.maxWidth, tracking);
  return { size, lines, ok: lines.length <= opts.maxLines };
}

function breakLetters(text: string, face: OgFace, size: number, maxWidth: number, tracking: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const joined = line ? `${line} ${word}` : word;
    if (textWidth(joined, face, size, tracking) <= maxWidth) { line = joined; continue; }
    if (line) { lines.push(line); line = ""; }
    for (const ch of word) {
      if (line && textWidth(line + ch, face, size, tracking) > maxWidth) { lines.push(line); line = ""; }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}
