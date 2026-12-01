// @vitest-environment node
/**
 * The share cards (lib/og/): every template renders a 1200 x 630 PNG under 300 KB with all its text fitted, the file
 * names round-trip, every category's title fits its card, and every colour the cards paint is the site's own token and
 * keeps the trade-dress distance from Reddit's #FF4500 that scripts/gates/trade-dress.mjs holds the built CSS to.
 *
 * OG_SAMPLE=<json of {rows, cards}> OG_SHOTS=<dir> also renders that sample's cards into <dir> to be looked at.
 */
import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { describe, expect, it } from "vitest";
import { BOARD_TITLE, OgCard, Overflow, titleFit } from "@/lib/og/card";
import {
  boardCard, brandCard, cardAlt, cardFile, homeCard, METHOD_CARD, parseCardFile, type BrandFacts, type Card,
} from "@/lib/og/cards";
import { faceHas, ogFonts } from "@/lib/og/fonts";
import { OG, TOKENS } from "@/lib/og/theme";
import { CATEGORIES, type CategorySlug } from "@/lib/generated/categories";
import type { IndexRow } from "@/lib/data/types";
// @ts-expect-error -- plain ESM helper shared with the gates
import { hexToOklab, hexToOklch } from "@/scripts/color.mjs";

async function render(card: Card): Promise<{ png: Buffer; overflow: string[] }> {
  const overflow = new Overflow();
  const res = new ImageResponse(<OgCard card={card} overflow={overflow} />, { width: 1200, height: 630, fonts: ogFonts() });
  const png = Buffer.from(await res.arrayBuffer());
  return { png, overflow: overflow.items };
}

