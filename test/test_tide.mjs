// Step 3a "Tide" revamp checks: TP-35 (theme), TP-36 (ids + strings), TP-37 (390px layout),
// TP-38 (text contrast). Usage: node test/test_tide.mjs <repoDir>
import { chromium } from 'playwright';

const dir = process.argv[2];
const url = hash => `file://${dir}/index.html${hash}`;
const browser = await chromium.launch();

function check(cond, msg) {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  if (!cond) process.exitCode = 1;
}
const ready = page => page.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 5000 }).catch(() => {});

const NIGHT = 'rgb(13, 19, 17)', DAY = 'rgb(242, 238, 229)';
const META = { [NIGHT]: '#0d1311', [DAY]: '#f2eee5' };
const LABEL = { [NIGHT]: 'Switch to day mode', [DAY]: 'Switch to night mode' };
const themeState = page => page.evaluate(() => ({
  bg: getComputedStyle(document.body).backgroundColor,
  meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null,
  label: document.getElementById('theme')?.getAttribute('aria-label') ?? null,
  title: document.getElementById('theme')?.getAttribute('title') ?? null,
  stored: (() => { try { return localStorage.getItem('hm-theme'); } catch (_) { return 'ERR'; } })(),
}));
function themeChecks(s, want, label, screen = true) {
  check(s.bg === want, `TP-35 ${label}: body background ${want} (${s.bg})`);
  check(s.meta === META[want], `TP-35 ${label}: meta theme-color ${META[want]} (${s.meta})`);
  if (screen) check(s.label === LABEL[want] && s.title === LABEL[want],
    `TP-35 ${label}: #theme aria-label/title "${LABEL[want]}" (${s.label} / ${s.title})`);
}

