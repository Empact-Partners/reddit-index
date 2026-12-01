# 0045: A designed share card on every page (2026-12-01)

**Trigger.** Vlad, 1 Dec 2026, comparing link previews: Empact Partners' card "looks amazing", and every site we
build on Vercel should have previews like it. redditindex.com served no og:image at all: Slack, LinkedIn, X and
WhatsApp showed a bare title, and every page but the homepage also lost `og:site_name` and fell back to a text-only X
card (Next replaces a parent's `openGraph` and `twitter` rather than merging them). /methodology/ shared itself as the
homepage, with the homepage's og:url and og:title.

**1. One template per kind of page, each showing the page's own picture.** The site carries no illustration and, by
rule, no company's logo, so a card draws the page's own components from the rows the page renders:

| Page | Card |
|---|---|
| `/` | the Sherpa masthead, its wordmark with the Virtual Goal swash under "Reddit", over the two home boards' top four |
| `/{category}/` | its title, Loved and Hated in their sentiment inks, beside its two boards' top three; an unranked category keeps the boards and says what the page says |
| `/{company}/` | its name as its page sets it, the Reddit ❤️ Score tile, the rank tile, the sentiment bar with its legend |
| `/methodology/` | its title beside the four numbers that define the score, in the stat-tile grammar |

Syne Bold and Public Sans 400/600 as static WOFF (Satori reads no WOFF2), copied by `scripts/fetch-fonts.mjs` from the
same Fontsource packages and pinned in `app/_fonts/MANIFEST.json`; colours are the `globals.css` tokens, checked by
`tests/og.test.tsx` against the file and against the trade-dress distance from #FF4500. The ❤️ is lucide's heart in
#E01E6A (the emoji's own #DD2E44 sits inside the warm band the gate refuses). Every text is measured with the font's
own advance widths (`lib/og/fit.ts`) and set at the largest size that fits; a card that would not fit says
`X-Og-Fit: overflow` and the share-card check fails it. 1200 x 630 PNG, 50 to 95 KB.

**2. Cached by name, never by timer.** A card's file name carries a hash of exactly what it draws
(`/og/v1--brand--hubspot--86c83d380a.png`). The route (`app/og/[file]/route.tsx`, `force-static`, `revalidate = false`)
renders a name the first time it is asked for and keeps it; a page whose numbers change names a new card the night
the sweep re-renders it. That is how a route handler, which `revalidatePath` cannot expire (0022), never shows
yesterday's score, and chat apps, which keep their own copy per URL, fetch the new one. A name whose hash is not the
current one is redirected (307) to the current card: a made-up name costs one short read and no render.

**3. What a render reads.** A company card reads one row of `site.brand_stats` without its cards
(`getCompanyCard`: a few hundred bytes, the subreddit table counted in the database); the home and category cards
read the index rows every board page already reads, remembered per process under their hash. `og` is reserved in the
registry's framework tier; `scripts/gates/slugs.mjs` accepts files under `/og/` only in the card's name shape.

**Checked with** `~/.claude/scripts/share-cards/check_og.py <base> --site-name "Reddit Brand Index"` (every sitemap
URL: the tags, and the image decoded whole at 1200 x 630 under 300 KB). Run it with `--workers 4` at most: each
worker is a page render on a Vercel function holding one session-pooler connection (60 on the instance, shared with
the sweep), and a cold company page reads its whole row (about 60 KB), so a full pass over a fresh deployment is
about 0.4 GB of database egress.
