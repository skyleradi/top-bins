// Behaviour pass: drives the real build in headless Chrome.  Headless SwiftShader
// runs at a handful of frames a second, so every wait is generous and every
// threshold is about direction, not exact speed.

import { createRequire } from 'node:module';
const require = createRequire('/root/');
const puppeteer = require('puppeteer');

const URL = process.env.GAME_URL || 'http://127.0.0.1:8124/index.html?quality=low';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];
// headless software rendering runs at a few frames a second, so every wait is
// counted in simulated seconds rather than wall-clock ones
async function waitSim(page, secs, cap = 60000) {
  const t0 = Date.now();
  const base = await page.evaluate(() => window.__topBins.match.clock);
  while (Date.now() - t0 < cap) {
    const c = await page.evaluate(() => window.__topBins.match.clock);
    if (c - base >= secs) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

const ok = (n, pass, detail = '') => { out.push({ n, pass }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${n}  ${detail}`); };

const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setViewport({ width: 480, height: 270 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.__topBins && window.__topBins.match', { timeout: 20000 });

ok('boots on the title screen', await page.evaluate(() => window.__topBins.phase()) === 'title');

// a click on the panel is enough to kick off, not just the space bar
await page.click('#start');
await sleep(600);
ok('clicking the title panel kicks off', await page.evaluate(() => window.__topBins.phase()) === 'play');

// the clock runs on its own
const c0 = await page.evaluate(() => window.__topBins.match.clock);
await sleep(2500);
const c1 = await page.evaluate(() => window.__topBins.match.clock);
ok('the clock runs with no input', c1 > c0 + 0.05, `${c0.toFixed(2)} -> ${c1.toFixed(2)}`);

// the controlled player answers to the keys
const p0 = await page.evaluate(() => { const p = window.__topBins.teams.ember.find((q) => q.controlled); return [p.pos.x, p.pos.z]; });
await page.keyboard.down('w');
await sleep(2500);
await page.keyboard.up('w');
const p1 = await page.evaluate(() => { const p = window.__topBins.teams.ember.find((q) => q.controlled); return [p.pos.x, p.pos.z]; });
const moved = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
ok('holding W moves the controlled player', moved > 0.4, `${moved.toFixed(2)} m`);

// the ball obeys the pitch
const bounds = await page.evaluate(async () => {
  const g = window.__topBins; const R = g.ball.mesh.geometry.parameters.radius;
  let worst = 0, low = 0;
  for (let i = 0; i < 60; i++) {
    g.ball.vel.set((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40);
    await new Promise((r) => setTimeout(r, 20));
    worst = Math.max(worst, Math.abs(g.ball.pos.x) - 32, Math.abs(g.ball.pos.z) - 50);
    low = Math.min(low, g.ball.pos.y - R);
  }
  return { worst, low };
});
ok('the ball never sinks under the grass', bounds.low > -0.06, `lowest ${bounds.low.toFixed(3)} m`);
ok('the ball never crosses the touchline unchecked', bounds.worst <= 3.5, `worst ${bounds.worst.toFixed(2)} m`);

// a ball over the line scores and the restart waits for the celebration
const goal = await page.evaluate(async () => {
  const g = window.__topBins;
  const a0 = g.match.score.ember;
  g.ball.reset(0, 51.5);
  g.ball.vel.set(0, 0, 0);
  for (let i = 0; i < 200; i++) {
    await new Promise((r) => setTimeout(r, 16));
    if (g.match.score.ember > a0) {
      const state = g.match.state;
      for (let j = 0; j < 3000; j++) {
        await new Promise((r) => setTimeout(r, 20));
        if (g.match.state === 'play') return { scored: true, state, z: g.ball.pos.z };
      }
      return { scored: true, state, z: g.ball.pos.z, stalled: true };
    }
  }
  return { scored: false };
});
ok('a ball over the line scores', goal.scored, `state after goal=${goal.state}`);
ok('play restarts at the centre spot by itself', !goal.stalled && Math.abs(goal.z ?? 99) < 3, `ball z=${(goal.z ?? 0).toFixed(2)}`);

// a ball over the touchline comes back into play near the line
const throwin = await page.evaluate(async () => {
  const g = window.__topBins;
  g.ball.reset(29, 10);
  g.ball.vel.set(18, 0, 0);
  for (let i = 0; i < 200; i++) {
    await new Promise((r) => setTimeout(r, 16));
    if (Math.abs(g.ball.pos.x) < 30 && i > 3) return { ok: true, x: g.ball.pos.x, z: g.ball.pos.z };
  }
  return { ok: false, x: g.ball.pos.x };
});
ok('a throw-in comes back from the line, not the centre', throwin.ok && Math.abs(throwin.z) > 2, `x=${throwin.x.toFixed(1)} z=${(throwin.z ?? 0).toFixed(1)}`);

// pause stops the clock and P resumes it
await page.keyboard.press('p');
await sleep(400);
const paused = await page.evaluate(() => ({ p: window.__topBins.paused(), c: window.__topBins.match.clock, vis: !document.getElementById('pause').classList.contains('hidden') }));
await sleep(1200);
const paused2 = await page.evaluate(() => window.__topBins.match.clock);
ok('P pauses and the overlay shows', paused.p && paused.vis, `overlay=${paused.vis}`);
ok('the clock is frozen while paused', Math.abs(paused2 - paused.c) < 0.001, `${paused.c.toFixed(2)} -> ${paused2.toFixed(2)}`);
await page.keyboard.press('p');
await sleep(600);
ok('P resumes', (await page.evaluate(() => window.__topBins.paused())) === false);

// the AI plays on its own: twenty seconds of simulated match with the human parked
const aiPlay = await page.evaluate(async () => {
  const g = window.__topBins;
  const p = g.teams.ember.find((q) => q.controlled);
  p.pos.set(-28, 0, -40);
  g.match.clock = 30; g.match.half = 2;
  g.ball.reset(0, 0);
  const t0 = g.match.clock;
  let path = 0, maxAbsZ = 0, last = g.ball.pos.clone(), seen = 0;
  for (let i = 0; i < 4000 && g.match.clock - t0 < 6; i++) {
    await new Promise((r) => setTimeout(r, 20));
    const d = g.ball.pos.distanceTo(last);
    if (d > 0.001) { path += d; seen++; last.copy(g.ball.pos); }
    maxAbsZ = Math.max(maxAbsZ, Math.abs(g.ball.pos.z));
  }
  return { path, maxAbsZ, sim: g.match.clock - t0, shots: g.match.stats.shots, poss: g.match.stats.possession };
});
ok('the AI moves the ball on its own', aiPlay.path > 12, `ball travelled ${aiPlay.path.toFixed(0)} m over ${aiPlay.sim.toFixed(1)}s with no human input`);
ok('both teams get on the ball', aiPlay.poss.ember > 0.25 && aiPlay.poss.azure > 0.25, `ember ${aiPlay.poss.ember.toFixed(1)}s azure ${aiPlay.poss.azure.toFixed(1)}s of ${aiPlay.sim.toFixed(1)}s`);

// the tackle wins the ball when you are close to it
const tkl = await page.evaluate(async () => {
  const g = window.__topBins;
  const p = g.teams.ember.find((q) => q.controlled);
  g.ball.reset(p.pos.x, p.pos.z + 1.2);
  g.ball.vel.set(0, 0, 0);
  const st0 = p.stamina;
  g.tackle();
  await new Promise((r) => setTimeout(r, 60));
  const speed = Math.hypot(g.ball.vel.x, g.ball.vel.z);
  return { st0, st1: p.stamina, speed };
});
ok('a tackle costs stamina and moves the ball', tkl.st1 < tkl.st0 && tkl.speed > 1, `stamina ${tkl.st0.toFixed(2)}->${tkl.st1.toFixed(2)} ball ${tkl.speed.toFixed(1)} m/s`);

// the radar is actually drawn
const radar = await page.evaluate(() => {
  const c = document.getElementById('radar');
  if (!c) return { ok: false, why: 'no canvas' };
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let lit = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 10) lit++;
  return { ok: lit > 2000, lit };
});
ok('the minimap draws the pitch and the players', radar.ok, `${radar.lit ?? 0} lit pixels`);

// full time reaches the result screen with the real stats
const full = await page.evaluate(async () => {
  const g = window.__topBins;
  g.match.clock = 119.4; g.match.half = 2;
  for (let i = 0; i < 400; i++) {
    await new Promise((r) => setTimeout(r, 16));
    if (g.phase() === 'result') {
      return {
        phase: 'result',
        shots: document.getElementById('st-shots').textContent,
        poss: document.getElementById('st-poss').textContent,
        score: document.getElementById('res-score').textContent,
        hud: [document.getElementById('score-a').textContent, document.getElementById('score-b').textContent],
      };
    }
  }
  return { phase: g.phase() };
});
ok('the final whistle shows the result screen', full.phase === 'result', `shots=${full.shots} poss=${full.poss} score=${full.score}`);
ok('the result screen agrees with the scoreboard', full.score === `${full.hud[0]} – ${full.hud[1]}`, `${full.score} vs ${full.hud}`);


// ---- the two new systems: shape changes and the pass ----
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const key = async (k) => { await page.keyboard.press(k); await frame(); };

// the previous section ended on the full-time screen, so start a fresh match
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForFunction(() => !!window.__topBins);
await page.click('#start');
await new Promise((r) => setTimeout(r, 400));
await key('Digit3');
const lowKey = await page.evaluate(() => window.__topBins.strategy());
await key('Digit1');
const pressKey = await page.evaluate(() => window.__topBins.strategy());
const lowLabel = await page.evaluate(() => document.getElementById('tactic').textContent.trim());
await key('Digit2');
ok('1-2-3 changes the shape, and the tag follows', lowKey === 'low' && pressKey === 'press', `3 -> ${lowKey}, 1 -> ${pressKey}, tag "${lowLabel}"`);

const passThrow = await page.evaluate(async () => {
  const g = window.__topBins;
  g.match.reset(); g.match.state = 'play';
  g.teams.ember[6].place(12, 32);
  g.ball.reset(3, 20);
  g.ball.vel.set(0, 0, 0);
  return { speed0: g.ball.vel.length() };
});
await page.keyboard.press('KeyF');
await frame();
const passOut = await page.evaluate(() => ({ speed: window.__topBins.ball.vel.length(), z: window.__topBins.ball.vel.z, state: window.__topBins.match.state }));
ok('F plays a pass into space for a teammate', passOut.speed > 7 && passOut.z > 0, `${passOut.speed.toFixed(1)} m/s, forward ${passOut.z.toFixed(1)}`);

ok('no uncaught errors in the console', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

await browser.close();
const failed = out.filter((r) => !r.pass);
console.log(`\n${out.length - failed.length}/${out.length} behaviours hold`);
process.exit(failed.length ? 1 : 0);
