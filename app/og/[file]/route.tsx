import { ImageResponse } from "next/og";
import { getCompanyCard, getIndex } from "@/lib/data/site-db";
import { CATEGORY_BY_SLUG, type CategorySlug } from "@/lib/generated/categories";
import {
  boardCard, brandCard, cardFile, homeCard, METHOD_CARD, OG_SIZE, parseCardFile, type Card, type CardRequest,
} from "@/lib/og/cards";
import { OgCard, Overflow } from "@/lib/og/card";
import { ogFonts } from "@/lib/og/fonts";

/**
 * A page's share card (lib/og/cards.ts says what each kind shows, lib/og/card.tsx lays it out), a 1200 x 630 PNG.
 *
 * Rendered the first time its name is asked for and cached from then on, like a company page: the name carries a hash
 * of everything the card draws, so a cached card can never be out of date for the name it answers, and a page whose
 * numbers changed asks for a new name. Never a timer (scripts/gates/bounded-reads.mjs).
 *
 * What a render reads: a company card one row of site.brand_stats (its numbers, never its cards: getCompanyCard); the
 * home and category cards the index rows every board page already reads, remembered per process under their hash.
 * A name whose hash is not the card's current one (a link shared before the night's refresh, or a made-up name) is
 * redirected to the current card, so a made-up name costs one short read and never a render.
 */

export const dynamic = "force-static";
export const dynamicParams = true;
export const revalidate = false;

/** The methodology card is fixed text: built with the site. Every other card is rendered when first asked for. */
export function generateStaticParams() {
  return [{ file: cardFile(METHOD_CARD) }];
}

function isCategory(slug: string): slug is CategorySlug {
  return Object.prototype.hasOwnProperty.call(CATEGORY_BY_SLUG, slug);
}

async function current(req: CardRequest): Promise<Card | null> {
  switch (req.kind) {
    case "methodology": return METHOD_CARD;
    case "home": return homeCard((await getIndex()).rows);
    case "board": return isCategory(req.slug) ? boardCard(req.slug, (await getIndex()).rows) : null;
    case "brand": {
      if (isCategory(req.slug)) return null;
      const facts = await getCompanyCard(req.slug);
      return facts ? brandCard(facts) : null;
    }
  }
}

const notFound = () => new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const req = parseCardFile(file);
  if (!req) return notFound();
  const card = await current(req);
  if (!card) return notFound();
  const name = cardFile(card);
  if (name !== file) return new Response(null, { status: 307, headers: { Location: `/og/${name}` } });

  // The templates measure their text as Satori lays them out, so the verdict is known once the PNG is drawn.
  const overflow = new Overflow();
  const png = await new ImageResponse(<OgCard card={card} overflow={overflow} />, { ...OG_SIZE, fonts: ogFonts() }).arrayBuffer();
  const fitted = overflow.items.length === 0;
  if (!fitted) console.warn(`[og] ${file}: did not fit at the smallest size: ${overflow.items.join("; ")}`);
  return new Response(png, {
    headers: {
      "Content-Type": "image/png",
      "X-Og-Fit": fitted ? "ok" : "overflow",
    },
  });
}