// ---------- TP-35: theme follows the system, toggle overrides and persists, print is Day ----------
{
  for (const [scheme, want] of [['dark', NIGHT], ['light', DAY]]) {
    const ctx = await browser.newContext({ colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto(url('#s=gamenite&p=4')); await ready(page);
    themeChecks(await themeState(page), want, `system ${scheme}`);
    await ctx.close();
  }
  const ctx = await browser.newContext({ colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.goto(url('#s=gamenite&p=4')); await ready(page);
  const hasToggle = await page.$('#theme');
  if (hasToggle) await page.click('#theme');
  let s = await themeState(page);
  themeChecks(s, DAY, 'dark system after #theme click');
  check(s.stored === 'light', `TP-35 localStorage["hm-theme"] is "light" after click (${s.stored})`);
  await page.reload(); await ready(page);
  themeChecks(await themeState(page), DAY, 'after reload');
  if (hasToggle) await page.click('#theme');
  s = await themeState(page);
  themeChecks(s, NIGHT, 'second click back to night');
  check(s.stored === 'dark', `TP-35 localStorage["hm-theme"] is "dark" after second click (${s.stored})`);
  await ctx.close();

  const pctx = await browser.newContext({ colorScheme: 'dark' });
  const pp = await pctx.newPage();
  await pp.goto(url('#s=gamenite&p=4')); await ready(pp);
  await pp.emulateMedia({ media: 'print' });
  await pp.waitForTimeout(250); // let matchMedia('print') change listeners run
  themeChecks(await themeState(pp), DAY, 'print in a dark context', false);
  check(await pp.evaluate(() => ['theme', 'methodCard'].every(id => {
    const e = document.getElementById(id); return e && getComputedStyle(e).display === 'none';
  })), 'TP-35 print hides #theme and #methodCard');
  await pctx.close();
}

// ---------- TP-36: D-024 ids and strings ----------
{
  const page = await browser.newPage();
  await page.goto(url('#s=gamenite&p=4')); await ready(page);
  const r = await page.evaluate(() => {
    const ids = ['newBoard', 'reroll', 'noPorts', 'allRes', 'copy', 'print', 'map', 'players', 'mode',
      'seedLabel', 'board', 'fairCard', 'playerCards', 'methodCard', 'theme', 'options', 'tipLinkTop' /* D-060 */];
    const tag = id => document.getElementById(id)?.tagName.toLowerCase() ?? null;
    const texts = id => [...document.querySelectorAll(`#${id} button`)].map(b => b.textContent.trim()).join(',');
    const txt = id => document.getElementById(id)?.textContent.trim() ?? null;
    return {
      tags: Object.fromEntries(ids.map(id => [id, tag(id)])),
      map: texts('map'), players: texts('players'), mode: texts('mode'),
      seg: ['map', 'players', 'mode'].every(id => document.getElementById(id)?.classList.contains('seg')),
      reroll: txt('reroll'), copy: txt('copy'), newBoard: txt('newBoard'),
      fold: document.getElementById('methodCard')?.matches('details.fold') ?? false,
      summary: document.querySelector('#methodCard > summary')?.textContent.trim() ?? null,
      optionsLbl: document.querySelector('#options .lbl')?.textContent.trim() ?? null,
      tagline: document.querySelector('header p')?.textContent.trim() ?? null,
    };
  });
  const wantTags = { newBoard: 'button', reroll: 'button', noPorts: 'button', allRes: 'button', copy: 'button',
    print: 'button', theme: 'button', board: 'svg' };
  for (const [id, t] of Object.entries(r.tags))
    check(t !== null && (!wantTags[id] || wantTags[id] === t), `TP-36 #${id} exists${wantTags[id] ? ` as <${wantTags[id]}>` : ''} (${t})`);
  check(r.seg, 'TP-36 #map, #players, #mode are .seg groups');
  check(r.map === 'Classic,Seafarers', `TP-36 #map buttons "Classic,Seafarers" (${r.map})`);
  check(r.players === '3,4,5,6', `TP-36 #players buttons "3,4,5,6" (${r.players})`);
  check(r.mode === 'Fair settlements,Board only', `TP-36 #mode buttons "Fair settlements,Board only" (${r.mode})`);
  check(r.reroll === 'Re-draw spots', `TP-36 #reroll text "Re-draw spots" (${r.reroll})`);
  check(r.copy === 'Copy link', `TP-36 #copy text "Copy link" (${r.copy})`);
  check(r.newBoard === 'New board', `TP-36 #newBoard text "New board" (${r.newBoard})`);
  check(r.fold && r.summary === 'Cheat sheet', `TP-36 #methodCard is details.fold with summary "Cheat sheet" (${r.summary})`);
  check(r.optionsLbl === 'Options', `TP-36 options row label "Options" (${r.optionsLbl})`);
  check(r.tagline === 'Fair setup for Catan', `TP-36 tagline "Fair setup for Catan" (${r.tagline})`);
  await page.close();
}

// ---------- TP-37: 390x844, board first and large, no horizontal scroll ----------
for (const p of [4, 6]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(url(`#s=gamenite&p=${p}`)); await ready(page);
  const r = await page.evaluate(() => {
    window.scrollTo(0, 0);
    const b = document.getElementById('board').getBoundingClientRect();
    return { w: b.width, bottom: b.bottom, sw: document.documentElement.scrollWidth };
  });
  check(r.w >= 340, `TP-37 ${p}p: #board width >= 340 (${r.w.toFixed(1)})`);
  check(r.bottom <= 844, `TP-37 ${p}p: #board bottom <= 844 at scrollY 0 (${r.bottom.toFixed(1)})`);
  check(r.sw <= 390, `TP-37 ${p}p: scrollWidth <= 390 (${r.sw})`);
  await page.close();
}

// ---------- TP-38: WCAG contrast in both schemes ----------
for (const scheme of ['dark', 'light']) {
  const page = await browser.newPage({ colorScheme: scheme, viewport: { width: 390, height: 844 } });
  await page.goto(url('#s=gamenite&p=4')); await ready(page);
  const rows = await page.evaluate(() => {
    const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null;
      const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { rgb: v.slice(0, 3), a: v.length > 3 ? v[3] : 1 }; };
    const lum = ([r, g, b]) => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const ground = el => { for (let e = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) return c.rgb; } return [255, 255, 255]; };
    const out = [];
    const add = (name, el) => {
      if (!el) { out.push({ name, missing: true }); return; }
      const cs = getComputedStyle(el);
      out.push({ name, ratio: ratio(parse(cs.color).rgb, ground(el)), size: parseFloat(cs.fontSize), weight: +cs.fontWeight || 400 });
    };
    add('.covers text', document.querySelector('.covers'));
    add('.lbl', document.querySelector('.lbl'));
    add('tagline', document.querySelector('header p'));
    add('#newBoard', document.getElementById('newBoard'));
    add('#reroll', document.getElementById('reroll'));
    add('fairness line', document.querySelector('#fairCard .fl') || document.getElementById('fairCard'));
    add('.player .head b', document.querySelector('.player .head b'));
    add('#seedLabel', document.getElementById('seedLabel'));
    add('legend 6/8 pill', document.querySelector('.legend .tokpill'));
    add('pressed segment', document.querySelector('.seg button[aria-pressed="true"]'));
    document.getElementById('tipLine').hidden = false; // TP-27/D-055: measure the after-action link as shown
    add('tip link (after action)', document.querySelector('#tipLink span'));
    add('tip link (footer)', document.querySelector('#tipLinkFoot span'));
    const nums = [...document.querySelectorAll('#board text')].filter(t => t.getAttribute('font-size') === '15');
    for (const [name, t] of [['token number (plain)', nums.find(t => !['6', '8'].includes(t.textContent))],
                              ['token number (6/8)', nums.find(t => ['6', '8'].includes(t.textContent))]]) {
      if (!t) { out.push({ name, missing: true }); continue; }
      const circle = t.previousElementSibling;
      const cs = getComputedStyle(t);
      out.push({ name, ratio: ratio(parse(cs.fill).rgb, parse(getComputedStyle(circle).fill).rgb),
        size: parseFloat(cs.fontSize), weight: +cs.fontWeight || 400 });
    }
    return out;
  });
  for (const r of rows) {
    if (r.missing) { check(false, `TP-38 ${scheme}: ${r.name} present`); continue; }
    const large = r.size >= 24 || (r.size >= 18.66 && r.weight >= 700);
    const need = large ? 3.0 : 4.5;
    check(r.ratio >= need, `TP-38 ${scheme}: ${r.name} contrast ${r.ratio.toFixed(2)} >= ${need} (${large ? 'large-text rule' : 'normal-text rule'}, ${r.size}px/${r.weight})`);
  }
  await page.close();
}

// ---------- TP-47 (D-030): tiles read as Catan ----------
// Water is blue (HSL hue 195-235) and every tile pair is at least CIE76 dE 20 apart in Lab,
// except wheat/gold (>= 15; the sparkle on gold carries the rest). Both schemes.
{
  const TILES = ['wood', 'sheep', 'wheat', 'brick', 'ore', 'desert', 'seahex', 'gold'];
  const hexRgb = h => { const s = h.replace('#', ''); const f = s.length === 3 ? s.split('').map(c => c + c).join('') : s;
    return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16) / 255); };
  const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lab = h => {
    const [r, g, b] = hexRgb(h).map(lin);
    const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
    const Y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b) / 1.0;
    const Z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
    const f = t => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
    const [fx, fy, fz] = [X, Y, Z].map(f);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  };
  const dE = (a, b) => { const [p, q] = [lab(a), lab(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const hue = h => {
    const [r, g, b] = hexRgb(h); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return 0;
    const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (x * 60 + 360) % 360;
  };
  for (const scheme of ['dark', 'light']) {
    const ctx = await browser.newContext({ colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto(url('#s=gamenite&p=4')); await ready(page);
    const tok = await page.evaluate(names => Object.fromEntries(names.map(n =>
      [n, getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim()])), TILES);
    const wh = hue(tok.seahex);
    check(wh >= 195 && wh <= 235, `TP-47 ${scheme}: water hue ${wh.toFixed(0)}° within 195–235 (--seahex ${tok.seahex})`);
    let min = null, bad = 0;
    for (let i = 0; i < TILES.length; i++) for (let j = i + 1; j < TILES.length; j++) {
      const [a, b] = [TILES[i], TILES[j]];
      const d = dE(tok[a], tok[b]);
      const need = (a === 'wheat' && b === 'gold') ? 15 : 20;
      if (d < need) bad++, check(false, `TP-47 ${scheme}: ${a}/${b} dE ${d.toFixed(1)} >= ${need} (${tok[a]} vs ${tok[b]})`);
      if (!min || d < min.d) min = { a, b, d };
    }
    check(!bad, `TP-47 ${scheme}: ${28 - bad}/28 tile pairs clear their dE floor; minimum ${min.a}/${min.b} dE ${min.d.toFixed(1)}`);
    await ctx.close();
  }
}

// ---------- Step 3c layout: TP-54 (tiles), TP-56 (legend), TP-60 (order, one hairline) at phone widths ----------
for (const w of [390, 320]) {
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto(url('#s=gamenite&p=4')); await ready(page);
    const r = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('.row-sec .btn')].map(b => {
        const x = b.getBoundingClientRect(), t = b.querySelector('.tl').getBoundingClientRect();
        return { top: Math.round(x.top), w: x.width, h: x.height, lblInside: t.left >= x.left - 0.5 && t.right <= x.right + 0.5 };
      });
      const rows = [...document.querySelectorAll('.legend > .lrow')].map(row => {
        const l = row.querySelector(':scope > .lbl'), it = row.querySelector(':scope > .items');
        const lr = l.getBoundingClientRect(), ir = it.getBoundingClientRect();
        return { lbl: l.textContent.trim(), left: lr.right <= ir.left + 0.5, top: lr.top, bottom: ir.bottom };
      });
      const bw = (s, side) => parseFloat(getComputedStyle(document.querySelector(s))[`border${side}Width`]) || 0;
      return { tiles, rows, sw: document.documentElement.scrollWidth,
        rules: { optTop: bw('#options', 'Top'), optBottom: bw('#options', 'Bottom'), cardsTop: bw('#playerCards', 'Top'),
          firstPlayerTop: bw('#playerCards > .player:first-child', 'Top'), lastPlayerBottom: bw('#playerCards > .player:last-child', 'Bottom'),
          legendTop: bw('.legend', 'Top') } };
    });
    const tag = `${w}px ${scheme}`;
    check(r.tiles.length === 5 && new Set(r.tiles.map(t => t.top)).size === 1, `TP-54 ${tag}: five tiles on one top edge (${r.tiles.map(t => t.top)})`);
    check(r.tiles.every(t => t.w >= 44 && t.h >= 44), `TP-54 ${tag}: every tile >= 44x44 (${r.tiles.map(t => `${t.w.toFixed(0)}x${t.h.toFixed(0)}`)})`);
    check(r.tiles.every(t => t.lblInside), `TP-54 ${tag}: every label inside its tile`);
    check(r.sw <= w, `TP-54 ${tag}: no horizontal scroll (scrollWidth ${r.sw})`);
    check(JSON.stringify(r.rows.map(x => x.lbl)) === '["Terrain","Ports","Tokens"]', `TP-56 ${tag}: three .lrow labelled Terrain, Ports, Tokens (${r.rows.map(x => x.lbl)})`);
    check(r.rows.every(x => x.left), `TP-56 ${tag}: each label left of its items`);
    check(r.rows.every((x, i) => i === 0 || x.top >= r.rows[i - 1].bottom - 0.5), `TP-56 ${tag}: no two labels on one line (each row starts below the previous one)`);
    const ru = r.rules;
    check(ru.optTop === 1 && ru.optBottom === 0 && ru.cardsTop === 0 && ru.firstPlayerTop === 1,
      `TP-60 ${tag}: one hairline between tiles and options and one between options and the first player (${JSON.stringify(ru)})`);
    check(ru.lastPlayerBottom === 1 && ru.legendTop === 0, `TP-60 ${tag}: one hairline between the last player and the legend`);
    await ctx.close();
  }
}
for (const w of [390, 320]) {
  const page = await browser.newPage({ viewport: { width: w, height: 844 } });
  // file:// resolves the root-relative font URL outside the checkout.
  await page.route('**/fonts/manrope-latin.woff2', route => route.fulfill({ path: `${dir}/fonts/manrope-latin.woff2` }));
  await page.goto(url('#s=gamenite&p=4')); await ready(page);
  await page.evaluate(() => document.fonts.ready);
  const sea = () => page.evaluate(() => [...document.querySelectorAll('.legend .sea-only')].map(e => e.checkVisibility()));
  // D-058: one visible line, including the last item even if the row clips overflow.
  const terrain = async board => {
    const tr = await page.evaluate(() => {
      const group = document.querySelector('.legend .lrow:first-child .items');
      const items = [...group.children].filter(e => e.checkVisibility());
      const bounds = group.getBoundingClientRect();
      const rects = items.map(e => e.getBoundingClientRect());
      return {
        texts: items.map(e => e.textContent.trim()),
        tops: new Set(rects.map(r => Math.round(r.top))).size,
        fits: rects.every((r, i) => r.left >= bounds.left - 0.5 && r.right <= bounds.right + 0.5 &&
          r.right <= innerWidth && items[i].scrollWidth <= items[i].clientWidth),
      };
    });
    check(tr.tops === 1 && tr.fits, `TP-56 ${board} ${w}px: terrain fits on one line without clipping`);
    return tr;
  };
  let tr = await terrain('classic');
  check(JSON.stringify(tr.texts) === '["Wood","Brick","Wheat","Sheep","Ore","Desert"]', `TP-56 classic: terrain items are Wood, Brick, Wheat, Sheep, Ore, Desert (${tr.texts})`);
  check((await sea()).every(v => !v), 'TP-56 classic: legend .sea-only items hidden');
  await page.click('#map button[data-map="sea"]');
  check((await sea()).every(v => v), 'TP-56 Seafarers: legend .sea-only items shown');
  tr = await terrain('Seafarers');
  check(JSON.stringify(tr.texts) === '["Wood","Brick","Wheat","Sheep","Ore","Desert","Gold","Sea"]', `TP-56 Seafarers: terrain items add Gold, Sea (${tr.texts})`);
  await page.close();
}

