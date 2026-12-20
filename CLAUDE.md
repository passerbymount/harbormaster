# Harbormaster — Fair Catan Setup Generator

Single-file static web app that generates balanced Catan boards with **pre-assigned starting
settlements, roads, and fixed ports** for 3–6 players. Built July 2026 for Sushobhith's game
group (they play 4-player base and 6-player extension). Seafarers "Heading for New Shores"
mode added 2026-07-09 (requested on Reddit by a 5-player Seafarers group).

- **Live (canonical):** https://harbormaster.fyi (since 2026-10-26, D-011/D-012) — Vercel project
  `harbormaster` (sushobhiths-projects; renamed from `fairhex` 2026-07-06, so its only built-in
  domain is still `fairhex.vercel.app`; `ssoProtection` disabled so the site is public).
  `www.harbormaster.fyi` is a Vercel-side 308 to the apex. The old hosts `harbormaster.vercel.app`
  and `fairhex.vercel.app` 308 to the new one via host-matched rules in `vercel.json` (the `#s=`
  hash survives). GitHub: https://github.com/sushobhith/harbormaster
- **Deploy (TWO steps — the old-host alias does NOT auto-follow):**
  1. `vercel deploy --prod --yes` — `harbormaster.fyi` is a production domain of the project, so
     this assigns it automatically.
  2. `vercel alias set "$(vercel ls | grep -oE 'https://harbormaster-[a-z0-9]+-sushobhiths-projects.vercel.app' | head -1)" harbormaster.vercel.app`
  Step 2 makes the OLD host serve the redirect from the new deploy; skipping it leaves old shared
  links on a stale deploy that does not redirect. Verify after: `scripts/verify_live.sh` (D-013).
  No build step; `index.html` is the whole app.

## Roadmap and decisions (added 2026-10-26)

Where the project is and what comes next: `docs/internal/ROADMAP.md` (Current State block is the
single source of truth). Why: `docs/internal/DECISIONS.md` (D-001 onward). Test ids:
`docs/internal/TEST_PLAN.md`. Read ROADMAP before any build; write the decision before the build.

## SEO / deploy assets (root, deployed; rest is .vercelignore'd)

`index.html` head has full SEO: keyword title/description, canonical, Open Graph + Twitter
card (image → `/og-image.png`), and WebApplication JSON-LD. `robots.txt` + `sitemap.xml`
point at the canonical URL. `og-image.png` (1200×630) is rendered from `docs/og-card.html`
(uses `docs/assets/board-dark.png`) — re-render with a headless screenshot if the card
changes. `.vercelignore` keeps the deploy to just the static files (index.html, og-image,
robots, sitemap, and `vercel.json` with the old-host redirects). To improve ranking further
the user must add the site to Google Search Console and get backlinks (Reddit/BGG) — on-page SEO alone won't outrank established sites.

## Why this exists

Online generators (catan.bunge.io, catanboard.com, alexbeals.com, settlersboard.com, verified
via Playwright July 2026) balance boards but none assign per-player starting settlements.
This tool's whole point: **everything decided before the game — board, numbers, ports,
2 settlements + 2 roads per player, turn order — all balanced.**

## Architecture (all inside index.html)

One `<script>` IIFE, sections in order:

1. **RNG** — seeded (xmur3 + mulberry32). Same `#s=<seed>&p=<players>` URL ⇒ identical setup.
   Seed namespace is `seed|players` for classic and `seed|players|sea` for Seafarers — the
   `|sea` suffix is appended ONLY for sea maps so pre-Seafarers shared links keep their boards.
   **Today's board** (D-031, 2026-10-28): `todaySeed()` returns `today-YYYY-MM-DD` from the **UTC** date;
   it is an ordinary seed on the same hash and namespaces (one board a day for the whole world, and a
   shared `today-` link keeps working tomorrow). `#today` sets it; its `aria-pressed` is derived in
   `generate()` from `state.seed===todaySeed()`, never toggled. No scoring, no server (D-019).
2. **Data (`SETUPS`)** — `base` (19 hex, rows 3-4-5-4-3) and `ext` (30 hex, rows 3-4-5-6-5-4-3),
   official resource counts and token sets, and `portSeq` (see Ports below). Plus Seafarers
   `sea3`/`sea4`/`sea56` (see Seafarers section).
