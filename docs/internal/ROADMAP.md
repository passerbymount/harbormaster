# Harbormaster — Roadmap

Harbormaster is a free, open-source Catan setup generator (`harbormaster.fyi`; `harbormaster.vercel.app` redirects). This file is the
single source of truth for where the project is and what comes next. Decisions and their reasons live
in `DECISIONS.md`; test ids in `TEST_PLAN.md`. Architecture is `CLAUDE.md` at the repo root.

The project is a weekend side project and a Koduo dogfood repo. It does not compete with Koduo for
weekday time (vault `ACTION_BOARD.md`).

## Current State (Last Updated: 2026-12-20)

<!-- Now = the single current focus. Per-step detail lives in that step's Status line, never here. -->

- **Now:** **The posts (2.5) are next: both of D-048's gates are met.** **1.4, the tip link, is live as of
  2026-12-06** (commits `44446f0`..`12b8899`, deploy `harbormaster-3clj9wknp` (latest: `harbormaster-dbl50yyvr`), old host aliased,
  `verify_live` 11/11 including the new tip-link check, TP-30 green, pushed): a cup icon and
  `Buy me a coffee` under the action tiles after Copy link, Save image or Print succeeds, once per page
  load, gone on the next new board (D-055, D-059); the same link on its own footer line; both to
  `https://buymeacoffee.com/harbormaster` in a new tab; fifteenth event `tip_click` with `place`
  `action` / `footer` (by-hand live run 33/33, `tip_click` in the batch). No header icon (D-059).
  `npm test` green (golden identical, ui 472/472). Follow-up the same evening (`harbormaster-32ufl98w5`, verify_live 11/11): both tip links are 44px tall to tap (they were 32px; `test_tide` guards it). A phone-emulation pass against the live site (iPhone 14 on WebKit, Pixel 7 on Chromium; ingest and buymeacoffee.com aborted) passed 29 of 30: tiles in one row, tip line after Save image, Copy link and print, both links open a new tab and send `tip_click`; the one miss is a download check that does not apply on WebKit, where Save image takes the share path (called with the PNG, resolved). Not yet done on a real phone: the iOS share sheet itself. **Third placement added the same night (D-060, founder):** `#tipLinkTop`, a round cup-with-`$` button left of `#theme`, `tip_click` `place:"top"`; the `$` is centred on the mug body and a `test_tide` check measures it (ui 493/493). What the founder does next: rewrite the two drafts in
  their own words (vault `writing/2026-12-05-harbormaster-rcatan-bgg-posts.md`) and post with the tagged
  links `?utm_source=reddit` / `?utm_source=bgg`; read the numbers with `scripts/read_analytics.sh`.
- **Earlier (2026-12-06, afternoon):** **Step 3c, the
  phone tidy pass, is live as of 2026-12-06** (commits `a4a2fd2`..`8b34f28`, deploy `harbormaster-anmgjm1ct`,
  old host aliased, `verify_live` 10/10, TP-30 green, pushed): one row of icon tiles for the five
  secondary actions (D-050), fairness note headline with the detail on tap (D-051), three-row legend with
  resource names only (D-052, D-058), footer `GitHub · What's missing? Tell me.` with the setup text moved
  into the cheat sheet (D-053, D-058), Options above collapsible player rows on phones (D-056, founder),
  the failed-copy link shown under the tiles (D-057), and a fourteenth event `section_seen` (D-054; the
  by-hand live run shows it in the batch, 28/28). `npm test` green (golden identical, ui 407/407). The
  three proof-of-payment issues (#12/#13/#14) no longer resolve on GitHub (`gh issue view` 2026-12-06:
  "Could not resolve"), so nothing is left to answer there.
