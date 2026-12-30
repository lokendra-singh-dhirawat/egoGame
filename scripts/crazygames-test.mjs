/**
 * Runs the CrazyGames build in a browser, first against a stand-in for their SDK, then with their real one, which works
 * in a "local" way on localhost. `SHOTS=dir` keeps pictures at the frame sizes CrazyGames uses.
 */
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const OUT = 'dist-crazygames-test', PORT = 4189, HOST = `http://localhost:${PORT}/`, SHOTS = process.env.SHOTS, problems = [], check = (ok, what) => { if (!ok) problems.push(what); };
if (spawnSync('npx', ['vite', 'build', '--mode', 'e2e', '--outDir', OUT], { env: { ...process.env, VITE_PORTAL: 'crazygames' }, stdio: ['ignore', 'ignore', 'inherit'] }).status) throw new Error('build failed');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' };
const server = createServer((q, r) => { const n = q.url.split('?')[0].slice(1) || 'index.html'; try { const b = readFileSync(`${OUT}/${n}`); r.writeHead(200, { 'Content-Type': TYPES[n.split('.').pop()] ?? 'text/plain' }).end(b); } catch { r.writeHead(404).end(); } }).listen(PORT);
const SDK = `(() => { const log = window.__log = [], box = window.__box = JSON.parse(sessionStorage.getItem('box') ?? '{}'); window.__fill = false;
  window.CrazyGames = { SDK: { environment: 'crazygames', init: async () => { await new Promise(r => setTimeout(r, 200)); log.push('init'); },
    game: { settings: { muteAudio: false }, addSettingsChangeListener: f => { window.__settings = f; }, gameplayStart: () => log.push('start'), gameplayStop: () => log.push('stop'), loadingStart: () => log.push('loading'), loadingStop: () => log.push('loaded'), reportGameCompletedPercentage: n => log.push('done ' + n) },
    ad: { requestAd: (kind, on) => { log.push('ad ' + kind); window.__ad = on; if (!window.__fill) setTimeout(() => on.adError({ code: 'adCooldown' }), 300); } },
    data: { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; sessionStorage.setItem('box', JSON.stringify(box)); } } } }; })();`;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