3. **Geometry (`buildGeom`)** — takes the whole `setup`. Classic: pointy-top hexes from `rows`.
   Seafarers: flat-top hexes from `grid` strings (matches rulebook diagram orientation), even
   columns half a hex lower; each hex gets `region` (main/island/sea) and geom gains
   `mainVertIds` (vertices touching main land, none island) + `cellIndex` (r,c → hex id).
   Side S=52 both ways; dedupes vertices, builds hex-adjacency and vertex-adjacency (edges).
   Vertex distance rule = adjacency in that graph.
4. **Generation pipeline** (order matters):
   `placePorts` (fixed) → `placeResources` (local search: no same-resource neighbours AND no
   resource touching its own 2:1 port) → `placeNumbers` (local search: no adjacent 6/8, no
   adjacent twins, no 2-next-to-12, per-resource pip fairness) →
   `drawSettlements` → `planRoads`.
5. **Fairness model** — pip = dots on token (ways to roll /36). Player start value =
   pips of both settlements + port worth (3:1 = +1.0, 2:1 = +1.5, +0.5 if the pair produces
   ≥4 pips of that resource; see `pairEff`). `drawSettlements`: greedy top-2N vertex pick with
   jitter under distance rule, pair strongest-with-weakest, then swap-optimize with
   lexicographic key (value spread ↓, min diversity ↑, red-6/8-exposure spread ↓); 60 restarts.
6. **Roads (`planRoads`)** — each settlement points at the best *legal future settlement spot*
   (not blocked by distance rule); weakest players claim targets first; contested target
   beats no target; "open coast" is the last resort.
7. **Turn order** — weakest start value plays first (compensates the residual ±1 pip gap,
   since pre-assignment removes the snake draft).
8. **Render/panel** — SVG board + per-player cards. `renderPanel` shows pips, port bonus,
   per-settlement hex chips, road targets, coverage, turn.
   **Tidy pass (Step 3c, 2026-12-06, D-050..D-057):**
   - `.row-sec` is one row of icon tiles (`grid-auto-flow:column`, equal columns; Board only's hidden
     `#reroll` takes no column, so 5 / 4 tiles). Each tile is `svg[aria-hidden]` + `<span class="tl">`
     with no whitespace between, so the button's `textContent` is the label. Handlers that show feedback
     write to `.tl` and restore from `TL` (read from the markup at startup), so each label string lives
     in the markup only.
   - `#fairCard` is a `<details>` built by `fairNote()`: the `.fl` headline is the `<summary>` (chevron
     `CHEV`), the `<small>` detail is the body, closed by default; an opened note stays open across
     re-renders (read before `innerHTML` is replaced). Read its strings from `textContent`, not
     `innerText` (a closed `<details>` hides its body from `innerText`).
   - Player rows are `<details class="card player" data-pi>`: summary = `.head` (turn numeral `.turn`,
     swatch, name, `.pips`, chevron) + `.bar`; body = `.spots` + `.covers`. Closed below 900px, open at
     900px+ (`wideMQ` at render); a visitor's open/close per player index is kept in `playerOpen` for
     the page load. `beforeprint` opens every row and `afterprint` puts each back (`printOpening`
     keeps that out of `playerOpen`); print CSS `.player::details-content` is the fallback. Board
     only's `.boardnote` is a plain block.
   - Phone order (`order:` in the main CSS): map/players, board, fairness note, New board, tiles,
     `#copyFallback`, `#options`, `#playerCards`, legend, cheat sheet, footer (D-056). Desktop keeps
     D-022's two columns. One hairline between blocks: `#options` has the top rule, the first
     `.player` the next one.
   - `#copyFallback` (D-057): when `clipboard.writeText` fails the link appears there as selectable
     text; the `#copy` label stays. Hidden by the next `generate(true)` and the next successful copy,
     and in print.
   - Legend: three `.lrow` rows (`.lbl` column + `.items`); terrain items are the resource names only
     (D-058). Footer: the FAQ fold, then `p.tip` (the tip link, D-059), then `p.links`, exactly
     `GitHub · What's missing? Tell me.` (D-058; `GitHub` is the repo link). The physical-setup paragraphs and the Re-draw sentence are the last
     `<li>`s of the cheat sheet's first list.
   **Two modes** (`state.mode`, toggle in toolbar, `&m=board` in hash): `fair` (default,
   pre-assigns settlements/roads/turn order) and `board` (balanced board + ports only, players
   draft their own — `render(...,null)` skips settlements/roads, `renderBoardPanel()` replaces
   the aside, reroll + method cards hidden). Added 2026-07-07 in response to r/Catan feedback
   that placement is core skill; board-only mode keeps the board balance without removing the draft.
   **Two maps** (`state.map`, toggle in toolbar, `&map=sea` in hash): `classic` and `sea`
   (Seafarers New Shores). Map is orthogonal to mode. `body[data-map]` drives `.sea-only` /
   `.classic-only` legend, cheat-sheet, and footer swaps.