- **Earlier (2026-12-06, morning):** **Next build is 1.4, the tip link; the posts (2.5) follow it (D-048).** The founder settled the
  CATAN IP question on 2026-12-06: the tip link goes ahead. Still the founder's before 1.4 ships: the three
  proof-of-payment issues (#12/#13/#14). Everything else the posts need is live as of 2026-12-06 (commits
  `bdb8935`..`eca8689`, deploy `harbormaster-2fbs79xrx`, old host aliased, `verify_live` 10/10, TP-30 green,
  pushed, CI green): Copy link no longer carries the query string (D-042); tagged links
  `https://harbormaster.fyi/?utm_source=reddit` and `?utm_source=bgg` need no code, the real library puts
  `utm_source` on `page_open` (D-043, TP-50 live 27/27); sixth FAQ entry "Any tracking?" with its JSON-LD
  pair (D-044); feedback link `#feedback` to the founder's Google Form with a thirteenth event
  `feedback_click` (D-045, 1.6 is live); `scripts/read_analytics.sh` reads the numbers (D-046). `npm test`
  green (ui 343/343). **A real visitor is recorded:** the founder's iPhone session of 2026-12-06 08:17 UTC is
  in PostHog (Mobile Safari, iOS); events took a few minutes to appear, so a read straight after a visit can
  come back empty. Community rules, both read 2026-12-06: r/Catan allows promotion if the affiliation is
  stated; BGG allows self-promotion only as a single thread in the Press Releases forum, and AI-written text
  must be a small, labelled part of a post, so the founder rewrites the draft in their own words. Post drafts
  are in the vault at `writing/2026-12-05-harbormaster-rcatan-bgg-posts.md`. Search Console (2.6) read
  2026-12-06, block below; the Change of Address from the old host is still to file (founder). Known and
  accepted: a link shared from the phone's own share sheet (not the Copy link button) still carries
  `?utm_source=`, so some friends of Reddit arrivals will be counted as Reddit (D-042). Deferred until a week
  of data: the PostHog reverse proxy (add only if `page_open` is under about 80% of Vercel page views).
- **Earlier (2026-12-05):** **1.2 live 2026-12-05** (`harbormaster-3wb2q5gxa`, commits `51302cb`..`251b2c9`, old host aliased,
  `verify_live` 10/10, TP-30 green; the live page carries the key and the US loader, D-041). Cookieless
  tracking switched on in the PostHog project (792687) by the founder the same evening. **Confirmed end to end 2026-12-05 15:06 UTC:** four events sent
  from the live page by a scripted browser (`page_open`, `board_new`, `players_set`, `theme_toggle`) are
  stored in the project with a `cookieless_…` id, URL without hash, no country; they are test traffic.
  Read events with a HogQL query: `POST https://us.posthog.com/api/projects/792687/query/`, bearer token
  from `~/.config/harbormaster/posthog_personal_key` (founder's personal key, outside the repo). With cookieless on, PostHog does not add country to events, so countries
  still come from Vercel Analytics. Pushed to origin 2026-12-05 (CI green on `d01d241`, all six suites); sitemap lastmod 2026-12-05, live after a second deploy (`harbormaster-hdhnwmdgy`, old host aliased, `verify_live` 10/10). Next: 2.6 (Search Console read), then 2.5 (the
  post, D-040).
- **Earlier:** **Step 1 running.** 1.5 posted 2026-10-29 as issue #20 (`Share board as image`, Koduo AI lane,
  label `bounty-12.60`, thin owner-style text on purpose: the plan step must find the sea ring, themes, fair-mode
  cards and the golden test in the repo docs itself, and did). Plan approved as is 2026-10-29 ~14:30 IST (no edit box);
  PR #21 arrived ~14:45 IST, CI green. Founder review on the branch (six suites + browser exports in both
  themes, maps, modes): 3 must-fix (Board only row broken by the Print span, board text in Times in the PNG,
  file name without players/map) + 3 should-fix; review posted as changes requested and **fixed by the
  founder's session on the branch** (`f916bb5`, ~15:35 IST: 224/224 ui, new checks proven red first, og +
  demo re-rendered, CLAUDE.md entry). CI green, **merged by the founder 2026-10-29 ~15:50 IST** (`06c097b`). **Deployed 2026-10-29 ~16:00 IST** (`harbormaster-7hakzo08k`, old host
  aliased, `verify_live` 10/10, live page serves `#saveImg`, sitemap lastmod 2026-10-29). iOS Safari share-sheet untested. **1.5 is the first Step 1 task complete.** 1.1 to 1.4 not yet posted. Still open from Step 2: pay @bbyy21's $25 credit and the Reddit reply.
