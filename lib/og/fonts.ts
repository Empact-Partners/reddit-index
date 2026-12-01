import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

/**
 * The share cards' fonts (the share cards, 1 December 2026): the site's own two faces, as static WOFF instances,
 * because Satori (next/og) reads TTF, OTF and WOFF but no WOFF2 and no variable font. scripts/fetch-fonts.mjs copies
 * them out of the same Fontsource packages as the site's WOFF2 files and pins their hashes in app/_fonts/MANIFEST.json,
 * so a card can never be set in a face the trade-dress gate has not seen (09-design.md bans Reddit Sans and anything
 * near it). next.config.ts traces the files into the card route.
 *
 * The same bytes give the cards their measurements: each face's advance widths are read here from its own cmap and
 * hmtx tables, so lib/og/fit.ts measures a title in exactly the font Satori draws it in. Nothing is generated, so
 * nothing can drift from the font.
 */

export type OgFace = "display" | "body" | "label";

const FILES: Record<OgFace, { file: string; name: "Syne" | "Public Sans"; weight: 400 | 600 | 700 }> = {
  /** titles, the wordmark and every number: Syne Bold, as the masthead, the company title and the stat tiles set them */
  display: { file: "Syne-Bold.woff", name: "Syne", weight: 700 },
  /** lines under a title, legends */
  body: { file: "PublicSans-Regular.woff", name: "Public Sans", weight: 400 },
  /** kickers, labels, brand names in a board row */
  label: { file: "PublicSans-SemiBold.woff", name: "Public Sans", weight: 600 },
};

const FONT_DIR = path.join(process.cwd(), "app", "_fonts");

const bytes = new Map<OgFace, Buffer>();
function read(face: OgFace): Buffer {
  let b = bytes.get(face);
  if (!b) {
    b = fs.readFileSync(path.join(FONT_DIR, FILES[face].file));
    bytes.set(face, b);
  }
  return b;
}

/** The three faces as Satori takes them. */
export function ogFonts() {
  return (Object.keys(FILES) as OgFace[]).map((face) => ({
    name: FILES[face].name,
    data: read(face),
    weight: FILES[face].weight,
    style: "normal" as const,
  }));
}

export interface FaceMetrics {
  unitsPerEm: number;
  /** advance width in font units, by code point */
  advance: Map<number, number>;
  /** the advance used for a character the face does not map (the width of "n") */
  fallback: number;
  /** hhea ascender and descender (descender negative), in font units: where a line's baseline sits */
  ascender: number;
  descender: number;
}

/** A WOFF 1.0 file's tables, each inflated when it was stored compressed. */
function woffTables(buf: Buffer): Record<string, Buffer> {
  if (buf.toString("latin1", 0, 4) !== "wOFF") throw new Error("not a WOFF 1.0 file");
  const n = buf.readUInt16BE(12);
  const out: Record<string, Buffer> = {};
  for (let i = 0; i < n; i++) {
    const o = 44 + i * 20;
    const tag = buf.toString("latin1", o, o + 4);
    const offset = buf.readUInt32BE(o + 4);
    const compLength = buf.readUInt32BE(o + 8);
    const origLength = buf.readUInt32BE(o + 12);
    const raw = buf.subarray(offset, offset + compLength);
    out[tag] = compLength < origLength ? zlib.inflateSync(raw) : raw;
  }
  return out;
}

/** Code point -> glyph id, from the Windows Unicode cmap (format 12 when present, else format 4). */
function cmap(t: Buffer): Map<number, number> {
  const count = t.readUInt16BE(2);
  let sub: number | null = null;
  let fmt = 0;
  for (let i = 0; i < count; i++) {
    const platform = t.readUInt16BE(4 + i * 8);
    const encoding = t.readUInt16BE(6 + i * 8);
    const offset = t.readUInt32BE(8 + i * 8);
    const format = t.readUInt16BE(offset);
    if (platform === 3 && encoding === 10 && format === 12) { sub = offset; fmt = 12; break; }
    if (platform === 3 && encoding === 1 && format === 4 && sub === null) { sub = offset; fmt = 4; }
  }
  if (sub === null) throw new Error("the font has no Windows Unicode cmap");
  const map = new Map<number, number>();
  if (fmt === 12) {
    const groups = t.readUInt32BE(sub + 12);
    for (let i = 0; i < groups; i++) {
      const g = sub + 16 + i * 12;
      const start = t.readUInt32BE(g), end = t.readUInt32BE(g + 4), glyph = t.readUInt32BE(g + 8);
      for (let c = start; c <= end; c++) map.set(c, glyph + c - start);
    }
    return map;
  }
  const segs = t.readUInt16BE(sub + 6) / 2;
  const ends = sub + 14, starts = ends + segs * 2 + 2, deltas = starts + segs * 2, ranges = deltas + segs * 2;
  for (let s = 0; s < segs; s++) {
    const end = t.readUInt16BE(ends + s * 2), start = t.readUInt16BE(starts + s * 2);
    const delta = t.readInt16BE(deltas + s * 2), range = t.readUInt16BE(ranges + s * 2);
    for (let c = start; c <= end && c !== 0xffff; c++) {
      let glyph: number;
      if (range === 0) glyph = (c + delta) & 0xffff;
      else {
        glyph = t.readUInt16BE(ranges + s * 2 + range + (c - start) * 2);
        if (glyph) glyph = (glyph + delta) & 0xffff;
      }
      if (glyph) map.set(c, glyph);
    }
  }
  return map;
}

const measured = new Map<OgFace, FaceMetrics>();

/** A face's advance widths, read once from the file the card draws with. */
export function faceMetrics(face: OgFace): FaceMetrics {
  const hit = measured.get(face);
  if (hit) return hit;
  const tables = woffTables(read(face));
  const t = (tag: string) => {
    const b = tables[tag];
    if (!b) throw new Error(`${FILES[face].file} has no ${tag} table`);
    return b;
  };
  const head = t("head"), hhea = t("hhea"), hmtx = t("hmtx");
  const unitsPerEm = head.readUInt16BE(18);
  const metrics = hhea.readUInt16BE(34);
  const glyphAdvance = (g: number) => hmtx.readUInt16BE(Math.min(g, metrics - 1) * 4);
  const advance = new Map<number, number>();
  for (const [code, glyph] of cmap(t("cmap"))) advance.set(code, glyphAdvance(glyph));
  const m: FaceMetrics = {
    unitsPerEm, advance, fallback: advance.get(0x6e) ?? unitsPerEm / 2,
    ascender: hhea.readInt16BE(4), descender: hhea.readInt16BE(6),
  };
  measured.set(face, m);
  return m;
}

/** Where the baseline sits, in px from the top of a line box `lineHeight` x `size` tall (the half-leading model). */
export function baselineOf(face: OgFace, size: number, lineHeight: number): number {
  const m = faceMetrics(face);
  const asc = (m.ascender / m.unitsPerEm) * size;
  const desc = (-m.descender / m.unitsPerEm) * size;
  return (lineHeight * size - (asc + desc)) / 2 + asc;
}

/** Whether the face draws a character (a card never asks Satori for a glyph its fonts do not have). */
export function faceHas(face: OgFace, ch: string): boolean {
  return faceMetrics(face).advance.has(ch.codePointAt(0)!);
}
