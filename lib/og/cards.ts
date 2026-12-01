import { createHash } from "node:crypto";
import { buildBoards } from "@/lib/data/boards";
import { splitScope, type BoardRow } from "@/lib/data/board-shapes";
import type { CompanyView, IndexRow } from "@/lib/data/types";
import { CATEGORY_BY_SLUG, type CategorySlug } from "@/lib/generated/categories";

/**
 * The share cards (1 December 2026; Vlad, comparing link previews: Empact Partners' card "looks amazing", and every
 * site we build should have one). Until then redditindex.com served no og:image at all, so Slack, LinkedIn, X and
 * WhatsApp showed a bare title. Now every page in the sitemap carries a 1200 x 630 PNG in the template of its kind,
 * and each card shows the page's own picture, drawn from the same rows the page renders and in the site's own
 * components (the site carries no illustration and no company's logo, by rule):
 *
 *   home         the masthead, its wordmark with the Virtual Goal swash, over the two home boards' top three
 *   board        a category: its title, Loved and Hated in their sentiment inks, beside its two boards' top three
 *   brand        a company: its name as its page sets it, the Reddit ❤️ Score tile, its rank, the sentiment bar
 *   methodology  the method's title beside its four defining numbers, in the stat-tile grammar
 *
 * A card's file name carries its content: `v1--brand--hubspot--3fa9c1d2e0.png`. The hash is taken over exactly what
 * the card draws, so a page whose numbers change names a new image the night the sweep re-renders it, and the route
 * caches each name for good (app/og/[file]/route.tsx). That is how a route handler, which revalidatePath cannot expire
 * (decision 0022), still never shows yesterday's score; and chat apps, which keep their own copy per URL, fetch the
 * new one. OG_VERSION changes when the artwork changes.
 */

export const OG_VERSION = "v1";
export const OG_SIZE = { width: 1200, height: 630 } as const;

/** One row of a mini board: its position on the board, the brand, its score, and on the pooled home board (where the
 *  site prints a Category column) its category's colour. */
export interface MiniRow { rank: number; name: string; score: number; hex?: string }

export interface HomeCard { kind: "home"; loved: MiniRow[]; hated: MiniRow[] }
export interface BoardCard {
  kind: "board";
  slug: CategorySlug;
  category: string;
  hex: string;
  title: string;
  ranked: number;
  mentions: number;
  loved: MiniRow[];
  hated: MiniRow[];
}
export interface BrandCard {
  kind: "brand";
  slug: string;
  name: string;
  category: { name: string; hex: string } | null;
  score: number | null;
  rank: number | null;
  boardSize: number;
  mentions: number;
  subreddits: number;
  pos: number;
  neg: number;
  neu: number;
}
export interface MethodCard {
  kind: "methodology";
  title: string;
  tiles: readonly { value: string; label: string }[];
}
export type Card = HomeCard | BoardCard | BrandCard | MethodCard;

/** Rows a mini board shows at each end: the home card's boards run the card's width and rise from its foot, so four;
 *  a category's sit beside its title, so three. */
const MINI = { home: 4, board: 3 } as const;

/** The homepage's og:title. The HTML <title> stays Vlad's ("Reddit Brand Index: Most Loved & Hated Brands On
 *  Reddit"); a share preview already prints the site name over the title, so the card's title does not repeat it. */
export const HOME_SHARE_TITLE = "Most Loved & Hated Brands On Reddit";
export const HOME_DESCRIPTION = "An index of the most loved and hated brands on Reddit.";

export const METHODOLOGY_TITLE = "How The Reddit ❤️ Score Is Measured";

/** A category page's title, as its own <title> and og:title set it (absolute: never the layout's suffix). */
export function categoryTitle(name: string): string {
  const long = `Most Loved & Hated ${name} On Reddit`;
  return long.length <= 60 ? long : `${name} On Reddit: Loved & Hated`;
}

/** A company page's title: the suffix drops progressively, never the company's own name (see app/[slug]/page.tsx). */
export function companyTitle(name: string): string {
  const full = `${name} On Reddit: Reviews & Reddit ❤️ Score`;
  if (full.length <= 60) return full;
  const short = `${name} On Reddit: Reddit ❤️ Score`;
  return short.length <= 60 ? short : `${name} On Reddit`;
}

function mini(rows: BoardRow[], count: number, pooled = false): { loved: MiniRow[]; hated: MiniRow[] } {
  const { loved, hated } = splitScope(rows);
  const take = (list: BoardRow[]) => list.slice(0, count).map((r, i) => ({
    rank: i + 1, name: r.brandName, score: r.score,
    ...(pooled && CATEGORY_BY_SLUG[r.categorySlug] ? { hex: CATEGORY_BY_SLUG[r.categorySlug].hex } : {}),
  }));
  return { loved: take(loved), hated: take(hated) };
}

export function homeCard(rows: IndexRow[]): HomeCard {
  return { kind: "home", ...mini(buildBoards(rows).all?.rows ?? [], MINI.home, true) };
}

export function boardCard(slug: CategorySlug, rows: IndexRow[]): BoardCard {
  const c = CATEGORY_BY_SLUG[slug];
  const board = buildBoards(rows)[slug]?.rows ?? [];
  return {
    kind: "board",
    slug,
    category: c.name,
    hex: c.hex,
    title: categoryTitle(c.name),
    ranked: board.length,
    mentions: board.reduce((a, r) => a + r.mentions, 0),
    ...mini(board, MINI.board),
  };
}