- **Next:** the posts (2.5). 1.1 and 1.3 stay Koduo drafts; the remaining Step 2 founder ops run alongside.
  Step 4 gate reads the analytics against the 2026-10-26 baseline on **2026-12-25**.
- **Search Console (2.6, read 2026-12-06 from the founder's browser; last 28 days against the previous 28):**
  `harbormaster.fyi` (Domain property, padfootsush account): clicks 2 (was 0), impressions 94 (was 15),
  CTR 2.1%, average position 8.4 (was 7.7). Every query is the brand: "harbormaster catan" 12
  impressions, "harbor master catan" 10, "catan harbormaster" 6. US 39 impressions and 1 click, Canada
  10, India 5. Pages: 1 indexed, 3 not indexed, all "Page with redirect" (expected: `www` and the old
  hosts). `harbormaster.vercel.app` (URL-prefix property, sushobhith account): clicks 0 (was 9),
  impressions 1 (was 198, of which US 107, Canada 19, UK 11), position was 9.2. Its queries in the
  previous period were generic: "fair catan board generator" (2 clicks, 5 impressions), "fair catan
  board", "most fair catan board", "catan fair board (generator)". **Reading:** both hosts together
  fell from 213 impressions and 9 clicks to 95 and 2. The old host dropped out of Google after the
  redirect, and the new host has so far inherited only the brand queries, not the "fair catan board"
  ones. That is a search-ranking loss from the domain move, not fewer direct visits. It does not explain the December drop in visitors: Google sent about 10 visitors a month before and after, and the loss dates from the late-October move while visits rose through November (see Traffic watch). Next: put both
  properties under one account and file a Change of Address from the old host to the new one (founder,
  steps given 2026-12-06), then read again at the gate.
- **Traffic watch (Vercel Analytics, 2026-11-06 to 2026-12-06, read 2026-12-06 via `vercel api` with
  `filter=`):** visitors fell from about 9 a day in November to 1 to 5 a day from 1 Dec. Nothing on the site
  changed (no deploy between 2026-10-29 and 2026-12-05; the tracking tag is served). The fall has three parts.
  (1) **A US Windows desktop stream ended.** 40 of the month's 81 US visitors were Windows desktop (Chrome 21,
  Edge 19), one page each, no referrer, 1 to 4 every day from 6 to 25 Nov across all hours and weekdays, last
  seen 28 Nov. The October baseline had only 29 desktop visitors from all countries, so this stream began
  after the domain move and the Search Console and Bing submissions. Probably automated (confidence
  moderate; the Hobby plan shows no IP or user agent, so the source is unknown). US phone visitors were 35
  for the month, not 81. (2) **A Thanksgiving-week bump on US phones ended:** 15 in 24 to 30 Nov against
  about 1 a day before, 2 in 1 to 6 Dec. (3) **Phones outside the US fell** from about 4.6 a day to about 2
  from 1 Dec, as small repeat groups went quiet (Germany 23 visitors and 51 views over 13 days, last seen
  28 Nov; Maldives 12; Korea daily until 11 Nov). Six days is too short to call that a trend. Search is not
  the cause (see the Search Console block).
- **Baseline numbers (D-015, Vercel Analytics, 30 days 2026-09-26 to 2026-10-26, read 2026-10-26
  via `vercel api`):** 185 visitors / 254 views, 84% mobile (156 of 185). Countries: IN 68 (37%),
  US 36, CA 30, KR 14, GB 6, ES 6, AU 5, DE 4; 63% of visitors outside India. Referrers: almost all
  direct or unknown; google.com 9, reddit app 3, bing.com 2. Only `/` is ever requested. No custom
  events exist yet, so nothing is known about what visitors do on the page. Read command:
  `vercel api "/v1/query/web-analytics/visits/aggregate?projectId=prj_oja7dumJosgyqpxcTr8StJ15KVvX&teamId=team_4x1sKLrHjPimznzfpf0BkFag&since=...&until=...&by=country" --method GET`.
