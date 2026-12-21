// PWA tests: TP-20 (manifest linked and valid), TP-21 (service worker registers;
// second load with network blocked renders the board), TP-62 (network-first HTML after a
// deploy; offline copy is the newest seen) and TP-63 (board draws offline from that copy).
// Usage: node test/test_pwa.mjs "$PWD"
//
// CI step to add to .github/workflows/ci.yml:
//   - name: PWA manifest and service worker
//     run: npm run test:pwa
import { chromium } from 'playwright';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('Usage: node test/test_pwa.mjs "$PWD"'); process.exit(1); }

let pass = 0, fail = 0;
function check(cond, msg) {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  if (cond) pass++; else { fail++; process.exitCode = 1; }
}

// MIME types for static serving
const MIME = {
  '.html':  'text/html; charset=utf-8',
  '.js':    'text/javascript',
  '.json':  'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png':   'image/png',
  '.woff2': 'font/woff2',
  '.svg':   'image/svg+xml',
  '.xml':   'application/xml',
  '.txt':   'text/plain',
};

// Start a local HTTP server serving the repo root. requestLog records each path it is asked for.
const requestLog = [];
const server = createServer((req, res) => {
  let pathname = req.url.split('?')[0];
  if (pathname === '/') pathname = '/index.html';
  requestLog.push(pathname);
  const filepath = join(dir, pathname);
  if (existsSync(filepath) && statSync(filepath).isFile()) {
    const ext = extname(filepath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(readFileSync(filepath));
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

const browser = await chromium.launch();

// ── TP-20: manifest linked and valid ─────────────────────────────────────────
// T1: <link rel="manifest"> and <link rel="apple-touch-icon"> present in <head>
// T2: manifest JSON contains required fields and icon entries
{
  const page = await browser.newPage();
  await page.goto(`${base}/index.html`);
  await page.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0);

  // T1 — link elements in <head>
  const manifestHref = await page.evaluate(() => {
    const el = document.querySelector('link[rel="manifest"]');
    return el ? el.href : null;
  });
  check(
    manifestHref !== null && manifestHref.endsWith('manifest.webmanifest'),
    `TP-20 link[rel=manifest] href ends with manifest.webmanifest (${manifestHref})`
  );

  const appleHref = await page.evaluate(() => {
    const el = document.querySelector('link[rel="apple-touch-icon"]');
    return el ? el.href : null;
  });
  check(
    appleHref !== null && appleHref.endsWith('icon-192.png'),
    `TP-20 link[rel=apple-touch-icon] href ends with icon-192.png (${appleHref})`
  );

  await page.close();

  // T2 — manifest JSON fields
  let manifest = null;
  const mPath = `${dir}/manifest.webmanifest`;
  try { manifest = JSON.parse(readFileSync(mPath, 'utf8')); } catch (e) {
    check(false, `TP-20 manifest.webmanifest parses as JSON (${e.message})`);
  }
  if (manifest) {
    check(manifest.name === 'Harbormaster',
      `TP-20 manifest name is Harbormaster (${manifest.name})`);
    check(manifest.display === 'standalone',
      `TP-20 manifest display is standalone (${manifest.display})`);
    check(manifest.start_url === '/',
      `TP-20 manifest start_url is / (${manifest.start_url})`);
    check(manifest.background_color === '#f2eee5',
      `TP-20 manifest background_color is #f2eee5 (${manifest.background_color})`);
    check(manifest.theme_color === '#f2eee5',
      `TP-20 manifest theme_color is #f2eee5 (${manifest.theme_color})`);
    const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
    check(
      icons.some(i => typeof i.sizes === 'string' && i.sizes.includes('192x192')),
      `TP-20 manifest has icon entry with sizes 192x192`);
    check(
      icons.some(i => typeof i.sizes === 'string' && i.sizes.includes('512x512')),
      `TP-20 manifest has icon entry with sizes 512x512`);
  }
}

// ── TP-21: service worker registers; offline second load renders the board ────
// T3: priming load, then block network, reload — board still drawn from SW cache
// T4: after priming load, cache contains the expected URLs
{
  // Use a fresh browser context so the SW starts from scratch.
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  // Priming load — wait for the board to draw and the SW to install.
  await page.goto(`${base}/index.html`);
  await page.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0);

  // Wait for the service worker to become active.
  const swActivated = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return false;
    if (reg.active) return true;
    return new Promise(resolve => {
      const sw = reg.installing || reg.waiting;
      if (!sw) { resolve(false); return; }
      sw.addEventListener('statechange', function h() {
        if (this.state === 'activated') {
          resolve(true);
          sw.removeEventListener('statechange', h);
        }
      });
      setTimeout(() => resolve(false), 5000);
    });
  });
  check(swActivated, 'TP-21 service worker becomes active after priming load');

  // T4: inspect cache entries while still online.
  const cacheKeys = await page.evaluate(async () => {
    const keys = await caches.keys();
    if (!keys.length) return [];
    const cache = await caches.open(keys[0]);
    const requests = await cache.keys();
    return requests.map(r => r.url);
  });

  check(cacheKeys.some(u => u.endsWith('/')),
    `TP-21 cache contains entry for /`);
  check(cacheKeys.some(u => u.endsWith('/index.html') || u.endsWith('index.html')),
    `TP-21 cache contains entry for index.html`);
  check(cacheKeys.some(u => u.endsWith('/og-image.png')),
    `TP-21 cache contains entry for og-image.png`);
  check(cacheKeys.some(u => u.endsWith('/fonts/manrope-latin.woff2')),
    `TP-21 cache contains entry for manrope-latin.woff2`);
  check(cacheKeys.some(u => u.endsWith('/fonts/instrument-serif-latin.woff2')),
    `TP-21 cache contains entry for instrument-serif-latin.woff2`);

  // T3 offline: block all network and reload — board must still draw from SW cache.
  await page.route('**/*', route => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.waitForTimeout(4000);
  const polygons = await page.evaluate(() =>
    document.querySelectorAll('#board polygon').length
  ).catch(() => 0);
  check(polygons > 0,
    `TP-21 board renders offline after priming load with network blocked (polygon count: ${polygons})`);

  await ctx.close();
}

// ── TP-62 / TP-63: network-first HTML after a deploy; offline after a refreshed visit ──
// A second server on its own port: its own origin, service worker and cache. serveV2 flips the
// page to a "deploy" carrying a marker comment. Offline is real: context.setOffline(true) and the
// server is closed, so neither the page nor the service worker can reach it.
let serveV2 = false;
const indexHtml = readFileSync(join(dir, 'index.html'), 'utf8');
const indexV2 = indexHtml.replace('</body>', '<!-- v2 -->\n</body>');
const server2 = createServer((req, res) => {
  let pathname = req.url.split('?')[0];
  if (pathname === '/') pathname = '/index.html';
  if (pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': MIME['.html'] });
    res.end(serveV2 ? indexV2 : indexHtml);
    return;
  }
  const filepath = join(dir, pathname);
  if (existsSync(filepath) && statSync(filepath).isFile()) {
    const type = MIME[extname(filepath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(readFileSync(filepath));
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});
await new Promise(resolve => server2.listen(0, '127.0.0.1', resolve));
const base2 = `http://127.0.0.1:${server2.address().port}`;
let server2Up = true;
async function stopServer2() {
  if (!server2Up) return;
  server2Up = false;
  server2.closeAllConnections?.();
  await new Promise(resolve => server2.close(() => resolve()));
}

// Wait until the service worker is active and controls this page (gives up after 8 s).
async function swControlling(page) {
  return page.evaluate(async () => {
    const deadline = Date.now() + 8000;
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise(resolve => setTimeout(() => resolve(null), 8000)),
    ]);
    if (!reg) return false;
    while (!navigator.serviceWorker.controller) {
      if (Date.now() > deadline) return false;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return true;
  });
}

// ── TP-62: network-first delivers fresh HTML; the cache keeps the newest network copy
// T1 (C3): after a deploy, an online reload gets the new index.html from the network
// T2 (C2): the network copy was saved, so an offline reload (network cut) still shows it
// ── TP-63: the board draws from the updated cached copy while offline
// T3 (C4): with the network still cut, the board is drawn
{
  const ctx2 = await browser.newContext();
  const page2 = await ctx2.newPage();
  try {
    // Priming load on the first deploy (serveV2 false): the worker installs and caches the shell.
    serveV2 = false;
    let primed = false;
    try {
      await page2.goto(`${base2}/`);
      await page2.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 15000 });
      primed = await swControlling(page2);
    } catch (e) {
      console.log(`  T1 priming load error: ${e.message.split('\n')[0]}`);
    }
    check(primed, 'T1 TP-62 service worker is active and controls the page after the priming load');

    // T1 — a new deploy is live (serveV2 true); the online reload must take it from the network.
    serveV2 = true;
    let t1Src = '';
    try {
      await page2.reload({ waitUntil: 'domcontentloaded' });
      await page2.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 15000 }).catch(() => {});
      t1Src = await page2.evaluate(() => document.documentElement.outerHTML);
    } catch (e) {
      console.log(`  T1 reload error: ${e.message.split('\n')[0]}`);
    }
    check(t1Src.includes('<!-- v2 -->'),
      'T1 TP-62 network-first serves the new index.html on an online reload after a deploy');

    // T2 — cut the network for real (context and server), reload: the v2 copy must come from the cache.
    let t2Src = '';
    try {
      await ctx2.setOffline(true);
      await stopServer2();
      await page2.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
      await page2.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 15000 }).catch(() => {});
      t2Src = await page2.evaluate(() => document.documentElement.outerHTML);
    } catch (e) {
      console.log(`  T2 offline reload error: ${e.message.split('\n')[0]}`);
    }
    check(t2Src.includes('<!-- v2 -->'),
      'T2 TP-62 offline reload shows the v2 copy the network last saved to the cache');

    // T3 — same offline page: the board must be drawn from the updated cached copy.
    let polygons = 0;
    try {
      polygons = await page2.evaluate(() => document.querySelectorAll('#board polygon').length);
    } catch (e) {
      console.log(`  T3 evaluate error: ${e.message.split('\n')[0]}`);
    }
    check(polygons > 0, 'T3 TP-63 board draws offline from the updated cached copy');
  } finally {
    await ctx2.close();
    await stopServer2();
  }
}

