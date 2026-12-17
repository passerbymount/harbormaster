// Generates icon-192.png and icon-512.png from the SVG favicon in index.html.
// Uses only Playwright (already installed — no new npm dependencies).
// Usage: node scripts/make-icons.mjs "$PWD"
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const dir = process.argv[2] || process.cwd();

// Read the SVG data-URI from index.html <link rel="icon">.
const html = readFileSync(`${dir}/index.html`, 'utf8');
const match = html.match(/<link rel="icon" href="(data:image\/svg\+xml,[^"]*)">/);
if (!match) {
  console.error('Could not find <link rel="icon" href="data:image/svg+xml,..."> in index.html');
  process.exit(1);
}
const svgDataUri = match[1];
// Decode percent-encoded SVG
const svgText = decodeURIComponent(svgDataUri.replace('data:image/svg+xml,', ''));

// Serve a minimal local HTTP page so we can use canvas.
const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(`<!doctype html><html><body></body></html>`);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${port}/`);

const SIZES = [192, 512];
for (const size of SIZES) {
  const pngData = await page.evaluate(async ({ svgText, size }) => {
    const blob = new Blob([svgText], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);
    // Return base64-encoded PNG
    const dataUrl = canvas.toDataURL('image/png');
    URL.revokeObjectURL(url);
    return dataUrl.split(',')[1];
  }, { svgText, size });

  const buf = Buffer.from(pngData, 'base64');
  const outPath = `${dir}/icon-${size}.png`;
  writeFileSync(outPath, buf);
  console.log(`Written: ${outPath} (${buf.length} bytes)`);
}

await browser.close();
server.close();
console.log('Done.');