9. **Test hook** — `window.__hm.run(seed, players, map="classic", noPorts=false)` drives the real pipeline and
   returns raw board data (+ `region` per hex and `map` echo on sea maps only — the classic
   return shape is frozen by the golden test). This is what the test harness uses; don't remove it.

## Ports — photo-verified, DO NOT re-randomize

The user's physical frames have ports printed at fixed spots. Read from the photos in
`docs/frames/`. Encoded in `SETUPS.*.portSeq` (types) + `SETUPS.*.portAt` (exact perimeter
edge indices), clockwise starting past the **west (left) edge** (perimeter edges sorted by
`atan2` angle ascending = clockwise from west; index 0 is the first edge past due west):

- 4-player (30 perimeter edges): `ore, any, sheep, any, any, brick, wood, any, wheat`
  at edges `1, 4, 7, 11, 14, 17, 21, 24, 27`
- 6-player (38 edges): `brick, sheep, wood, any, wheat, any, ore, any, sheep, any, any`
  at edges `2, 5, 8, 11, 14, 16, 20, 25, 28, 32, 37`

**Re-measured 2026-09-01** after the user reported the 4-player layout didn't match their
frame (a 3:1 sat on the row-2 left hex instead of the row-1 left hex). The old code placed
ports at `round(i * perimeterLen / nPorts)`, which is off by an edge in most slots and puts
the lone port of a 1-port frame panel off-centre. Both frames were re-derived photogrammetrically:
segment the frame photo (blue sea → hole → minus coast sand) to get the land polygon, fit a
homography from the model 30-/38-gon to it, then read each port off its two dock planks, which
point at the two vertices of its edge. Every port on both frames was confirmed that way.

The base result is the real Catan frame rule and has exact 3-fold symmetry: seams every 5
edges (at perimeter vertices 4, 9, 14, 19, 24, 29), panels alternate **2 ports at panel
positions 0 and 3** / **1 port dead centre**. The type sequence is the same cyclic order as
before — the fix re-anchors it by one slot, so the pairings the user recognises (sheep next
to a 3:1 on one panel) are preserved.

Caveats: the 2:1 icons come from low-res crops of the 4-player photo. Brick is confirmed
directly on both frames, and the 3:1-vs-2:1 pattern pins the whole sequence's alignment
(it only matches at one rotation), so the types are on solid ground; a single icon could
still be mislabelled. If the user reports a mismatch, fix the one entry in `portSeq` — do
not touch `portAt`, and never re-derive positions from an even-spacing formula.

## Seafarers — "Heading for New Shores" (added 2026-07-09)

`SETUPS.sea3/sea4/sea56` encode the official scenario, transcribed from the rulebook PDFs
(Seafarers 2021 3-4p pp.8-10; Seafarers 5-6 Extension 2020 pp.6-7) by overlaying a labeled
hex lattice on 150-200dpi page renders. Verified against the component tables: terrain pools,
both number-token sets (main/island), harbor counts all match exactly.

- `grid` strings: flat-top cells, `.`=none `~`=sea `m`=main `i`=island; even columns half a
  hex LOWER. 3p: 14 main + 8 island + 15 sea; 4p: 19 (incl. 1 desert) + 9 + 16; 5-6p: the
  classic ext island (30) + 10 island (3 gold) + sea ring. A couple of outer sea hexes are
  printed on the physical frame rather than loose tiles — same in play; if a user reports an
  outer-ring mismatch vs their frame, tweak the grid string, it's cosmetic only.
- **Harbors**: positions fixed from the diagram (`portEdges` {r,c,k}, k: 0=lower-right,
  1=bottom, 2=lower-left, 3=upper-left, 4=top, 5=upper-right); TYPES random from `portPool`
  (rulebook shuffles tokens face-down). 2:1-off-own-resource constraint still applies.