- **Blockers:** none. Domain, Search Console and Bing done 2026-10-27 (Step 2).

## The thesis, in one line

Nobody will pay for a board generator (every competitor is free and Catan is a trademark, D-001),
so the goal for the next 60 days is reach and quality, with a tip link as a signal. Whether anything
paid is ever built is decided at the Step 4 gate on measured numbers, not on hope.

---

## Step 0 — Docs and the first paid contributor
- **Why:** The plan lived in chat. The repo had a `CLAUDE.md` but no roadmap or decision log, so a
  Koduo task or an `/orchestrate` run had nothing to read.
- **Scope:** this file, `DECISIONS.md` (D-001 to D-007), `TEST_PLAN.md` (existing suites named,
  ids reserved). Founder: pay @bbyy21's $25 credit by hand, `mark-paid` the row.
- **Status:** docs written 2026-10-26. Payment pending (founder).

## Step 1 — Five Koduo tasks, in parallel
Each is one bounty-labelled issue on this repo. Koduo plans it, the AI lane or an outside contributor
builds it, CI verifies, the founder merges. They are chosen to touch different parts of the one-file
app so five PRs can land without conflicting (D-006). Bounty: $12 each (D-010). Issue text is
written the way an owner actually writes one: short, missing details, no acceptance criteria. Koduo's
plan step is what turns it into a spec; the TP ids in `TEST_PLAN.md` are what the founder checks at merge.

| # | Task | Touches | Exit condition |
|---|------|---------|----------------|
| 1.1 | **Installable on phones (PWA).** `manifest.webmanifest`, a service worker that caches `index.html`, the og image and `/fonts/*` (two woff2), `theme_color`/`background_color` for both Night `#0d1311` and Day `#f2eee5`, icons. Works offline once opened. **Live 2026-12-20** as a Koduo AI task (issue #23, PR #24, merge `5bd2ee1`; the CI step and the two icons were added by hand in `361bb95`, because Koduo does not write `.github/workflows/` and the icon script was never run). CI green on the PR and on `main`, `verify_live` 11/11, the manifest, both icons and `sw.js` return 200 on `harbormaster.fyi`. **Differs from this row:** the manifest carries the Day colours only (`#f2eee5`); no Lighthouse run and no install on a real phone yet. **Known problem, open:** `sw.js` serves cache-first from a fixed cache name `harbormaster-v1`, so a returning visitor keeps the `index.html` they first cached; a later deploy reaches them only if `sw.js` itself changes (bump the cache name, or fetch the page network-first). | new files + `<head>` | Lighthouse PWA installable; airplane-mode reload renders a board; `test_page` green. TP-20..22 |
| 1.2 | **Usage analytics. Built in-house, not a Koduo task (D-035).** PostHog US cloud (D-041, reversing the EU host of D-036), cookieless always, every automatic capture off (D-036); own loader, no-op without a key or off `harbormaster.fyi` (D-037). Twelve events (D-038): `page_open` (`shared`, `today`), `board_new`, `board_today`, `board_reroll`, `players_set`, `map_toggle`, `mode_toggle`, `option_toggle`, `link_copy`, `save_image`, `print`, `theme_toggle`; `tip_click` ships with 1.4. No PII, no cookie, no banner, no visible privacy line for now (founder, 2026-12-05). | script tail + a `track()` helper | Each event fires once per click in `test_ui`; TP-23..25 stubbed, TP-48 against the real `array.js`. Live once the founder has created the EU project, switched cookieless on in its settings and pasted the key. |
| 1.3 | **Deploy on merge.** GitHub Action: on push to `main` and CI green, `vercel deploy --prod` then the alias step from `CLAUDE.md`, then a smoke check of `/og-image.png` → 200. Ends the manual two-step. | `.github/workflows/deploy.yml`, docs | A docs-only merge produces a live deploy with the alias moved; `CLAUDE.md` deploy section updated. TP-26 |
| 1.4 | **Tip link.** Footer "Buy me a coffee" (D-004, platform D-009) and one short line under the fairness note, in the Tide layout (D-021). Copy is the founder's (D-005). Element id `#tipLink` so 1.2 can count clicks. **Built in-house and live 2026-12-06** (D-055, D-059): shown after a successful Copy link, Save image or Print instead of under every board; `#tipLinkFoot` in the footer; `#tipLinkTop`, a round cup-with-`$` button in the header left of `#theme`, added the same night (D-060, reversing D-059's "no header icon"); `tip_click` with `place` `action` / `footer` / `top`. | footer HTML + one line under the tiles | Link present in both themes, print layout hides it, `test_ui` asserts id. TP-27, TP-59 |
| 1.6 | **"What's missing?" feedback link.** One link on the page that lets a visitor say what they wanted and did not find. Where it points (a GitHub issue form, a mail link, a form) and every word of it are the founder's (D-005). Added 2026-12-05. If it ships after 1.2, it gets a `feedback_click` event. | one link + one handler | Link present in both themes, hidden in print; `test_ui` asserts its id. **Built in-house 2026-12-05 with 2.5** (D-044, D-045): `What's missing? Tell me.` to a Google Form, `feedback_click`. TP-52. |
| 1.5 | **Share the board as an image.** "Save image" button exports the SVG board (plus the player cards in fair mode) as a PNG for WhatsApp, Reddit and BGG. Include the classic sea ring (a CSS `clip-path` on `.boardwrap`, not part of the SVG) and honour the active theme. Button in the secondary row next to `#today`. Client-side only. | one function + one toolbar button | PNG downloads at 2x, matches the on-screen theme, golden untouched. TP-28..29 |

