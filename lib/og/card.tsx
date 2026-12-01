import type { CSSProperties, ReactNode } from "react";
import { OG_SIZE, type BoardCard, type BrandCard, type Card, type HomeCard, type MethodCard, type MiniRow } from "./cards";
import { fit, textWidth, HEART, type Fit } from "./fit";
import { baselineOf, type OgFace } from "./fonts";
import { OG } from "./theme";

/**
 * The share cards' templates (lib/og/cards.ts says which page takes which). Pure layout: the route passes the card's
 * data and the fonts. Satori's rules: every box with more than one child is a flex box, there are no CSS variables, and
 * text is set in the faces lib/og/fonts.ts registers (Syne 700, Public Sans 400 and 600). Every piece of text is
 * measured first (lib/og/fit.ts) and drawn line by line at the size it was measured at; `overflow` collects anything
 * that did not fit at its smallest size, and the route reports it in X-Og-Fit.
 *
 * The look is the site's, component for component: the Sherpa masthead with the Virtual Goal swash under "Reddit",
 * the board cards with their solid Lucky Green and warm headers over washed rows, the stat tiles, the sentiment bar.
 * No gradient, no shadow, hard edges (15-empact-brand.md §8); green and the warm tone only where they mean loved and
 * hated (16-design-system.md); category colour only in its square.
 */

const W = OG_SIZE.width;
const H = OG_SIZE.height;
const PAD = 64;
const BAND = 104;
const FAMILY: Record<OgFace, { fontFamily: string; fontWeight: number }> = {
  display: { fontFamily: "Syne", fontWeight: 700 },
  body: { fontFamily: "Public Sans", fontWeight: 400 },
  label: { fontFamily: "Public Sans", fontWeight: 600 },
};

/** Collects every text that did not fit, so the route can say so. */
export class Overflow {
  readonly items: string[] = [];
  note(what: string, f: Fit) { if (!f.ok) this.items.push(what); return f; }
}

type Accents = Record<string, string>;

/** lucide's heart (lucide-react 1.28.0, ISC), filled: the ❤️ of "Reddit ❤️ Score". */
function Heart({ size, top }: { size: number; top: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ marginTop: top, flexShrink: 0 }}>
      <path
        d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"
        fill={OG.heart} stroke={OG.heart} strokeWidth={2.2} strokeLinejoin="round" />
    </svg>
  );
}

/** One measured line: its words, a coloured word where `accents` names it, the heart where the text has one. */
function Line({ text, face, size, lineHeight, color, tracking = 0, accents }: {
  text: string; face: OgFace; size: number; lineHeight: number; color: string; tracking?: number | undefined; accents?: Accents | undefined;
}) {
  const words = accents ? Object.keys(accents) : [];
  const split = new RegExp(`(${[`${HEART}️?`, ...words.map((w) => `\\b${w}\\b`)].join("|")})`, "u");
  const parts = text.split(split).filter((p) => p.length > 0);
  const heart = 0.86 * size;
  const heartTop = baselineOf(face, size, lineHeight) - 0.78 * size;
  return (
    <div style={{ display: "flex", whiteSpace: "pre", height: size * lineHeight, ...FAMILY[face], fontSize: size, lineHeight, letterSpacing: tracking * size, color }}>
      {parts.map((p, i) =>
        p.startsWith(HEART)
          ? <Heart key={i} size={heart} top={heartTop} />
          : <span key={i} style={accents?.[p] ? { color: accents[p] } : undefined}>{p}</span>)}
    </div>
  );
}

/** A measured block of lines. */
function Lines({ f, face, lineHeight, color, tracking, accents, style }: {
  f: Fit; face: OgFace; lineHeight: number; color: string; tracking?: number | undefined; accents?: Accents | undefined; style?: CSSProperties;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", ...style }}>
      {f.lines.map((l, i) => (
        <Line key={i} text={l} face={face} size={f.size} lineHeight={lineHeight} color={color} tracking={tracking} accents={accents} />
      ))}
    </div>
  );
}