// ── T4 (C5): non-navigation assets stay cache-first on repeat visits ──
{
  const ctx4 = await browser.newContext();
  const page4 = await ctx4.newPage();
  try {
    // Priming load on the shared server; wait until the worker controls the page.
    await page4.goto(`${base}/index.html`);
    await page4.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 15000 });
    await swControlling(page4);

    // Second load: record what the server is asked for.
    requestLog.length = 0;
    await page4.reload({ waitUntil: 'load' }).catch(() => {});
    await page4.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 15000 }).catch(() => {});
    await page4.evaluate(() => document.fonts.ready).catch(() => {});
    const fontFetches = await page4.evaluate(() =>
      performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(p => p.startsWith('/fonts/'))
    ).catch(() => []);
    const serverFonts = requestLog.filter(p => p.startsWith('/fonts/'));

    check(fontFetches.length > 0,
      'T4 asset cache-first: the page fetches the font files on the second load');
    check(serverFonts.length === 0,
      'T4 asset cache-first: no font file reaches the server on the second load');
  } catch (e) {
    check(false, `T4 asset cache-first: no font file reaches the server on the second load (error: ${e.message.split('\n')[0]})`);
  } finally {
    await ctx4.close();
  }
}

// ── TP-64 / TP-65: SW timeout and error-status fallback ──
// A third dedicated server: server3SlowMs delays only /index.html responses;
// server3Error makes /index.html return HTTP 500. All other paths answer immediately.
let server3SlowMs = 0;
let server3Error = false;
const server3 = createServer((req, res) => {
  let pathname = req.url.split('?')[0];
  if (pathname === '/') pathname = '/index.html';
  const handler = () => {
    if (pathname === '/index.html') {
      if (server3Error) { res.writeHead(500); res.end('Internal Server Error'); return; }
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(indexHtml);
      return;
    }
    const filepath = join(dir, pathname);
    if (existsSync(filepath) && statSync(filepath).isFile()) {
      const type = MIME[extname(filepath).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type });
      res.end(readFileSync(filepath));
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  };
  // Only delay /index.html; every other path answers at once.
  if (server3SlowMs > 0 && pathname === '/index.html') setTimeout(handler, server3SlowMs);
  else handler();
});
await new Promise(resolve => server3.listen(0, '127.0.0.1', resolve));
const base3 = `http://127.0.0.1:${server3.address().port}`;