- **Status:** 1.5 posted 2026-10-29 as #20 (AI solver, `bounty-12.60`; the label carries Koduo's fee on top of
  the D-010 $12). 1.1 posted 2026-12-17 as #23 and merged 2026-12-20 (PR #24, see its row). 1.3 and 1.4 drafted 2026-10-26; 1.4 was then built in-house. **1.2 built in-house 2026-12-05**
  (attended /orchestrate, D-035..D-040 written first; one Opus worktree built `index.html`, the
  `test_ui` section and `test/test_analytics_live.mjs`; one review round, which made `before_send` drop
  the library's own `$set` event). `npm test` green from the landed tree: golden identical, ui 306/306,
  tide, page, balance 100 seeds, assets after re-rendering the previews; TP-48 20/20 against the real
  `array.js`. Key set and deployed the same evening (see Now). 1.6
  (feedback link) live 2026-12-06 (D-045).

## Step 2 — Founder ops and research, same fortnight
Nothing here is code. Order is by what unblocks the most.

1. **Clean the repo front door.** Close #6/#7/#8 naming deleted issue #4. Ask @mortenbruket-max to
   rebase #10 or close it with thanks. Answer #12/#13/#14 once with the @bbyy21 payout as proof and
   close two as duplicates. Reply to redditor_286 that the port bug shipped (drafted 2026-09-23).
2. **Domain (D-008).** `harbormaster.fyi` registered at Porkbun 2026-10-26 (expires 2027-10-26,
   auto-renew on, lock on, WHOIS privacy on). Cutover is the Step 2 orchestrate brief in the vault;
   `vercel.app` stays live and becomes a redirect (D-011, D-012).
3. **Search.** Google Search Console: Domain property `harbormaster.fyi` verified 2026-10-27 by TXT
   record at Porkbun (do not delete that record), under the padfootsush Google account; sitemap
   submitted the same day, first read said "Couldn't fetch"; rechecked 2026-10-28:
   "Success", last read 2026-10-27, 1 page discovered. Bing Webmaster Tools: site imported from Search Console 2026-10-27 (Google
   sign-in, no separate verification); the import carried no sitemap because Google had not read it
   yet, so it was submitted to Bing by hand the same day, status "Processing". **2.3 done.**
4. **Research (deep-research, filed in the vault as `knowledge/pages/board-game-tools-monetisation.md`).**
   Widened 2026-10-27 on the founder's call: the bottom line is traffic, so the question is what
   Harbormaster can become, not only what people pay for. Four parts: (a) which communities serious
   Catan and Eurogame players actually use, found by the research itself, with their self-promotion
   rules and what tool posts got traction there; (b) which features of free board-game tools earned
   real traffic or virality, and which fit a static no-account page; (c) what users of such tools
   actually pay or tip for, with amounts, plus the counter-examples (failed paywalls, trademark
   takedowns); (d) three to five creative product directions ranked by expected traffic, fit, build
   cost and legal risk. **Done 2026-10-27**, filed at vault `knowledge/pages/board-game-tools-monetisation.md`.
   Headline: CatanBoard already ships a 0-100 balance score, so "fair" is table stakes; the strongest
   traffic pattern is a date-seeded daily board with a share card (static fit); CATAN's IP policy
   calls even indirect income commercial exploitation, which puts the tip link (D-004, Step 1.4)
   in question until the founder decides. Feeds Step 3.
5. **Post.** Unblocked 2026-12-06: the tip link (1.4) is live, so D-048's gate is met. One r/Catan post and one BGG thread **once 1.2 is live and collecting** (D-040, 2026-12-05:
   gated on 1.2 only, no longer on all of Step 1). Copy is the founder's.