/** The wordmark, as the masthead sets it: Syne Bold, "Reddit" over the Virtual Goal swash. */
function Wordmark({ size, color = OG.snow }: { size: number; color?: string }) {
  const lh = 1.05;
  const tracking = -0.02;
  const base = baselineOf("display", size, lh);
  const space = textWidth(" ", "display", size, tracking) / 1.03;
  return (
    <div style={{ display: "flex", ...FAMILY.display, fontSize: size, lineHeight: lh, letterSpacing: tracking * size, color }}>
      <div style={{ display: "flex", position: "relative" }}>
        {/* .swash::after: left/right -0.06em, 0.30em tall, its foot just under the baseline */}
        <div style={{ position: "absolute", left: -0.06 * size, right: -0.06 * size, top: base - 0.1 * size, height: 0.3 * size, background: OG.lime }} />
        <span>Reddit</span>
      </div>
      <span style={{ marginLeft: space }}>Brand Index</span>
    </div>
  );
}

function Frame({ children, background = OG.snow }: { children: ReactNode; background?: string }) {
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H, background, overflow: "hidden" }}>
      {children}
    </div>
  );
}

/** The masthead band every page carries, its wordmark centred. */
function Band() {
  return (
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: BAND, background: OG.sherpa, alignItems: "center", justifyContent: "center" }}>
      <Wordmark size={44} />
    </div>
  );
}

/** The small line over a title: what the page is, with its category's square where it has one. */
function Kicker({ text, hex, overflow, width }: { text: string; hex?: string | undefined; overflow: Overflow; width: number }) {
  const upper = text.toUpperCase();
  const room = width - (hex ? 34 : 0);
  const f = overflow.note(`kicker ${text}`, fit(upper, { face: "label", ladder: [22, 20, 18], maxWidth: room, maxLines: 2, tracking: 0.08, even: false }));
  return (
    <div style={{ display: "flex", alignItems: f.lines.length > 1 ? "flex-start" : "center" }}>
      {/* the category tile's shape: a square, never a pill (pills are sentiment) */}
      {hex ? <div style={{ display: "flex", width: 22, height: 22, borderRadius: 5, background: hex, marginRight: 12, flexShrink: 0, marginTop: f.lines.length > 1 ? (f.size * 1.2 - 22) / 2 : 0 }} /> : null}
      <Lines f={f} face="label" lineHeight={1.2} color={OG.sherpa} tracking={0.08} />
    </div>
  );
}

const TITLE_LADDER = [80, 76, 72, 68, 64, 60, 56, 52, 48, 44, 40] as const;
const TITLE_LH = 1.08;

/** A title in its column: as large as it fits in `maxLines` lines, never past the 316 px the column leaves it. */
export function titleFit(title: string, width: number, maxLines: number, ladder: readonly number[] = TITLE_LADDER): Fit {
  return fit(title, { face: "display", ladder, maxWidth: width, maxLines, maxHeight: 316, lineHeight: TITLE_LH, tracking: -0.01 });
}

/** A category card's title column. */
export const BOARD_TITLE = { width: 530, maxLines: 5 } as const;