- **Rules honored**: starting settlements + road targets on the main island only
  (`geom.mainVertIds` filters in drawSettlements/planRoads); regions get their own resource
  pools and token sets (swaps never cross regions); gold carries a token, counts full pips;
  sea is fixed, exempt from same-resource adjacency; robber renders on first desert (3p has
  none); pirate marker on the diagram hex (`pirate:[r,c]`, none for 5-6p).
- **v1 simplifications** (documented in the cheat sheet): starting roads only (official rules
  allow a ship instead); the 2-VP-per-island race isn't priced into start values.

## Visual system: "Tide" (added 2026-10-27, D-020..D-029)

Night and day pair, few boxes, editorial type. Tokens live in the three `:root` blocks at the top of the
stylesheet (Day on bare `:root`, Night under `prefers-color-scheme: dark` guarded by
`:not([data-theme="light"])` and under `[data-theme="dark"]`); the exact values and the reasons are
D-020 (palette) and D-026 (board). **Tile colours are D-030 (2026-10-28)**: conventional Catan hues with blue water, one hue per tile,
in the same four blocks (three `:root` + print); TP-47 guards water hue 195–235° and pairwise ΔE ≥ 20
(wheat/gold ≥ 15). D-030 supersedes the tile lines of D-020/D-026 only. `#theme` toggles and stores
`localStorage["hm-theme"]` (D-023); print forces Day. Layout: D-021 (phone order) and D-022 (desktop, `min-width: 900px`). Fonts are self-hosted in
`fonts/` (Instrument Serif for the wordmark, Manrope variable for everything else, OFL texts beside them,
D-025) — never add a Google Fonts link; `test_assets` fails on one. The link preview is rendered from the
real page: `node scripts/render-og.mjs "$PWD"` writes `docs/assets/board-day.png` and `og-image.png`
(D-027); re-run it after any visible change to the board and before a deploy, or TP-40 goes red locally.
Element ids and the segment button texts are frozen by D-024 (both UI suites read them). The classic
board's sea ring is a hexagonal `clip-path` on `.boardwrap`, not an SVG element, so hex counts in the
tests are unchanged. Copy on the page is the founder's (D-005, D-029): change a visible string only on
their call.

## Testing (run before every deploy)

```bash
node test/test_golden.mjs "$PWD"             # classic outputs byte-identical to the frozen baseline
node test/test_balance.mjs "$PWD" 100        # from repo root; needs playwright importable
node test/test_page.mjs "$PWD"               # render/theme/constraint smoke test
node test/test_ui.mjs "$PWD"                 # toolbar, hash, copy link, history, Today's board TP-41..44, analytics TP-23..25, tagged links / FAQ / feedback TP-49..52, tidy pass TP-54..58, 60, 61, tip link TP-27/59 (493 assertions)
node test/test_tide.mjs "$PWD"               # TP-35..38 theme, ids, 390px layout, contrast; TP-47 tile hue/ΔE; TP-54/56/60 tiles, legend, hairlines at 390 and 320px
node test/test_assets.mjs "$PWD"             # TP-39/40 fonts + og; TP-45 CI runs every suite; TP-46 previews current
node test/test_pwa.mjs "$PWD"                # TP-20/21 manifest, icons, service worker, offline board (16 checks)
```

`npm test` runs all seven, and so does CI (`.github/workflows/ci.yml`, six since 2026-10-28, `test_pwa` since 2026-12-20; TP-45
fails if a `test:*` script is missing from it). TP-46 goes red locally when `docs/assets/board-day.png`
or `demo.gif` is older than `index.html`: re-run `scripts/render-og.mjs "$PWD"` and
`scripts/make-demo-gif.mjs` after any visible change (both skip their mtime half under `CI`). `test_tide` and `test_assets`
open `index.html` from `file://` and serve `/fonts/*` through a Playwright route, so they need the
`fonts/` directory present.

`test_golden.mjs` compares classic `__hm.run` output hashes against
`test/golden_classic.json` (**re-captured 2026-09-01** with the corrected `portAt` port
positions; the 2026-07-09 baseline is void — moving a port re-rolls resources, numbers and
settlements, so every classic seed changed and old shared links draw a different board). ANY
further classic diff = regression. Re-capture the baseline only if a classic-visible change is
intentional and announced.

