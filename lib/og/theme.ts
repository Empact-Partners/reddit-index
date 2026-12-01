/**
 * The share cards' colours: the site's own tokens (app/globals.css :root), restated here because Satori resolves no
 * CSS variable. tests/og.test.ts reads globals.css and fails when a value here stops matching its token, and checks
 * every colour against the trade-dress distance from Reddit's #FF4500 that scripts/gates/trade-dress.mjs applies to
 * the built CSS (the gate cannot see inside a PNG).
 */

/** name in globals.css -> value. Every one is a `--name: #hex` token there. */
export const TOKENS = {
  "sherpa-blue": "#02454F",
  "lucky-green": "#40C890",
  "virtual-goal": "#C6FF53",
  "space-black": "#171616",
  snowbelt: "#EEF1ED",
  paper: "#FFFFFF",
  "green-deep": "#226E4F",
  "hated-fill": "#F5A83C",
  "hated-ink": "#8F5100",
} as const;

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** color-mix(in srgb, <hex> <share>, <base>), as globals.css writes its washes. */
export function mix(hex: string, share: number, base: string = TOKENS.paper): string {
  const a = rgb(hex), b = rgb(base);
  return `#${a.map((v, i) => Math.round(v * share + b[i]! * (1 - share)).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

export const OG = {
  sherpa: TOKENS["sherpa-blue"],
  ink: TOKENS["space-black"],
  snow: TOKENS.snowbelt,
  paper: TOKENS.paper,
  lime: TOKENS["virtual-goal"],
  lovedFill: TOKENS["lucky-green"],
  lovedInk: TOKENS["green-deep"],
  lovedWash: mix(TOKENS["lucky-green"], 0.11),          // --loved-wash
  hatedFill: TOKENS["hated-fill"],
  hatedInk: TOKENS["hated-ink"],
  hatedWash: mix(TOKENS["hated-fill"], 0.11),           // --hated-wash
  /** --rule: rgb(2 69 79 / 0.12) */
  rule: "rgba(2,69,79,0.12)",
  /** the neutral segment of the sentiment bar: rgb(2 69 79 / 0.14) */
  neutral: "rgba(2,69,79,0.14)",
  /** .stat-tile-rank: Sherpa 9% into paper, its border 22% */
  rankTile: mix(TOKENS["sherpa-blue"], 0.09),
  rankBorder: mix(TOKENS["sherpa-blue"], 0.22),
  /** Snowbelt at 78% on the Sherpa band: the masthead's secondary line */
  onDarkSoft: "rgba(238,241,237,0.78)",
  /**
   * The ❤️ of "Reddit ❤️ Score", which the site leaves to the reader's emoji font. A card cannot (Satori would fetch an
   * emoji set over the network), so it draws lucide's heart in a raspberry red chosen to clear the trade-dress
   * distance: oklch hue 5.7, dE 0.135 from #FF4500 (the gate's floor outside the warm band is 0.08; the emoji's own
   * #DD2E44 sits at hue 20 and dE 0.094, inside the band, and would fail it).
   */
  heart: "#E01E6A",
} as const;
