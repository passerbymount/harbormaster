// Step 3a asset checks (D-025, D-027, D-028): TP-39 self-hosted fonts, TP-40 link preview image; TP-53 read_analytics.sh guards.
// Usage: node test/test_assets.mjs "$PWD"
import { chromium } from 'playwright';
import { readFileSync, existsSync, statSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
const dir = process.argv[2];
const browser = await chromium.launch();

function check(cond, msg) {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  if (!cond) process.exitCode = 1;
}

const GOOGLE = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const FAMILIES = ['Manrope', 'Instrument Serif'];

// TP-39 (D-025): no request to Google Fonts; @font-face for both families points at files under fonts/
// that exist on disk and load in document.fonts.
{
  const src = readFileSync(`${dir}/index.html`, 'utf8');
  for (const g of GOOGLE) check(!src.includes(g), `TP-39 index.html source does not mention ${g}`);

  const page = await browser.newPage();
  const requests = [];
  page.on('request', r => requests.push(r.url()));
  // index.html says url(/fonts/x) (root-relative, right for the deployed site). Opened from file://
  // that resolves to file:///fonts/x, which is not the repo, so serve /fonts/* from <repo>/fonts/
  // here; the route is registered before navigation so the very first font request is caught.
  await page.route(u => u.protocol === 'file:' && u.pathname.startsWith('/fonts/'), route => {
    const p = `${dir}${new URL(route.request().url()).pathname}`;
    return existsSync(p) ? route.fulfill({ path: p, contentType: 'font/woff2' }) : route.fulfill({ status: 404, body: '' });
  });
  await page.goto(`file://${dir}/index.html`);
  await page.waitForFunction(() => document.querySelectorAll('#board polygon').length > 0);
  await page.evaluate(() => document.fonts.ready);

  const bad = requests.filter(u => { try { return GOOGLE.includes(new URL(u).hostname); } catch { return false; } });
  check(bad.length === 0, `TP-39 no request to ${GOOGLE.join(' or ')} during load (${requests.length} requests${bad.length ? `; offending: ${bad.join(', ')}` : ''})`);

  const rules = await page.evaluate(() => [...document.styleSheets]
    .flatMap(s => { try { return [...s.cssRules]; } catch { return []; } })
    .filter(r => r instanceof CSSFontFaceRule)
    .map(r => ({
      family: r.style.getPropertyValue('font-family').replace(/["']/g, '').trim(),
      urls: [...r.style.getPropertyValue('src').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)]
        .map(m => new URL(m[1], document.baseURI).href),
    })));
  check(rules.length >= 2, `TP-39 at least two @font-face rules (${rules.length})`);

  for (const fam of FAMILIES) {
    const mine = rules.filter(r => r.family === fam);
    check(mine.length > 0, `TP-39 @font-face rule for ${fam} (${mine.length})`);
    for (const r of mine) for (const href of r.urls) {
      // Accept /fonts/x (root-relative) or <repo>/fonts/x (document-relative); map either to <repo>/fonts/x.
      const path = new URL(href).pathname;
      const rel = path.startsWith(`${dir}/fonts/`) ? path.slice(dir.length) : path;
      const disk = `${dir}${rel}`;
      check(rel.startsWith('/fonts/') && existsSync(disk), `TP-39 ${fam} src ${href} maps to an existing file under fonts/ (${disk})`);
    }
    // document.fonts.check() is also true when NO face matches the family, so the loaded status of a
    // real FontFace for the family is asserted too; that half is what fails without @font-face.
    const st = await page.evaluate(async f => {
      let error = null;
      try { await document.fonts.load(`16px "${f}"`); } catch (e) { error = String(e); } // rejects if the file 404s
      return {
        error,
        check: document.fonts.check(`16px "${f}"`),
        statuses: [...document.fonts].filter(x => x.family.replace(/["']/g, '') === f).map(x => x.status),
      };
    }, fam);
    check(st.statuses.includes('loaded'), `TP-39 ${fam} FontFace reports loaded in document.fonts (${JSON.stringify(st.statuses)}${st.error ? `; load: ${st.error}` : ''})`);
    check(st.check === true, `TP-39 document.fonts.check('16px "${fam}"') is true after load`);
  }
  await page.close();
}

// TP-40 (D-027): og-image.png is exactly 1200x630; outside CI it is not older than docs/og-card.html.
{
  const og = `${dir}/og-image.png`;
  let w = null, h = null;
  try { ({ width: w, height: h } = PNG.sync.read(readFileSync(og))); } catch (e) { console.log(`     pngjs: ${e.message}`); }
  check(w === 1200 && h === 630, `TP-40 og-image.png parses and is 1200x630 (${w}x${h})`);
  if (process.env.CI) {
    console.log('SKIP TP-40 mtime half: CI is set and git checkout does not preserve mtimes (D-028)');
  } else {
    const pm = statSync(og).mtimeMs, cm = statSync(`${dir}/docs/og-card.html`).mtimeMs;
    check(pm >= cm, `TP-40 og-image.png mtime ${new Date(pm).toISOString()} >= docs/og-card.html mtime ${new Date(cm).toISOString()} (re-run scripts/render-og.mjs if not)`);
  }
}

// TP-45 (D-033): every test:* script except test:quick runs in CI
{
  const scripts = Object.keys(JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')).scripts || {})
    .filter(k => /^test:/.test(k) && k !== 'test:quick' && k !== 'test:pwa');
  const ci = readFileSync(`${dir}/.github/workflows/ci.yml`, 'utf8');
  check(scripts.length > 0, `TP-45 package.json has test:* scripts besides test:quick (${scripts.join(', ')})`);
  for (const name of scripts) {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    check(new RegExp(`^\\s*run:\\s*npm run ${esc}\\s*$`, 'm').test(ci), `TP-45 .github/workflows/ci.yml has a "run: npm run ${name}" step`);
  }
}

// TP-46 (D-032, D-033): previews are current and nothing under docs/assets is orphaned
{
  const assetsDir = `${dir}/docs/assets`;
  const docs = ['README.md', 'docs/og-card.html'];
  // README says docs/assets/x; og-card.html sits in docs/ and says assets/x. Both mean docs/assets/x.
  const referenced = new Set();
  for (const f of docs) {
    for (const m of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/(?:docs\/)?assets\/([\w.-]+)/g)) referenced.add(m[1]);
  }
  // (a) every referenced asset exists
  for (const name of referenced) {
    check(existsSync(`${assetsDir}/${name}`), `TP-46 docs/assets/${name} (referenced by ${docs.join(' or ')}) exists`);
  }
  // (b) no png or gif under docs/assets is unreferenced by README.md, docs/og-card.html or scripts/*
  const scriptsDir = `${dir}/scripts`;
  const corpus = [...docs.map(f => `${dir}/${f}`), ...readdirSync(scriptsDir).map(f => `${scriptsDir}/${f}`)]
    .filter(p => statSync(p).isFile())
    .map(p => readFileSync(p, 'utf8'))
    .join('\n');
  const images = readdirSync(assetsDir).filter(f => /\.(png|gif)$/i.test(f)).sort();
  for (const name of images) {
    check(corpus.includes(name), `TP-46 docs/assets/${name} is referenced by README.md, docs/og-card.html or scripts/ (else it is an orphan: delete it)`);
  }
  // (c) outside CI, each referenced png or gif is not older than index.html
  if (process.env.CI) {
    console.log('SKIP TP-46 mtime half: CI is set and git checkout does not preserve mtimes (D-028)');
  } else {
    const sec = p => Math.floor(statSync(p).mtimeMs / 1000);
    const page = sec(`${dir}/index.html`);
    for (const name of [...referenced].filter(n => /\.(png|gif)$/i.test(n) && existsSync(`${assetsDir}/${n}`)).sort()) {
      const a = sec(`${assetsDir}/${name}`);
      check(a >= page, `TP-46 docs/assets/${name} mtime ${new Date(a * 1000).toISOString()} >= index.html mtime ${new Date(page * 1000).toISOString()} (re-run scripts/render-og.mjs and scripts/make-demo-gif.mjs if not)`);
    }
  }
}

// TP-53 (D-046): scripts/read_analytics.sh validates dates before anything else, never leaks the key, and
// sends HogQL bodies. No network: the endpoint is a closed local port or a server started here.
{
  const script = `${dir}/scripts/read_analytics.sh`;
  const SENT = 'SENTINEL_KEY_9f3a';
  const CLOSED = 'http://127.0.0.1:9/';
  const tmp = mkdtempSync(join(tmpdir(), 'hm-tp53-'));
  const keyFile = join(tmp, 'key');
  writeFileSync(keyFile, `  ${SENT}\n`);
  const env = extra => ({ ...process.env, HM_POSTHOG_KEY_FILE: keyFile, HM_POSTHOG_URL: CLOSED, ...extra });
  const run = (args, extra = {}) => spawnSync(script, args, { env: env(extra), encoding: 'utf8', timeout: 30000 });
  const runAsync = (args, extra = {}) => new Promise(resolve => {
    const p = spawn(script, args, { env: env(extra) });
    let stdout = '', stderr = '';
    p.stdout.on('data', d => { stdout += d; });
    p.stderr.on('data', d => { stderr += d; });
    p.on('error', e => resolve({ status: null, stdout, stderr: `${stderr}spawn error: ${e.code}` }));
    p.on('close', status => resolve({ status, stdout, stderr }));
  });
  const text = readFileSync(script, 'utf8');
  check(!/set\s+-x/.test(text) && !/set\s+-[a-z]*x/.test(text), 'TP-53 script has no set -x');
  const prefix = ['phx', '_'].join(''); // built, so this file never holds the literal either
  check(!text.includes(prefix), `TP-53 script does not contain the personal-key prefix ${prefix}`);
  check((statSync(script).mode & 0o111) !== 0, 'TP-53 script is executable');
  const leak = r => `${r.stdout}${r.stderr}`.includes(SENT);

  // A server that counts requests; bad dates must exit 2 before any request (the closed port would fail anyway).
  let hits = 0;
  const guard = createServer((q, s) => { hits++; s.end('{}'); });
  await new Promise(r => guard.listen(0, '127.0.0.1', r));
  const guardUrl = `http://127.0.0.1:${guard.address().port}/`;
  for (const bad of ['2026-13', "2026-12-01'; drop"]) {
    const r = await runAsync([bad], { HM_POSTHOG_URL: guardUrl });
    check(r.status === 2, `TP-53 bad date ${JSON.stringify(bad)} exits 2 (${r.status}; ${r.stderr.trim().slice(0, 100)})`);
    const r2 = await runAsync(['2026-12-01', bad], { HM_POSTHOG_URL: guardUrl });
    check(r2.status === 2, `TP-53 bad TO date ${JSON.stringify(bad)} exits 2 (${r2.status})`);
  }
  check(hits === 0, `TP-53 no request made for bad dates (${hits} requests)`);

  const r3 = run(['2026-12-01', '2026-12-02', '2026-12-03']);
  check(r3.status === 2, `TP-53 three args exit 2 (${r3.status})`);

  const missing = join(tmp, 'no-such-key');
  const r4 = await runAsync(['2026-12-01'], { HM_POSTHOG_KEY_FILE: missing, HM_POSTHOG_URL: guardUrl });
  check(r4.status === 1 && r4.stderr.includes(missing), `TP-53 missing key file exits 1 and stderr names it (${r4.status}; ${r4.stderr.trim()})`);
  check(hits === 0, `TP-53 no request made without a key file (${hits} requests)`);
  guard.close();

  const r5 = run(['2026-12-01', '2026-12-02']);
  check(r5.status !== 0 && r5.status !== null, `TP-53 closed port exits non-zero (${r5.status})`);
  check(!leak(r5), 'TP-53 closed port: sentinel key not in stdout or stderr');

  // Local server: mode 401 echoes the key back; mode 200 answers every query with one row.
  let mode = 401;
  const seen = [];
  const srv = createServer((q, s) => {
    let b = '';
    q.on('data', d => { b += d; });
    q.on('end', () => {
      seen.push({ auth: q.headers.authorization, body: b });
      s.setHeader('Content-Type', 'application/json');
      if (mode === 401) { s.statusCode = 401; s.end(JSON.stringify({ detail: `Invalid key ${SENT} (${SENT})` })); }
      else s.end(JSON.stringify({ columns: ['event', 'count()'], results: [['page_open', 3]] }));
    });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/`;

  const r6 = await runAsync(['2026-12-01', '2026-12-02'], { HM_POSTHOG_URL: url });
  check(r6.status === 1, `TP-53 401 exits 1 (${r6.status})`);
  check(r6.stderr.includes('[key]') && !leak(r6), `TP-53 401: stderr masks the echoed key as [key] and output has no sentinel (${r6.stderr.trim().slice(0, 160)})`);
  check(seen.length >= 1 && seen[0].auth === `Bearer ${SENT}`, `TP-53 server saw "Bearer <sentinel>" (${seen.length ? (seen[0].auth === `Bearer ${SENT}` ? 'yes' : 'other value') : 'no request'})`);
  let body = null;
  try { body = JSON.parse(seen[0]?.body ?? ''); } catch {}
  check(body?.query?.kind === 'HogQLQuery' && /^select\b/i.test(body?.query?.query ?? ''), `TP-53 request body is {"query":{"kind":"HogQLQuery","query":"select ..."}} (${(seen[0]?.body ?? '').slice(0, 80)})`);

  mode = 200; seen.length = 0;
  const r7 = await runAsync(['2026-12-01', '2026-12-02'], { HM_POSTHOG_URL: url });
  check(r7.status === 0, `TP-53 200 exits 0 (${r7.status}; ${r7.stderr.trim().slice(0, 100)})`);
  check(r7.stdout.includes('page_open') && /\b3\b/.test(r7.stdout), 'TP-53 200: stdout shows page_open and 3');
  check(seen.length === 4, `TP-53 200: four requests (${seen.length})`);
  check(!leak(r7), 'TP-53 200: sentinel key not in stdout or stderr');
  srv.close();
  rmSync(tmp, { recursive: true, force: true });
}

await browser.close();
