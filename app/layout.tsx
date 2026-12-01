import type { Metadata } from "next";
import Link from "next/link";
import { Calendar } from "lucide-react";
import { syne, publicSans } from "./fonts";
import { VentureFooter } from "@/components/site/venture-footer";
import { IS_PROVISIONAL } from "@/lib/site-stage";
import { SITE_URL } from "@/lib/env";
import { HOME_DESCRIPTION, HOME_SHARE_TITLE } from "@/lib/og/cards";
import { SITE_NAME } from "@/lib/og/meta";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    // Vlad's exact homepage meta title, verbatim.
    default: "Reddit Brand Index: Most Loved & Hated Brands On Reddit",
    template: "%s · Reddit Brand Index",
  },
  // Vlad's copy, verbatim.
  description: "An index of the most loved and hated brands on Reddit.",
  // One of three independent noindex layers while the site is provisional; the
  // others are app/robots.ts and the X-Robots-Tag header in next.config.ts.
  // They fail differently, and all three read lib/site-stage.ts.
  // Open Graph / Twitter defaults. Every route overrides title+description
  // in its own generateMetadata; these supply the constants (site name, type,
  // locale, card style) so a shared link is never bare, and so no page has to
  // repeat them.
  //
  // Every page in the sitemap replaces this block with its own whole one, share image included (lib/og/meta.ts):
  // Next replaces a parent's openGraph and twitter rather than merging them. This is what a page without one (a 404)
  // shares. The og:title leaves out the site name: a preview prints og:site_name over it already.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    url: SITE_URL,
    title: HOME_SHARE_TITLE,
    description: HOME_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_SHARE_TITLE,
    description: HOME_DESCRIPTION,
  },
  alternates: { canonical: "/" },
  ...(IS_PROVISIONAL ? { robots: { index: false, follow: false, nocache: true } } : {}),
};

/**
 * The masthead is PERSISTENT chrome — the same bold Sherpa band on every
 * route, so opening a company page never feels like leaving the site. It is
 * a link, not a heading: each page owns its own h1 (the homepage's is
 * sr-only, a company page's is the brand name). No banner, no footer —
 * the pages that owe a disclosure carry it in their own content.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${syne.variable} ${publicSans.variable}`}>
      <body>
        <header className="masthead">
          <Link href="/" className="masthead-link">
            <span className="masthead-title">
              <span className="swash">Reddit</span> Brand Index
            </span>
          </Link>
          {/* The one conversion path on the site — same Virtual Goal as the
              swash, straight to Vlad's calendar. */}
          <a
            className="masthead-cta"
            href="https://calendly.com/vlad-shvets"
            target="_blank"
            rel="noopener"
          >
            <span>
              Want to improve your
              <br />
              reputation?
            </span>
            <Calendar className="cta-cal" aria-hidden focusable="false" />
          </a>
        </header>
        <main className="container-site">{children}</main>
        <VentureFooter />
      </body>
    </html>
  );
}
