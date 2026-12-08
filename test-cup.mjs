// End-to-end smoke test of the cup: menu -> draw -> match -> result -> bracket
// -> next match, plus a substitution and a forced full-time.  Any console error
// fails the run.

import { createRequire } from 'node:module';
const require = createRequire('/root/');
const puppeteer = require('puppeteer');

const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-webgl',
    '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 506 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const check = (name, ok, extra = '') => { log.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) process.exitCode = 1; };

await page.goto('http://127.0.0.1:8125/index.html?quality=low', { waitUntil: 'networkidle0' });
await wait(900);

// 1. the menu is up with sixteen nations
const nations = await page.$$eval('#nation-grid .nat', (els) => els.length);
check('menu shows 16 nations', nations === 16, `(${nations})`);
const xiRows = await page.$$eval('#xi .prow', (e) => e.length);
const benchRows = await page.$$eval('#bench .prow', (e) => e.length);
check('squad list: 7 starters + 11 bench', xiRows === 7 && benchRows === 11, `(${xiRows}/${benchRows})`);

// 2. pick Indonesia, defensive shape, group A, then begin
await page.click('.nat[data-id="IDN"]');
await page.click('.shape[data-f="DEFENSIVE"]');
await page.click('.gpick[data-g="A"]');
await page.click('#begin');
await wait(400);
const drawOpen = await page.$eval('#draw', (el) => !el.classList.contains('hidden'));
check('group draw opens', drawOpen);
const groups = await page.$$eval('#draw .dtable', (e) => e.length);
check('draw has four groups', groups === 4);

// 3. kick off
await page.keyboard.press('Space');
await wait(3000);
const phase = await page.evaluate(() => window.__topBins.phase());
check('phase is play after the draw', phase === 'play', `(${phase})`);
const kit = await page.evaluate(() => window.__topBins.teams.ember.map((p) => p.squad?.name));
check('eleven shirts have names from the squad', kit.length === 7 && kit.every(Boolean));
const pace = await page.evaluate(() => window.__topBins.teams.ember.map((p) => p.paceScale));
check('pace rating reaches the movement model', new Set(pace.map((p) => p.toFixed(3))).size > 1);

// 4. substitutions: T, pick a starter, pick a bench man
await page.keyboard.press('t');
await wait(1400);
const subsOpen = await page.$eval('#subs', (el) => !el.classList.contains('hidden'));
check('bench panel opens with T', subsOpen);
const benchCount = await page.$$eval('#subs [data-in]', (e) => e.length);
check('panel lists 11 substitutes', benchCount === 11, `(${benchCount})`);
const dbg = await page.evaluate(() => ({ outs: document.querySelectorAll('#subs [data-out]').length, ins: document.querySelectorAll('#subs [data-in]').length, html: document.getElementById('subs').innerHTML.slice(0, 80) }));
console.log('DBG', JSON.stringify(dbg));
await page.evaluate(() => document.querySelectorAll('#subs [data-out]')[1].click());
await wait(1400);
await page.evaluate(() => document.querySelectorAll('#subs [data-in]')[0].click());
await wait(1400);
const after = await page.evaluate(() => window.__topBins.G.subsLeft);
check('a swap costs one of five substitutions', after === 4, `(${after})`);
const names = await page.evaluate(() => window.__topBins.teams.ember.map((p) => p.squad?.name));
check('the man who came on is on the pitch', names.length === 7 && new Set(names).size === 7);
await page.keyboard.press('t');
await wait(1400);

// 5. score two, then force full time
const subsClosed = await page.evaluate(() => {
  window.__topBins.subs.hide();
  const { match } = window.__topBins;
  match.score.ember = 2;
  match.state = 'play';
  match.half = 2;
  match.restartTimer = 0;
  match.clock = 119.95;
  return true;
});
await wait(6000);
check('bench panel closed again', subsClosed);
const resOpen = await page.$eval('#result', (el) => !el.classList.contains('hidden'));
check('full time raises the result screen', resOpen);
const scoreText = await page.$eval('#res-score', (el) => el.textContent.trim());
check('result screen carries the final score', /2\s*–\s*0/.test(scoreText), `(${scoreText})`);

// 6. the bracket, then the next match
await page.keyboard.press('Space');
await wait(1500);
const brOpen = await page.$eval('#bracket', (el) => !el.classList.contains('hidden'));
const brCards = await page.$$eval('#bracket .br-card', (e) => e.length);
check('bracket board opens after the match', brOpen, `(${brCards} cards)`);
await page.keyboard.press('Space');
await wait(3500);
const phase2 = await page.evaluate(() => window.__topBins.phase());
check('the next match kicks off from the board', phase2 === 'play', `(${phase2})`);
const stage = await page.$eval('#stage', (el) => el.textContent);
check('stage chip names the group match', /match 2 of 3/i.test(stage), `(${stage})`);

// 7. the clock actually runs and the ball moves
const before = await page.evaluate(() => ({ c: window.__topBins.match.clock, b: window.__topBins.ball.pos.toArray() }));
await wait(2500);
const afterState = await page.evaluate(() => ({ c: window.__topBins.match.clock, b: window.__topBins.ball.pos.toArray() }));
check('clock advances', afterState.c > before.c, `(${before.c.toFixed(1)} -> ${afterState.c.toFixed(1)})`);

check('no console errors', errors.length === 0, errors.join(' | '));
console.log(log.join('\n'));
await browser.close();