`__hm.run(seed, players, map, noPorts, allRes)` — the last two args drive the toolbar
toggles. `test_ui.mjs` §8b covers the All-5 toggle (hash, pill, 5/5 coverage, distance rule);
`test_balance.mjs` still runs with both toggles off, so after touching `drawSettlements`
also re-check All-5 by hand (verified 2026-09-01 over 30 seeds × 3/4/5/6p × classic/sea:
distance rule, no duplicate vertices, legal roads, determinism, sea main-island rule and
No-port-starts combined — all clean).

`test_balance.mjs` runs N seeds × {3,4,5,6} players through `__hm.run` and checks:
- **Invariants (must be 0):** adjacent 6/8, adjacent twins, 2-next-12, same-resource
  neighbours, settlement distance violations, 2:1-port-touches-own-resource.
- **Distributions:** start-value gap (expect ≤1 in ≥90%, ≤2 in ~100%), red exposure,
  coverage (min ≥3 always), vs greedy-snake-draft baseline.
- Determinism (same seed twice ⇒ identical) and zero page errors.

Baseline results (2026-09-01, 300 seeds × 3/4/5/6p classic, post port fix): all hard
invariants 0; value gap ≤1 in 93–98%, ≤2 in 99–100%; coverage min ≥3 in 100%. Road-target
contention (`roadMissing`/`dupTargets`, not invariants) rose ~15-25% vs the old port layout —
different port corners, same generator. Sea maps are byte-identical (they use `portEdges`).
Seafarers baseline (2026-07-09, 100 seeds × 3/4/5/6p): all invariants 0 (incl. seaToken,
badStart, badTarget, badScenario); value gap ≤1 in 93–98%, ≤2 in 100%; 17–53ms/setup.

## SEO / analytics addenda (2026-07-09)

Vercel Web Analytics tag added (`/_vercel/insights/script.js`) and **enabled and collecting**
(confirmed 2026-10-16: 168 visitors / 229 views per 30 days, 91% mobile). The Vercel MCP
`aggregate_pageviews` call returns "Web Analytics not found" anyway — read numbers from the
dashboard (project `harbormaster` → Analytics). No pre-2026-07-09 visitor data exists.
`vercel deploy` still reports the project as `fairhex` and also aliases fairhex.vercel.app —
cosmetic; the two-step alias to harbormaster.vercel.app is still required.
FAQ `<details>` in the footer + FAQPage JSON-LD in head; sitemap has `<lastmod>` — bump it on
content deploys. Still user-action-pending: Google Search Console verification + sitemap
submission, Bing import, Reddit/BGG backlinks.

## Usage analytics (Step 1.2, built 2026-12-05, D-035..D-039)

PostHog US cloud (D-041), cookieless always, every automatic capture off. The block sits at the end of the IIFE in
`index.html`: `PH_KEY` (empty = off), `track(name, props)` and `loadAnalytics()`. Analytics is on only
with a key **and** on `harbormaster.fyi` (or with the test override `window.__hmAnalytics = {key}`), so
`file://`, localhost, preview hosts and CI send nothing. No stub snippet: our loader appends
`us-assets.i.posthog.com/static/array.js` after the first `generate()` and must never define
`window.posthog` itself. `track()` is called from click handlers and once at startup (`page_open`),
**never from `generate()`**, so `__hm.run` and the generation suites emit nothing. The fifteen events and
their props are the table in D-038 plus `feedback_click` (D-045), `section_seen` (D-054) and `tip_click`
(D-055, `place: "top" | "action" | "footer"`); a new control
gets one `track()` call and one test. `section_seen` comes from one `IntersectionObserver` (threshold
0.25) created after the first `generate()` only when analytics is on; it watches `#playerCards`
(`cards`), `#options` and `footer` and sends each once per page load (a section in view at load
fires at load). `test_ui`'s `phEvents` leaves `section_seen` out of the per-click counts; TP-58 reads
it with `phAll`.
`before_send` drops the library's own `$`-events and strips the hash (the seed) from URLs. Cookieless
mode must also be on in the PostHog project settings or events are dropped. `test_ui` §13 covers
TP-23..25 with a stubbed `array.js`; `node test/test_analytics_live.mjs "$PWD"` (TP-48, by hand, needs
network, not in `npm test`) checks the real library: no cookie or storage, only our events, requests
aborted before ingest.

