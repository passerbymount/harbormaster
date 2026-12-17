// PWA tests: TP-20 (manifest linked and valid) and TP-21 (service worker registers;
// second load with network blocked renders the board).
// Usage: node test/test_pwa.mjs "$PWD"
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

// Start a local HTTP server serving the repo root.
const server = createServer((req, res) => {
  let pathname = req.url.split('?')[0];
  if (pathname === '/') pathname = '/index.html';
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
  // Test name used for T1 manifest check
  check(
    manifestHref !== null && manifestHref.endsWith('manifest.webmanifest'),
    `TP-20 link[rel=manifest] href ends with manifest.webmanifest (${manifestHref})`
  );

  const appleHref = await page.evaluate(() => {
    const el = document.querySelector('link[rel="apple-touch-icon"]');
    return el ? el.href : null;
  });
  // Test name used for T1 apple-touch-icon check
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

  // T3 offline: block all network requests and reload — board should still draw from SW cache.
  await page.route('**/*', route => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  // Give the SW time to respond and the app to render.
  await page.waitForTimeout(4000);
  const polygons = await page.evaluate(() =>
    document.querySelectorAll('#board polygon').length
  ).catch(() => 0);
  check(polygons > 0,
    `TP-21 board renders offline after priming load with network blocked (polygon count: ${polygons})`);

  await ctx.close();
}

await browser.close();
server.close();

console.log(`\n${pass + fail} checks: ${pass} passed, ${fail} failed.`);
process.exit(process.exitCode || 0);