/** A row of a mini board: rank, the brand (its category's square on the pooled board), its score in the board's ink. */
function MiniRows({ rows, tone, width, rowH, nameSize, scoreSize, overflow }: {
  rows: MiniRow[]; tone: "loved" | "hated"; width: number; rowH: number; nameSize: number; scoreSize: number; overflow: Overflow;
}) {
  const ink = tone === "loved" ? OG.lovedInk : OG.hatedInk;
  const wash = tone === "loved" ? OG.lovedWash : OG.hatedWash;
  const rankW = 44, scoreW = 76, padX = 22;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {rows.map((r, i) => {
        const square = r.hex ? 26 : 0;
        const nameW = width - padX * 2 - rankW - scoreW - square;
        let f = fit(r.name, { face: "label", ladder: [nameSize, nameSize - 2, nameSize - 4, nameSize - 6], maxWidth: nameW, maxLines: 1, even: false });
        if (!f.ok) f = fit(r.name, { face: "label", ladder: [nameSize - 4, nameSize - 6, nameSize - 8], maxWidth: nameW, maxLines: 2, maxHeight: rowH - 8, lineHeight: 1.1 });
        overflow.note(`board row ${r.name}`, f);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", height: rowH, background: wash, borderTop: `1px solid ${OG.rule}`, paddingLeft: padX, paddingRight: padX }}>
            <div style={{ display: "flex", width: rankW, ...FAMILY.label, fontSize: nameSize - 4, color: OG.sherpa }}>{String(r.rank)}</div>
            {r.hex ? <div style={{ display: "flex", width: 14, height: 14, borderRadius: 3, background: r.hex, marginRight: 12, flexShrink: 0 }} /> : null}
            <Lines f={f} face="label" lineHeight={f.lines.length > 1 ? 1.1 : 1.2} color={OG.ink} style={{ width: nameW }} />
            <div style={{ display: "flex", width: scoreW, justifyContent: "flex-end", ...FAMILY.display, fontSize: scoreSize, color: ink, lineHeight: 1 }}>{String(r.score)}</div>
          </div>
        );
      })}
    </div>
  );
}

/** A board card: the solid sentiment header strip, then its rows on the strip's wash. */
function MiniBoard({ title, tone, rows, width, headH, headSize, rowH, nameSize, scoreSize, overflow, open = false, empty }: {
  title: string; tone: "loved" | "hated"; rows: MiniRow[]; width: number; headH: number; headSize: number;
  rowH: number; nameSize: number; scoreSize: number; overflow: Overflow; open?: boolean;
  /** what an empty board says in its one row, as the page says it */
  empty?: string | undefined;
}) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", width, background: OG.paper, overflow: "hidden",
      border: `1px solid ${OG.rule}`, borderRadius: open ? "8px 8px 0 0" : 8,
      ...(open ? { borderBottom: "none" } : {}),
    }}>
      <div style={{ display: "flex", alignItems: "center", height: headH, paddingLeft: 22, background: tone === "loved" ? OG.lovedFill : OG.hatedFill, ...FAMILY.display, fontSize: headSize, color: OG.ink }}>
        {title}
      </div>
      {rows.length === 0 && empty ? (
        <div style={{ display: "flex", alignItems: "center", height: rowH, paddingLeft: 22, background: tone === "loved" ? OG.lovedWash : OG.hatedWash, borderTop: `1px solid ${OG.rule}`, ...FAMILY.body, fontSize: nameSize - 2, color: OG.sherpa }}>
          {empty}
        </div>
      ) : <MiniRows rows={rows} tone={tone} width={width - 2} rowH={rowH} nameSize={nameSize} scoreSize={scoreSize} overflow={overflow} />}
      {open ? <div style={{ display: "flex", flexGrow: 1, background: tone === "loved" ? OG.lovedWash : OG.hatedWash, borderTop: `1px solid ${OG.rule}` }} /> : null}
    </div>
  );
}