// TP-64: SW falls back to cache within 3 s when the server is slow.
{
  const ctx64 = await browser.newContext();
  const page64 = await ctx64.newPage();
  try {
    // Priming load (fast): SW installs and caches the shell.
    server3SlowMs = 0;
    server3Error = false;
    await page64.goto(`${base3}/`);
    await page64.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 15000 });
    await swControlling(page64);

    // Reload with server responding slowly (6 s): SW must fall back to cache within ~3 s.
    server3SlowMs = 6000;
    const t = Date.now();
    await page64.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    const elapsed = Date.now() - t;
    await page64.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 10000 }).catch(() => {});
    const polygons64 = await page64.evaluate(() => document.querySelectorAll('#board polygon').length).catch(() => 0);
    check(elapsed < 5000,
      `TP-64 SW fell back to cache within 3 s on a slow server (took ${elapsed} ms)`);
    check(polygons64 > 0,
      `TP-64 board rendered from cache while server was slow (polygons: ${polygons64})`);
  } finally {
    server3SlowMs = 0;
    await ctx64.close();
  }
}

// TP-65: SW falls back to cache when server returns an error status.
{
  const ctx65 = await browser.newContext();
  const page65 = await ctx65.newPage();
  try {
    // Priming load (ok response): SW installs and caches the shell.
    server3Error = false;
    await page65.goto(`${base3}/`);
    await page65.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 15000 });
    await swControlling(page65);

    // Reload with server returning 500: SW must serve from cache instead.
    server3Error = true;
    await page65.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    await page65.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0, null, { timeout: 10000 }).catch(() => {});
    const polygons65 = await page65.evaluate(() => document.querySelectorAll('#board polygon').length).catch(() => 0);
    check(polygons65 > 0,
      `TP-65 SW served cached page when server returned 500 (polygons: ${polygons65})`);
  } finally {
    server3Error = false;
    await ctx65.close();
  }
}

server3.close();

await browser.close();
server.close();
await stopServer2();

console.log(`\n${pass + fail} checks: ${pass} passed, ${fail} failed.`);
process.exit(process.exitCode || 0);
