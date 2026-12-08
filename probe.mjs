// Probe: is the AI actually playing?  Parks the human and logs what the other
// thirteen players do with a ball sitting at the centre spot.
import { createRequire } from 'node:module';
const require = createRequire('/root/');
const puppeteer = require('puppeteer');
const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setViewport({ width: 480, height: 270 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:8124/index.html', { waitUntil: 'networkidle0' });
await page.waitForFunction('window.__topBins && window.__topBins.match');
await page.keyboard.press('Space');
await new Promise((r) => setTimeout(r, 800));

await page.evaluate(() => {
  const g = window.__topBins;
  g.teams.ember.find((q) => q.controlled).pos.set(-30, 0, -45);
  g.ball.reset(0, 0);
});

for (let i = 0; i < 12; i++) {
  const s = await page.evaluate(() => {
    const g = window.__topBins;
    const near = (k) => {
      const ps = g.teams[k].filter((p) => !p.isKeeper).map((p) => p.pos.distanceTo(g.ball.pos));
      return Math.min(...ps).toFixed(1);
    };
    const azFwd = g.teams.azure.filter((p) => !p.isKeeper).map((p) => p.pos.z.toFixed(1)).join(',');
    return {
      phase: g.phase(), state: g.match.state, paused: g.paused(), clock: g.match.clock.toFixed(2),
      ball: [g.ball.pos.x.toFixed(1), g.ball.pos.z.toFixed(1)].join(','),
      speed: Math.hypot(g.ball.vel.x, g.ball.vel.z).toFixed(1),
      nearEmb: near('ember'), nearAzu: near('azure'),
      azZ: azFwd,
      near: ['ember', 'azure'].map((k) => g.teams[k]
        .filter((p) => !p.isKeeper)
        .sort((a, b) => a.pos.distanceTo(g.ball.pos) - b.pos.distanceTo(g.ball.pos))[0])
        .map((p) => `${p.team}:${p.role}${p.controlled ? '*' : ''} d=${p.pos.distanceTo(g.ball.pos).toFixed(1)} vel=${p.vel.length().toFixed(1)} tgt=${p.target ? Math.hypot(p.target.x - g.ball.pos.x, p.target.z - g.ball.pos.z).toFixed(1) : '-'}`),
    };
  });
  console.log(i, JSON.stringify(s));
  await new Promise((r) => setTimeout(r, 500));
}
await browser.close();