async function open(w, h, real = false) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.setDefaultTimeout(25000);
  page.on('console', (m) => { if (m.type() === 'error' && !real && !/audio device/.test(m.text())) problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  await page.addInitScript(() => { const C = window.AudioContext; window.AudioContext = class extends C { constructor() { super(); window.__ctx = this; } }; });
  if (!real) await page.route('https://sdk.crazygames.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK }));
  await page.goto(HOST);
  return page;
}
const G = 'window.__game.scene.getScene("Game")', phase = (p, f) => p.waitForFunction(`window.__game?.scene.getScene("Game")?.scene.isActive() && ${f}`), log = (p) => p.evaluate(() => window.__log.join());
async function flow() {
  const p = await open(907, 510);
  await phase(p, `${G}.phase === "play"`); await p.waitForFunction(() => window.__log.includes('start'));
  check(await log(p) === 'init,loading,loaded,start', `a new player lands in the first level: ${await log(p)}`); check(await p.evaluate(`${G}.level.id === "farm-1"`), 'the first level');
  await p.mouse.click(450, 200); await p.waitForFunction(() => window.__ctx?.state === 'running');
  await p.evaluate(() => window.__settings({ muteAudio: true })); await p.waitForFunction(() => window.__ctx.state === 'suspended'); await p.mouse.click(450, 200); await p.waitForTimeout(200);
  check(await p.evaluate(() => window.__ctx.state === 'suspended'), 'their mute switch wins'); await p.evaluate(() => window.__settings({ muteAudio: false }));
  await p.keyboard.press('p'); await p.waitForFunction(() => window.__log.at(-1) === 'stop'); await p.keyboard.press('p'); await p.waitForFunction(() => window.__log.at(-1) === 'start');
  await p.evaluate(`${G}.sim.lose("spikes")`); await p.waitForFunction(() => window.__log.at(-1) === 'stop'); await phase(p, `${G}.dialog`); await p.keyboard.press('Enter'); await p.waitForFunction(() => window.__log.at(-1) === 'start');
  // An advert is shown: everything holds until it ends.
  const win = async () => { await p.evaluate(`${G}.sim.status = "won"`); await phase(p, `${G}.dialog`); };
  await p.evaluate(() => { window.__fill = true; }); await win(); check((await log(p)).includes('done 3'), 'progress is reported'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => window.__ad); check((await log(p)).split('ad midgame').length === 2, 'one advert is asked for');
  await p.evaluate(() => window.__ad.adStarted()); await p.waitForFunction(() => window.__ctx.state === 'suspended'); const f = await p.evaluate(() => window.__game.loop.frame); await p.waitForTimeout(400);
  check(await p.evaluate((f) => window.__game.loop.frame === f, f), 'the game holds still during an advert'); await p.evaluate(() => window.__ad.adFinished());
  await phase(p, `${G}.level.id === "farm-2" && ${G}.phase === "play"`); await p.waitForFunction(() => window.__ctx.state === 'running');
  // None to show, as always in Basic Launch.
  await p.evaluate(() => { window.__fill = false; }); await win(); await p.keyboard.press('Enter'); await phase(p, `${G}.level.id === "farm-3"`);
  check(await p.evaluate(() => localStorage.length === 0 && JSON.stringify(window.__box).includes('farm-2')), 'progress is kept with CrazyGames only');
  await p.reload(); await p.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('loading'));
  await p.close();
}
async function real() {
  const p = await open(1216, 684, true);
  await phase(p, `${G}.phase === "play"`);
  console.log('Their real SDK says:', await p.evaluate(() => window.CrazyGames.SDK.environment));
  await p.evaluate(`${G}.sim.status = "won"`); await phase(p, `${G}.dialog`);
  check(await p.evaluate(() => JSON.stringify(window.CrazyGames.SDK.data.getItem('save-the-egg/v1')).includes('farm-1')), 'the real SDK keeps progress');
  await p.keyboard.press('Enter'); await phase(p, `${G}.level.id === "farm-2"`);
  await p.close();
}
async function sizes() {
  const p = await open(800, 450); await phase(p, `${G}.phase === "play"`);
  for (const [w, h] of [[800, 450], [821, 462], [1077, 606], [1920, 1080]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForFunction((w) => window.__game.canvas.getBoundingClientRect().width === w, w); await p.waitForTimeout(400);
    // Smallest lettering allowed: 11 px.
    const small = await p.evaluate(() => { const z = window.__game.scene.getScene('Game').view.zoom, out = []; const walk = (l) => l.forEach((o) => { if (o.type === 'Text' && o.visible) out.push(parseFloat(o.style.fontSize) * z * (o.scaleX || 1)); if (o.list) walk(o.list); }); walk(window.__game.scene.getScene('Game').children.list); return Math.min(...out); });
    check(small >= 11, `${w}x${h}: lettering of ${small.toFixed(1)} px`); if (SHOTS) await p.screenshot({ path: `${SHOTS}/cg-${w}x${h}.png` });
  }
}
const jobs = { flow, real, sizes };
// One after another: they run in real time, and software graphics leave too few frames for several at once.
for (const [n, f] of Object.entries(jobs)) if (!process.env.ONLY || process.env.ONLY === n) await f().catch((e) => problems.push(`${n}: ${e.message.split('\n')[0]} ${e.stack.match(/test\.mjs:\d+/)?.[0]}`));
await browser.close(); server.close();
console.log(problems.length ? `FAILED\n- ${[...new Set(problems)].join('\n- ')}` : 'CrazyGames run passed.');
process.exit(problems.length ? 1 : 0);