/** The homepage: the masthead over the two home boards, rising from the foot of the card as the page continues. */
function Home({ card, overflow }: { card: HomeCard; overflow: Overflow }) {
  const band = 352;
  const mark = overflow.note("wordmark", fit("Reddit Brand Index", { face: "display", ladder: [104, 100, 96, 92, 88], maxWidth: W - 2 * PAD, maxLines: 1, tracking: -0.02, even: false }));
  const line = overflow.note("home line", fit("An index of the most loved and hated brands on Reddit.", { face: "body", ladder: [30, 28, 26], maxWidth: W - 2 * PAD, maxLines: 1, even: false }));
  const boardW = (W - 2 * PAD - 32) / 2;
  return (
    <Frame>
      <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: band, background: OG.sherpa }} />
      <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: 0, top: 58, width: W, alignItems: "center" }}>
        <Wordmark size={mark.size} />
        <div style={{ display: "flex", height: 22 }} />
        <Lines f={line} face="body" lineHeight={1.3} color={OG.onDarkSoft} />
      </div>
      <div style={{ display: "flex", position: "absolute", left: PAD, top: 300, width: W - 2 * PAD, height: H - 300, justifyContent: "space-between" }}>
        <MiniBoard title="Most Loved" tone="loved" rows={card.loved} width={boardW} headH={66} headSize={32} rowH={58} nameSize={25} scoreSize={30} overflow={overflow} open />
        <MiniBoard title="Most Hated" tone="hated" rows={card.hated} width={boardW} headH={66} headSize={32} rowH={58} nameSize={25} scoreSize={30} overflow={overflow} open />
      </div>
    </Frame>
  );
}

/** The left column every inner page sets under the masthead: kicker, title, a line. */
function Lead({ kicker, hex, title, accents, line, width, ladder = TITLE_LADDER, maxLines = 4, overflow }: {
  kicker: string; hex?: string | undefined; title: string; accents?: Accents | undefined; line?: string | undefined; width: number;
  ladder?: readonly number[]; maxLines?: number; overflow: Overflow;
}) {
  const lh = TITLE_LH;
  const t = overflow.note(`title ${title}`, titleFit(title, width, maxLines, ladder));
  const l = line ? overflow.note(`line ${line}`, fit(line, { face: "body", ladder: [27, 26, 24, 22], maxWidth: width, maxLines: 2, even: false })) : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", width }}>
      <Kicker text={kicker} hex={hex} overflow={overflow} width={width} />
      <div style={{ display: "flex", height: 18 }} />
      <Lines f={t} face="display" lineHeight={lh} color={OG.ink} tracking={-0.01} accents={accents} />
      {l ? <Lines f={l} face="body" lineHeight={1.3} color={OG.sherpa} style={{ marginTop: 20 }} /> : null}
    </div>
  );
}

const n = (x: number) => x.toLocaleString("en-US");