6. **Read Search Console (added 2026-12-05).** Before the post and again at the gate: Performance for
   the last 28 days against the previous 28 (clicks, impressions, average position, split by country,
   US first) and Pages → indexing status of `/`. This is the one place that can say whether the US drop
   below is a search-ranking change or fewer direct visits; Vercel Analytics cannot. Founder reads it
   (padfootsush Google account); the numbers go in this file's Current State.
   **Read 2026-12-06** (numbers in Current State). Read again at the gate.

- **Status (2026-10-26):** **2.2 shipped.** `harbormaster.fyi` and `www` (308 to apex) added to the
  Vercel project, Porkbun DNS set to Vercel's recommended records (A `216.198.79.1` + `64.29.17.1`,
  CNAME `www` → `52b6af7c1ab1380e.vercel-dns-017.com`), deployed twice the same evening: the first
  deploy (`dpl_GqArofS6…`) left the bare root unredirected on the old hosts, D-016 added explicit
  root rules, second deploy `dpl_EjyAhhDX…` (`harbormaster-ka5ha9p3m`) is live and aliased from
  `harbormaster.vercel.app`. Proof: `scripts/verify_live.sh` 9/9 and TP-30 6/6 against live at
  about 19:40 IST (old-host `#s=abc&p=4` lands on the same board on the new host). Repo side:
  D-011..D-016, every self-URL on the new host, og-image re-rendered, TP-31/32/33 proven red first.
  Commits `46d3913`..`db86734` plus this one are local and not yet pushed. 2.1 sweep, part done
  2026-10-27: PRs #6/#7/#8 closed with the approved text (deleted #4, no server endpoint on a static
  page); #10 closed with thanks. Zero open PRs. Still open: #12/#13/#14 (proof-of-payment questions;
  answered from Koduo once @bbyy21's payout exists, not from here), the Reddit reply (founder posts
  it), the #9 bot-comment edit (declined). 2.3 done 2026-10-27 (see above). 2.4 research not started
  (separate run). 2.5 after Step 1.

## Step 3 — Build what the research says people value
- **Why:** Both previous features people asked for (board-only mode, Seafarers) came from r/Catan.
  Guessing is how hobby projects stay hobby projects.
- **Scope (D-019, 2026-10-27):** product is "the fastest way to set up a fair Catan game, on your
  phone, at the table". 3a **UI revamp**: premium, mobile-first, the link preview (og image and title)
  included; founder picks one of two or three directions from a tappable page, then one /orchestrate
  session builds it. 3b **Today's board**: one button, date-seeded, same board for everyone, no score.
  Step 1 Koduo issues stay unposted until 3a lands.