**Reading the numbers:** `scripts/read_analytics.sh [FROM [TO]]` (D-046, UTC dates, default last 7 days)
prints count per event, `page_open` by `shared` and by `utm_source`, and unique cookieless ids per day.
Read-only HogQL; the key comes from `~/.config/harbormaster/posthog_personal_key` and is never printed
(TP-53 in `test_assets`).

## Posts and feedback (Step 2.5, 2026-12-05, D-042..D-047)

- **Tagged links:** `https://harbormaster.fyi/?utm_source=reddit` and `?utm_source=bgg`. The real
  library puts `utm_source` on `page_open` by itself (TP-50, live half in `test_analytics_live.mjs`);
  the canonical tag stays the bare URL.
- **Copy link drops the query string** (D-042): built from `location.href.split(/[?#]/)[0]`, not
  `origin + pathname` (origin is `null` on `file://`). The address bar keeps the tag.
- **Feedback link** (`#feedback`, D-044/D-045): footer link line (`p.links`, after the GitHub link,
  D-053), opens the founder's Google Form in a new tab and sends `feedback_click`. Hidden in print with
  the rest of the footer.
- **"Any tracking?"** is the sixth FAQ entry and the sixth FAQPage JSON-LD item (D-044); TP-51 keeps
  the two word for word.

## Tip link (Step 1.4, D-055/D-059/D-060)

- **Three placements, one URL:** `href="https://buymeacoffee.com/harbormaster"`, `target="_blank"`,
  `rel="noopener"` on each; click handlers only call `track("tip_click",{place})` with `place`
  `top | action | footer`, no `preventDefault`; they work with analytics off. No widget, no platform script.
- **`#tipLinkTop`** (D-060): header, immediately left of `#theme`, a 44px round outline link with the
  same border as `#theme` (10px between them), a 22px outline mug (`path.mug`) with a `$` drawn as
  paths (`g.usd`) centred on its body, `aria-label` and `title` `Buy me a coffee`, no visible text.
  Hidden in print. `test_tide` pins the `$` from `getBBox()`: centre within 0.3 viewBox units of the
  body's, inset >= 1.5 units on every side (founder's call on drawing (b)).
- **`#tipLink` and `#tipLinkFoot`** read `Buy me a coffee` with a 16px outline cup (`svg.cup[aria-hidden]`)
  before the text.
- **`#tipLink`** sits in `<p id="tipLine" hidden>` under the action tiles, above `#options` (phone
  `order:6`, shared slot with `#copyFallback`, which comes first in the DOM). `showTip()` unhides it the
  first time one of these succeeds: Copy link (`clipboard.writeText` resolved, never with the fallback),
  Save image (`saveImage()` resolves `true` when the share resolved or the download started; a
  cancelled sheet or an export error resolves `false`), Print (`afterprint` after a `#print` click).
  Once per page load (`tipShown`); any `generate(true)` hides it again, Re-draw and toggles keep it.
  Print CSS hides it; the saved image never contains it (`saveImage()` builds from `#board`).
- **`#tipLinkFoot`** is its own line, `<p class="tip">`, between the FAQ fold and `p.links` (TP-57).
- Tests: TP-27 (all three links, both themes, accessible name, print, header icon contrast >= 3:1), TP-59
  (when the line shows; clicks for all three places; export), TP-23 (`tip_click` x3 in the per-click
  table), TP-38 (contrast), `test_tide`'s layout half (390/320, no scroll, centred) and TP-37's header
  check (no overflow, wordmark and tagline on one line each, two 44px circles >= 8px apart). `scripts/verify_live.sh` checks the live page carries `#tipLinkFoot` and the URL.

## Backlog / ideas the user may ask for

- Port position fine-tuning if a physical mismatch is reported (see Ports caveats) — same
  applies to the Seafarers outer sea ring (cosmetic grid-string fix).
- (Cleared 2026-07-09: Seafarers mode, no-port-starts toggle, print layout, snake-draft
  stat on Board only, demo GIF refresh with mixed maps/player counts.)

## Toolbar extras (2026-07-09)

- **Today's board** (`#today`, added 2026-10-28, D-031/D-034): secondary row, between `#reroll` and
  `#copy`; the row is one row of icon tiles since Step 3c (D-050; see Render/panel).
  Copy strings (button, cheat-sheet bullet, FAQ + JSON-LD) are D-034.