/** The fields a company card draws, from the page's own data or from the card route's one-row read. */
export interface BrandFacts {
  slug: string;
  name: string;
  primaryCategorySlug: CategorySlug | null;
  pageScore: number | null;
  boardRank: number | null;
  boardSize: number;
  totalMentions: number;
  subreddits: number;
  pos: number;
  neg: number;
  neu: number;
}

export function brandCard(f: BrandFacts): BrandCard {
  const c = f.primaryCategorySlug ? CATEGORY_BY_SLUG[f.primaryCategorySlug] : undefined;
  return {
    kind: "brand",
    slug: f.slug,
    name: f.name,
    category: c ? { name: c.name, hex: c.hex } : null,
    score: f.pageScore,
    // the rank tile shows only with a category to rank in, as on the page
    rank: c ? f.boardRank : null,
    boardSize: c ? f.boardSize : 0,
    mentions: f.totalMentions,
    subreddits: f.subreddits,
    pos: f.pos,
    neg: f.neg,
    neu: f.neu,
  };
}

export function brandFactsOf(company: CompanyView, boardRank: number | null, boardSize: number): BrandFacts {
  return {
    slug: company.slug,
    name: company.name,
    primaryCategorySlug: company.primaryCategorySlug,
    pageScore: company.pageScore,
    boardRank,
    boardSize,
    totalMentions: company.totalMentions,
    subreddits: company.subredditStats.length,
    pos: company.sentimentTotals.pos,
    neg: company.sentimentTotals.neg,
    neu: company.sentimentTotals.neu,
  };
}

/** The methodology's four defining numbers, each as /methodology/ states it ("The number"). */
export const METHOD_CARD: MethodCard = {
  kind: "methodology",
  title: METHODOLOGY_TITLE,
  tiles: [
    { value: "0–100", label: "Reddit ❤️ Score, one per company" },
    { value: "10th", label: "percentile of the posterior, not the mean" },
    { value: "10", label: "pseudo-observations in the prior" },
    { value: "1", label: "voice per Reddit account" },
  ],
};

export function cardHash(card: Card): string {
  return createHash("sha256").update(JSON.stringify([OG_VERSION, card])).digest("hex").slice(0, 10);
}

export function cardFile(card: Card): string {
  const h = cardHash(card);
  switch (card.kind) {
    case "home": return `${OG_VERSION}--home--${h}.png`;
    case "methodology": return `${OG_VERSION}--methodology--${h}.png`;
    case "board": return `${OG_VERSION}--board--${card.slug}--${h}.png`;
    case "brand": return `${OG_VERSION}--brand--${card.slug}--${h}.png`;
  }
}

/** The card's path on the site (Next resolves it against metadataBase). */
export function cardPath(card: Card): string {
  return `/og/${cardFile(card)}`;
}

export type CardRequest =
  | { kind: "home" | "methodology"; hash: string }
  | { kind: "board" | "brand"; slug: string; hash: string };

const SINGLE = new RegExp(`^${OG_VERSION}--(home|methodology)--([0-9a-f]{10})\\.png$`);
const PER_PAGE = new RegExp(`^${OG_VERSION}--(board|brand)--([a-z0-9]+(?:-[a-z0-9]+)*)--([0-9a-f]{10})\\.png$`);

/** What a card file name asks for; null for anything that is not one. */
export function parseCardFile(file: string): CardRequest | null {
  if (file.length > 200) return null;
  const one = SINGLE.exec(file);
  if (one) return { kind: one[1] as "home" | "methodology", hash: one[2]! };
  const page = PER_PAGE.exec(file);
  if (!page || page[2]!.length > 120) return null;
  return { kind: page[1] as "board" | "brand", slug: page[2]!, hash: page[3]! };
}

const n = (x: number) => x.toLocaleString("en-US");
const listed = (rows: MiniRow[]) => rows.map((r) => `${r.name} ${r.score}`).join(", ");

/** The card's alt text: what it shows, in words. */
export function cardAlt(card: Card): string {
  switch (card.kind) {
    case "home":
      return `Reddit Brand Index. Most Loved: ${listed(card.loved)}. Most Hated: ${listed(card.hated)}.`;
    case "board":
      return card.ranked
        ? `${card.title}. ${card.ranked} ranked. Most Loved: ${listed(card.loved)}`
          + (card.hated.length ? `. Most Hated: ${listed(card.hated)}.` : ".")
        : `${card.title}. No company is ranked in ${card.category} yet.`;
    case "brand": {
      const parts = [
        card.score !== null ? `Reddit ❤️ Score ${card.score}/100` : "not scored yet",
        ...(card.rank !== null && card.category ? [`#${card.rank} of ${card.boardSize} in ${card.category.name}`] : []),
        `${n(card.mentions)} mentions across ${n(card.subreddits)} subreddits`,
      ];
      return `${card.name} on Reddit: ${parts.join(", ")}.`;
    }
    case "methodology":
      return `${card.title}: ${card.tiles.map((t) => `${t.value} ${t.label}`).join("; ")}.`;
  }
}
