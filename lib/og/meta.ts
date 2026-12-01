import type { Metadata } from "next";
import { SITE_URL } from "@/lib/env";
import { cardAlt, cardPath, OG_SIZE, type Card } from "./cards";

export const SITE_NAME = "Reddit Brand Index";

/**
 * A page's whole share block: Open Graph and the X card, with the page's own share image. Next replaces a parent's
 * `openGraph` and `twitter` wholesale rather than merging them, so until December 2026 every page that set its own
 * title lost og:site_name and fell back to a text-only X card, and /methodology/ shared itself as the homepage (its
 * og:url and og:title were the layout's). Every route now builds its block here, whole.
 */
export function shareMeta({ path, title, description, card }: {
  path: string;
  title: string;
  description: string;
  card: Card;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const url = cardPath(card);
  const alt = cardAlt(card);
  return {
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      url: `${SITE_URL}${path}`,
      title,
      description,
      images: [{ url, width: OG_SIZE.width, height: OG_SIZE.height, type: "image/png", alt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url, alt }],
    },
  };
}