- **Status:** product decided 2026-10-27 (D-019); visual system "Tide" night/day pair picked the same day
  (D-020, design canvas https://claude.ai/artifact/5HEyuYS5CwvChu3toYVuhb). **3a built 2026-10-27** in one
  attended /orchestrate session: decisions D-021..D-029 first (`6c33e4f`, `a6eff25`, copy approved one string
  at a time), TEST_PLAN rows `09f81da`, then two Opus worktrees: Piece A `index.html` + `test_tide.mjs`
  (`9169361`, 9 min) and Piece B fonts + og card + `test_assets.mjs` (`a317c28`, `623b455`, 4 min);
  orchestrator fixes after the screenshot-vs-canvas review (`36cf3ee` tagline, classic sea ring, copper
  segments, legend contrast; `c811c79` og board fit; `8714e90` centred fairness line, no hairlines on the
  secondary row, the founder's two picks). `npm test` green: golden identical (TP-34), ui 176/176, tide 76
  (TP-35..38), assets 14 (TP-39/40), balance and page clean. **Deployed and pushed by the founder 2026-10-27 evening**, verify_live 10/10, TP-30 green,
  WhatsApp preview checked by the founder. **3b built 2026-10-28** (00:20–01:05 IST, attended /orchestrate): D-030..D-034 written and committed first
  (`9792f49`, `b7a6376`; six copy and scope calls answered one at a time, D-034; tile palette shown live-vs-proposed
  at 390px before the build), then two Opus worktrees: Piece 1 `index.html` + `test_ui` + `test_tide` + og pair
  (`048085a` Today's board, `97dd03f` tiles, 9 min, landed as returned) and Piece 2 CI + README + CONTRIBUTING +
  `test_assets` + demo script + Step 1 drafts (`6fb16e2`..`e73f94e`, 5 min, one wording fix `66c508b`); demo gif
  re-recorded from the landed page `a9a5368`. `npm test` green: golden identical (TP-43), ui 202/202, tide 80
  (TP-47), assets 27 (TP-45/46), page 11, balance clean; TP-41..47 all proven red first. `sitemap.xml` lastmod is
  2026-10-27 (UTC build date; TP-32 forbids a future date). **Deployed and pushed by the founder 2026-10-28 ~01:50 IST**: live page carries `#today` and the D-030
  tokens, og-image 200, old host 308 to the apex, first CI run with all six suites green (1m39s). Sitemap
  lastmod 2026-10-28 live after the second deploy; the live checks all green at ~02:05 IST.

## Step 3c — Phone tidy pass (added 2026-12-06, D-049)
- **Why:** The page drifted from D-020 ("few boxes", "secondary actions in one row") as buttons were
  added. A phone teardown of seven rival generators (2026-12-06) found only BetterSettlers cleaner;
  Uhiyama's row of labelled action tiles is the pattern for our five actions. Ships before 1.4 and the posts.
- **Scope:** (1) five secondary actions as one row of icon tiles (D-050); (2) fairness note shows its
  headline, detail on tap (D-051); (3) legend as three rows (D-052); (4) footer is one line of links, the
  setup text moves into the cheat sheet (D-053); (5) `section_seen` event (D-054). No bottom bar, no new
  feature, no generation change. TP-54..58.
- **Status:** **live 2026-12-06.** Attended /orchestrate: D-049..D-055 committed first (`9733b6b`), one Opus
  worktree built a prototype and the mock-up screenshots (two rounds; the founder asked for Options above
  the players and collapsible player rows, D-056), then the build and tests on go (`a4a2fd2` page, `ea948a9`
  tests, `57639f7` docs, `cc1e051` demo gif, `3d940e4`, `8b34f28` copy D-058). TP-54..58, 60, 61 each proven
  red first. Deployed `harbormaster-anmgjm1ct`, old host aliased, `verify_live` 10/10, TP-30 green,
  `test_analytics_live` 28/28 with `section_seen`. Known: the terrain legend row is two lines at 390px
  (one on desktop), three on Seafarers at 320px.

## Step 4 — The 60-day gate (2026-12-25)
The date stays 60 days from the 2026-10-26 baseline (founder, 2026-12-05), knowing the usage events will
cover only the days since 1.2 went live; visitors and countries cover the whole window.
Three numbers decide it: monthly visitors, share from outside India, and whether a single tip
arrived. If visitors are in the thousands and tips are nonzero, open the paid-tier question, starting
with the trademark (D-001). Otherwise Harbormaster stays a well-made free tool and a Koduo dogfood
repo, which is already worth having.