// ---------- TP-59 layout: no horizontal scroll with the tip line shown ----------
for (const w of [390, 320]) {
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, colorScheme: scheme, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage();
    await page.goto(url('#s=gamenite&p=4')); await ready(page);
    await page.click('#copy');
    await page.waitForFunction(() => !document.getElementById('tipLine').hidden, null, { timeout: 5000 }).catch(() => {});
    const r = await page.evaluate(() => {
      const a = document.getElementById('tipLink').getBoundingClientRect(), t = document.querySelector('.row-sec').getBoundingClientRect(),
        o = document.getElementById('options').getBoundingClientRect();
      return { shown: !document.getElementById('tipLine').hidden, sw: document.documentElement.scrollWidth,
        h: a.height, fh: document.getElementById('tipLinkFoot').getBoundingClientRect().height,
        between: a.top >= t.bottom && a.bottom <= o.top, centre: Math.abs((a.left + a.right) / 2 - innerWidth / 2) };
    });
    check(r.shown && r.sw <= w, `TP-59 ${w}px ${scheme}: tip line shown, no horizontal scroll (scrollWidth ${r.sw})`);
    check(r.between, `TP-59 ${w}px ${scheme}: tip link sits between the tiles and #options`);
    check(r.h >= 44 && r.fh >= 44, `TP-59 ${w}px ${scheme}: both tip links are at least 44px tall to tap (${r.h.toFixed(0)}, ${r.fh.toFixed(0)})`);
    check(r.centre <= 2, `TP-59 ${w}px ${scheme}: icon + text centred as one unit (off by ${r.centre.toFixed(1)}px)`);
    await ctx.close();
  }
}

