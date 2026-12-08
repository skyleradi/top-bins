// Screenshot harness: drives the game in headless Chrome (puppeteer), sets a
// deterministic viewport, waits for the shot mode to settle, and saves each
// screenshot named in shots.json.  Also collects console errors so a broken
// module is loud instead of a blank image.
//
//   node shoot.mjs               # all shots
//   node shoot.mjs goal card     # just these

import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';

const require = createRequire('/root/');
const puppeteer = require('puppeteer');

const BASE = process.env.BASE ?? 'http://127.0.0.1:8125';
const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url)));
const only = process.argv.slice(2);
const outDir = new URL('./screenshots/', import.meta.url);
mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });

const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

for (const shot of shots) {
  if (only.length && !only.some((o) => shot.name.includes(o))) continue;
  errors.length = 0;
  const url = `${BASE}/index.html${shot.query ?? `?shot=${shot.name}`}`;
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
  // let the first render and any texture upload settle
  await new Promise((r) => setTimeout(r, 700));
  const file = new URL(shot.name, outDir).pathname;
  await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
  console.log(`${shot.name}  ${errors.length ? 'ERRORS: ' + errors.join(' | ') : 'ok'}`);
}
await browser.close();