function pngSize(png: Buffer) {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

const row = (slug: string, name: string, cat: CategorySlug, score: number, mentions = 100): IndexRow =>
  ({ slug, name, categorySlug: cat, score, nOp: 50, mentions });

const ROWS: IndexRow[] = [
  row("espocrm", "EspoCRM", "crm", 83, 86), row("close", "Close", "crm", 79, 102), row("attio", "Attio", "crm", 77, 820),
  row("twenty", "Twenty", "crm", 77, 100), row("insightly", "Insightly", "crm", 21, 300), row("zoho-crm", "Zoho CRM", "crm", 38, 3150),
  row("salesforce", "Salesforce", "crm", 30, 9000), row("restic", "restic", "backup-storage", 92, 981),
  row("alibaba", "Alibaba Cloud Container Service for Kubernetes", "cloud-hosting", 12, 40),
];

const BRAND: BrandFacts = {
  slug: "hubspot", name: "HubSpot", primaryCategorySlug: "crm", pageScore: 53, boardRank: 22, boardSize: 80,
  totalMentions: 9134, subreddits: 758, pos: 2252, neg: 1921, neu: 4961,
};

describe("share cards", () => {
  it("names a card by its content and reads the name back", () => {
    const card = brandCard(BRAND);
    const file = cardFile(card);
    expect(file).toMatch(/^v1--brand--hubspot--[0-9a-f]{10}\.png$/);
    expect(parseCardFile(file)).toEqual({ kind: "brand", slug: "hubspot", hash: file.slice(-14, -4) });
    expect(cardFile(brandCard({ ...BRAND, pageScore: 54 }))).not.toBe(file);
    expect(parseCardFile(cardFile(METHOD_CARD))?.kind).toBe("methodology");
    expect(parseCardFile(cardFile(boardCard("crm", ROWS)))).toMatchObject({ kind: "board", slug: "crm" });
    for (const bad of ["v1--brand--HubSpot--0123456789.png", "v1--brand--a--b--0123456789.png", "v2--home--0123456789.png",
      "v1--home--0123456789.jpg", "../v1--home--0123456789.png", `v1--brand--${"a".repeat(121)}--0123456789.png`]) {
      expect(parseCardFile(bad)).toBeNull();
    }
  });

  it("describes each card in its alt text", () => {
    expect(cardAlt(brandCard(BRAND))).toBe(
      "HubSpot on Reddit: Reddit ❤️ Score 53/100, #22 of 80 in CRM, 9,134 mentions across 758 subreddits.");
    expect(cardAlt(boardCard("crm", ROWS))).toContain("Most Loved: EspoCRM 83, Close 79, Attio 77. Most Hated: Insightly 21");
  });

  it("renders every template at 1200 x 630, under 300 KB, with all its text fitted", async () => {
    const cards: Card[] = [
      homeCard(ROWS), boardCard("crm", ROWS), boardCard("cloud-hosting", ROWS), boardCard("vpn", ROWS), METHOD_CARD,
      brandCard(BRAND), brandCard({ ...BRAND, slug: "alibaba", name: "Alibaba Cloud Container Service for Kubernetes" }),
      brandCard({ ...BRAND, pageScore: null, boardRank: null, primaryCategorySlug: null }),
    ];
    for (const card of cards) {
      const { png, overflow } = await render(card);
      expect(pngSize(png), cardFile(card)).toEqual({ width: 1200, height: 630 });
      expect(png.length, cardFile(card)).toBeLessThan(300_000);
      expect(overflow, cardFile(card)).toEqual([]);
    }
  }, 60_000);

  it("fits every category's title on its card", () => {
    for (const c of CATEGORIES) {
      const card = boardCard(c.slug, []);
      const f = titleFit(card.title, BOARD_TITLE.width, BOARD_TITLE.maxLines);
      expect(f.ok, card.title).toBe(true);
      expect(f.size, card.title).toBeGreaterThanOrEqual(44);
    }
  });

  it("draws only characters its fonts carry", () => {
    for (const c of CATEGORIES) for (const ch of c.name) expect(faceHas("display", ch), `${c.name}: ${ch}`).toBe(true);
  });

  it("paints only the site's tokens, clear of Reddit's orange", () => {
    const css = fs.readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
    for (const [name, hex] of Object.entries(TOKENS)) {
      const m = new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`).exec(css);
      expect(m?.[1]?.toUpperCase(), `--${name}`).toBe(hex.toUpperCase());
    }
    const reddit = hexToOklab("#FF4500");
    for (const [name, value] of Object.entries(OG)) {
      if (!value.startsWith("#")) continue;
      const [L, C, Hue] = hexToOklch(value);
      const lab = hexToOklab(value);
      const dE = Math.hypot(lab[0] - reddit[0], lab[1] - reddit[1], lab[2] - reddit[2]);
      const warm = C >= 0.05 && Hue >= 10 && Hue <= 85;
      expect(dE, `${name} ${value} (L ${L.toFixed(2)})`).toBeGreaterThanOrEqual(warm ? 0.16 : 0.08);
    }
  });

  const sample = process.env.OG_SAMPLE, shots = process.env.OG_SHOTS;
  it.runIf(Boolean(sample && shots))("renders the sample's cards for a look", async () => {
    const data = JSON.parse(fs.readFileSync(sample!, "utf8")) as {
      rows: IndexRow[];
      cards: Array<Record<string, unknown>>;
    };
    fs.mkdirSync(shots!, { recursive: true });
    const cards: Card[] = [homeCard(data.rows), METHOD_CARD];
    for (const slug of ["crm", "note-taking", "itsm", "artist-booking", "sales-planning", "business-intelligence"] as CategorySlug[]) {
      cards.push(boardCard(slug, data.rows));
    }
    for (const r of data.cards) {
      cards.push(brandCard({
        slug: String(r.slug), name: String(r.name), primaryCategorySlug: (r.primary_category_slug ?? null) as CategorySlug | null,
        pageScore: r.page_score === null ? null : Number(r.page_score), boardRank: r.board_rank === null ? null : Number(r.board_rank),
        boardSize: Number(r.board_size), totalMentions: Number(r.total_mentions), subreddits: Number(r.subreddits),
        pos: Number(r.pos), neg: Number(r.neg), neu: Number(r.neu),
      }));
    }
    for (const card of cards) {
      const { png, overflow } = await render(card);
      fs.writeFileSync(path.join(shots!, cardFile(card)), png);
      console.log(cardFile(card), `${(png.length / 1000).toFixed(1)} KB`, overflow.length ? `OVERFLOW ${overflow.join("; ")}` : "");
    }
  }, 120_000);
});