// ---------- TP-37 / D-060: the header fits with two round controls at 390 and 320 ----------
for (const w of [390, 320]) {
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto(url('#s=gamenite&p=4')); await ready(page);
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect();
      const lines = s => { const e = document.querySelector(s); return Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)); };
      const h = box('header'), top = box('#tipLinkTop'), th = box('#theme'), br = box('header .brand');
      return { sw: document.documentElement.scrollWidth, hRight: h.right, h1: lines('header h1'), tag: lines('header p'),
        top: [top.width, top.height], theme: [th.width, th.height], gap: th.left - top.right, brandRight: br.right, topLeft: top.left,
        order: [...document.querySelector('header').children].map(e => e.id || e.className) };
    });
    const tag = `${w}px ${scheme}`;
    check(r.sw <= w && r.hRight <= w, `TP-37 ${tag}: header has no horizontal overflow (scrollWidth ${r.sw})`);
    check(r.h1 === 1 && r.tag === 1, `TP-37 ${tag}: wordmark and tagline each on one line (${r.h1}, ${r.tag})`);
    check(r.top[0] >= 44 && r.top[1] >= 44 && r.theme[0] >= 44 && r.theme[1] >= 44, `TP-37 ${tag}: #tipLinkTop and #theme both >= 44x44 (${r.top}, ${r.theme})`);
    check(r.gap >= 8, `TP-37 ${tag}: at least 8px between #tipLinkTop and #theme (${r.gap.toFixed(1)}px)`);
    check(r.topLeft >= r.brandRight, `TP-37 ${tag}: #tipLinkTop does not overlap the wordmark`);
    check(JSON.stringify(r.order) === '["brand","tipLinkTop","theme"]', `TP-37 ${tag}: header order brand, #tipLinkTop, #theme (${r.order})`);
    await ctx.close();
  }
}