/** A category: its title beside its two boards' top three, as the page opens on them. */
function Board({ card, overflow }: { card: BoardCard; overflow: Overflow }) {
  const leftW = BOARD_TITLE.width;
  const boardW = 490;
  // an unranked category says so once, in its boards
  const line = card.ranked ? `${n(card.ranked)} ranked from ${n(card.mentions)} real mentions` : undefined;
  // An unranked category keeps the page's furniture, as the insufficient-signal state does (09-design.md), and says
  // what the page says; a category of one brand has nobody at its hated end.
  const empty = card.ranked ? "No brand at this end yet" : "No scored brands in this category yet.";
  const boards = [
    { title: "Most Loved", tone: "loved" as const, rows: card.loved },
    { title: "Most Hated", tone: "hated" as const, rows: card.hated },
  ];
  return (
    <Frame>
      <Band />
      <div style={{ display: "flex", position: "absolute", left: PAD, top: BAND, width: leftW, height: H - BAND, alignItems: "center" }}>
        <Lead kicker="Category board" hex={card.hex} title={card.title} accents={{ Loved: OG.lovedInk, Hated: OG.hatedInk }} line={line} width={leftW} maxLines={BOARD_TITLE.maxLines} overflow={overflow} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", position: "absolute", right: PAD, top: BAND, width: boardW, height: H - BAND, justifyContent: "center" }}>
        {boards.map((b, i) => (
          <div key={b.tone} style={{ display: "flex", marginTop: i ? 20 : 0 }}>
            <MiniBoard title={b.title} tone={b.tone} rows={b.rows} width={boardW} headH={56} headSize={27} rowH={48} nameSize={23} scoreSize={27} overflow={overflow} empty={empty} />
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** A company: its name as its page sets it, the score tile and the rank tile beside it, the sentiment bar beneath. */
function Brand({ card, overflow }: { card: BrandCard; overflow: Overflow }) {
  const leftW = 560;
  const tileW = 440;
  const bandTop = BAND;
  const barY = 512;
  const total = Math.max(1, card.mentions);
  const pct = (x: number) => Math.round((x / total) * 100);
  const showBar = card.mentions > 0;
  const columnsH = (showBar ? barY : H) - bandTop;
  const kicker = card.category?.name ?? "Company";
  const line = `${n(card.mentions)} ${card.mentions === 1 ? "mention" : "mentions"} across ${n(card.subreddits)} ${card.subreddits === 1 ? "subreddit" : "subreddits"}`;
  const score = card.score !== null ? String(card.score) : "—";
  const scoreFit = overflow.note("score", fit(score, { face: "display", ladder: [150, 140, 128], maxWidth: tileW - 60 - 90, maxLines: 1, even: false }));
  const rankLabel = card.rank !== null && card.category ? `of ${n(card.boardSize)} in ${card.category.name}` : null;
  const rankNum = card.rank !== null ? n(card.rank) : "";
  const rankNumW = textWidth(rankNum, "display", 52) + 0.62 * 52 * 0.7 + 18;
  const rankFit = rankLabel ? overflow.note("rank", fit(rankLabel, { face: "label", ladder: [24, 22, 20, 18], maxWidth: tileW - 48 - rankNumW, maxLines: 2, even: false })) : null;
  const legend: { key: string; color: string; text: string; border?: boolean }[] = [
    { key: "pos", color: OG.lovedFill, text: `${pct(card.pos)}% positive` },
    { key: "neg", color: OG.hatedFill, text: `${pct(card.neg)}% negative` },
    { key: "neu", color: OG.neutral, text: `${pct(card.neu)}% neutral`, border: true },
  ];
  return (
    <Frame>
      <Band />
      <div style={{ display: "flex", position: "absolute", left: PAD, top: bandTop, width: leftW, height: columnsH, alignItems: "center" }}>
        <Lead
          kicker={kicker} hex={card.category?.hex} title={card.name} line={line} width={leftW} maxLines={3}
          ladder={[132, 124, 116, 108, 100, 92, 84, 76, ...TITLE_LADDER.slice(3)]} overflow={overflow} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", position: "absolute", right: PAD, top: bandTop, width: tileW, height: columnsH, justifyContent: "center" }}>
        {/* .stat-tile-hero */}
        <div style={{ display: "flex", flexDirection: "column", background: OG.sherpa, borderRadius: 8, padding: "24px 30px 26px" }}>
          <div style={{ display: "flex", alignItems: "flex-start" }}>
            <div style={{ display: "flex", ...FAMILY.display, fontSize: scoreFit.size, lineHeight: 1, color: OG.snow, letterSpacing: -0.01 * scoreFit.size }}>{score}</div>
            {card.score !== null
              ? <div style={{ display: "flex", ...FAMILY.body, fontSize: 32, lineHeight: 1, color: OG.snow, marginLeft: 12, marginTop: baselineOf("display", scoreFit.size, 1) - baselineOf("body", 32, 1) }}>/ 100</div>
              : null}
          </div>
          <Line text={card.score !== null ? "Reddit ❤️ Score" : "Reddit ❤️ Score: not scored yet"} face="label" size={26} lineHeight={1.3} color={OG.snow} />
        </div>
        {/* .stat-tile-rank */}
        {rankFit ? (
          <div style={{ display: "flex", alignItems: "center", marginTop: 16, background: OG.rankTile, border: `1px solid ${OG.rankBorder}`, borderRadius: 8, padding: "18px 24px", minHeight: 96 }}>
            <div style={{ display: "flex", alignItems: "flex-end", ...FAMILY.display, color: OG.ink, lineHeight: 1, marginRight: 18 }}>
              <span style={{ fontSize: 0.62 * 52, opacity: 0.75, marginBottom: 3 }}>#</span>
              <span style={{ fontSize: 52 }}>{rankNum}</span>
            </div>
            <Lines f={rankFit} face="label" lineHeight={1.2} color={OG.sherpa} />
          </div>
        ) : null}
      </div>
      {showBar ? (
        <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: PAD, top: barY, width: W - 2 * PAD }}>
          {/* .sentiment-bar: solid segments, widths over every collected mention, as the page draws them */}
          <div style={{ display: "flex", height: 26, borderRadius: 13, overflow: "hidden", border: `1px solid ${OG.rule}`, background: OG.paper }}>
            {card.pos > 0 ? <div style={{ display: "flex", width: `${(card.pos / total) * 100}%`, background: OG.lovedFill }} /> : null}
            {card.neg > 0 ? <div style={{ display: "flex", width: `${(card.neg / total) * 100}%`, background: OG.hatedFill }} /> : null}
            {card.neu > 0 ? <div style={{ display: "flex", width: `${(card.neu / total) * 100}%`, background: OG.neutral }} /> : null}
          </div>
          <div style={{ display: "flex", marginTop: 16 }}>
            {legend.map((g) => (
              <div key={g.key} style={{ display: "flex", alignItems: "center", marginRight: 34, ...FAMILY.label, fontSize: 24, color: OG.sherpa }}>
                <div style={{ display: "flex", width: 16, height: 16, borderRadius: 4, background: g.color, marginRight: 10, ...(g.border ? { border: `1px solid ${OG.rule}` } : {}) }} />
                <span>{g.text}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </Frame>
  );
}

/** /methodology/: its title beside the four numbers that define the score, in the stat-tile grammar. */
function Method({ card, overflow }: { card: MethodCard; overflow: Overflow }) {
  const leftW = 500;
  const gridW = 520, gap = 16;
  const tileW = (gridW - gap) / 2;
  return (
    <Frame>
      <Band />
      <div style={{ display: "flex", position: "absolute", left: PAD, top: BAND, width: leftW, height: H - BAND, alignItems: "center" }}>
        <Lead kicker="Methodology" title={card.title} line="What counts as a mention, and what the method gets wrong. Every constant published." width={leftW} overflow={overflow} />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", position: "absolute", right: PAD, top: BAND, width: gridW, height: H - BAND, alignContent: "center" }}>
        {card.tiles.map((t, i) => {
          const hero = i === 0;
          const label = overflow.note(`tile ${t.label}`, fit(t.label, { face: "label", ladder: [22, 21, 20, 19, 18], maxWidth: tileW - 48, maxLines: 3, even: false }));
          const value = overflow.note(`tile ${t.value}`, fit(t.value, { face: "display", ladder: [64, 60, 56, 52, 48], maxWidth: tileW - 48, maxLines: 1, tracking: -0.01, even: false }));
          return (
            <div key={t.value} style={{
              display: "flex", flexDirection: "column", justifyContent: "space-between", width: tileW, height: 176,
              marginRight: i % 2 === 0 ? gap : 0, marginTop: i >= 2 ? gap : 0, padding: "20px 24px 18px", borderRadius: 8,
              background: hero ? OG.sherpa : OG.paper, border: `1px solid ${hero ? OG.sherpa : OG.rule}`,
            }}>
              <div style={{ display: "flex", ...FAMILY.display, fontSize: value.size, lineHeight: 1, color: hero ? OG.snow : OG.ink, letterSpacing: -0.01 * value.size }}>{t.value}</div>
              <Lines f={label} face="label" lineHeight={1.25} color={hero ? OG.snow : OG.sherpa} />
            </div>
          );
        })}
      </div>
    </Frame>
  );
}

export function OgCard({ card, overflow }: { card: Card; overflow: Overflow }) {
  switch (card.kind) {
    case "home": return <Home card={card} overflow={overflow} />;
    case "board": return <Board card={card} overflow={overflow} />;
    case "brand": return <Brand card={card} overflow={overflow} />;
    case "methodology": return <Method card={card} overflow={overflow} />;
  }
}