- **Save image** (`#saveImg`, added 2026-10-29, ROADMAP Step 1.5, Koduo issue #20 / PR #21): secondary
  tile between `#copy` and `#print` (five tiles in fair mode, four in Board only). `saveImage()` clones the
  `#board` SVG, resolves every `var(--x)` from computed style, sets `font-family` on the clone root and
  inlines `fonts/manrope-latin.woff2` as a data-URI `@font-face` (fetched at export time, system-ui if
  that fails), draws the classic sea ring as a polygon (same hexagon as the `.boardwrap` clip-path),
  appends a player strip in turn order (`pairEff`, same start value as the cards) in fair mode and a
  footer line with the canonical share link, rasterises at 2× and hands the PNG to `navigator.share`
  when files are shareable, else downloads `harbormaster-<seed>-<players>p[-sea].png`. Reads state
  only (TP-29); `test_ui` covers order, one row, PNG size, theme pixel, file name (TP-28).

- **No port starts** (`#noPorts`, hash `&np=1`, fair mode only): filters port vertices out of
  settlement candidates in `drawSettlements` (6th arg). Falls back to allowing ports if a
  board can't seat everyone port-free. Filter runs after scoring, so RNG draws are unchanged
  and golden stays intact with the toggle off.
- **All 5 resources** (`#allRes`, hash `&a5=1`, fair mode only, added 2026-09-01): re-deals
  the starts so **every** player's two settlements produce all five base resources. Passed as
  the 7th arg of `drawSettlements` + 6th of `planRoads`. Three layers:
  1. *Search* — diversity weighted into the greedy score (weight cycles 2.2→7.0 across
     attempts), the whole independent set kept as a **swap reserve** instead of stopping at
     2N picks, objective key flipped to `[-covmin, spread, redspan]`, and deterministic
     1-swap repair sweeps (pair↔pair and pair↔reserve, no `rnd()`, so replays are stable).
     A 2nd phase with a 1-pip floor runs only if phase 1 leaves someone short. ~98% of
     players land 5/5 here.
  2. *`solveAllRes` (exact)* — runs only when the search still falls short. Enumerates every
     legal non-adjacent pair that already covers all five, backtracks for nPlayers mutually
     compatible ones (step-budgeted: 600k, keeps up to 60 solutions), then re-balances each
     solution with the same coverage-first repair and returns the best. This is what makes
     the toggle a guarantee rather than a best-effort; if it finds nothing, the board really
     can't seat everyone and the heuristic's best stands.
  3. *`planRoads`* — a player who still lacks something gets their road aimed at it
     (`missing` set, +4 per missing resource in the target score, shrunk as roads are fixed);
     the card then reads "Wheat via road".
  Measured 2026-09-01 (60 seeds × 3/4/5/6p × classic/sea): **100% of players at 5/5**,
  24–161ms/setup average, worst single setup 954ms (6p classic). Coverage outranks the pip
  gap while on, so `spread ≤2` drops to ~88–100% of setups (max seen 6, on the small sea-3p
  map) — that trade is the point of the toggle, and the ±N pill still shows it honestly.
- **Print** (`#print`): `window.print()` + `@media print` block at the end of the stylesheet —
  forces the light palette (overrides both dark mechanisms), hides toolbar/method/footer,
  two-column cards, `print-color-adjust:exact` so hex fills survive.
- **Board only** now shows a snake-draft spread ("a solid snake draft lands within ±N pips")
  via `snakeSpread()` — same greedy model as the test baseline; no rnd() calls, so it can't
  perturb determinism.

## User context

- Group plays both 4p and 6p; fairness is the whole product. User feedback so far:
  short names, simple scannable explanations (the in-page "cheat sheet"
  card — keep that style), ports must match their physical frame exactly.

## Build tier: T1

AI builds it end to end. Shipped; also a Koduo dogfood repo.

**Default tools for this repo:** tdd · refactor-clean · build-error-resolver

*Recorded 2026-09-15, confirmed by Sushobhith. This exists because the tiering
previously lived only in a chat session, so every new session re-guessed it from
how the code looked — which is wrong for any project whose intent differs from
its current state. Tier is an intent, not an observation. Change it here.*