// ---------- D-060: the $ sits in the middle of the mug body with even clearance (viewBox units) ----------
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(url('#s=gamenite&p=4')); await ready(page);
  const g = await page.evaluate(() => {
    const m = document.querySelector('#tipLinkTop svg .mug'), u = document.querySelector('#tipLinkTop svg .usd');
    if (!m || !u) return null;
    const a = m.getBBox(), b = u.getBBox();
    return { dx: (b.x + b.width / 2) - (a.x + a.width / 2), dy: (b.y + b.height / 2) - (a.y + a.height / 2),
      l: b.x - a.x, r: a.x + a.width - b.x - b.width, t: b.y - a.y, b: a.y + a.height - b.y - b.height };
  });
  check(!!g, 'D-060 #tipLinkTop icon has a .mug body and a .usd group');
  if (g) {
    check(Math.abs(g.dx) <= 0.3 && Math.abs(g.dy) <= 0.3, `D-060 $ centred on the mug body within 0.3 units (dx ${g.dx.toFixed(3)}, dy ${g.dy.toFixed(3)})`);
    check(Math.min(g.l, g.r, g.t, g.b) >= 1.5, `D-060 $ inset from the mug body by >= 1.5 units on every side (l ${g.l.toFixed(2)}, r ${g.r.toFixed(2)}, t ${g.t.toFixed(2)}, b ${g.b.toFixed(2)})`);
  }
  await page.close();
}

await browser.close();
process.exit(process.exitCode || 0);
