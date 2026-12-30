/**
 * Runs the YouTube Playable in a browser under YouTube's published security policy, against a stand-in for its script:
 * start order, saving, mute, pause, odd screen shapes. `--real` uses YouTube's own script, which does little outside YouTube.
 * `SHOTS=dir` keeps pictures.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const REAL = process.argv.includes('--real'), SHOTS = process.env.SHOTS, OUT = 'dist-youtube-test', HOST = 'http://playable.test/', problems = [], check = (ok, what) => { if (!ok) problems.push(what); };
if (spawnSync('npx', ['vite', 'build', '--mode', 'e2e', '--outDir', OUT], { env: { ...process.env, VITE_PORTAL: 'youtube' }, stdio: ['ignore', 'ignore', 'inherit'] }).status) throw new Error('build failed');
const CSP = "default-src 'none'; script-src 'report-sample' 'self' 'unsafe-eval' 'unsafe-inline' blob: https://www.youtube.com/game_api/v0 https://www.youtube.com/game_api/v0/ https://www.youtube.com/game_api/v1 https://www.youtube.com/game_api/v1/; object-src 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self' data: https://fonts.googleapis.com https://fonts.gstatic.com; connect-src 'self' blob: data:; sandbox allow-pointer-lock allow-same-origin allow-scripts; base-uri 'self'; manifest-src 'self'; worker-src 'self' blob:";
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' };
const SDK = `(() => { const log = window.__log = [], on = window.__on = {}; let read = false, audio = window.__audio ?? true;
  window.ytgame = { IN_PLAYABLES_ENV: true, SDK_VERSION: 'test',
    game: { firstFrameReady: () => log.push('frame'), gameReady: () => log.push('ready'), loadData: async () => { await new Promise(r => setTimeout(r, 200)); read = true; log.push('load'); return window.__saved ?? ''; }, saveData: async (d) => { if (!read) throw new Error('too early'); log.push('save'); window.__saved = d; } },
    system: { isAudioEnabled: () => audio, onAudioEnabledChange: f => { on.audio = v => { audio = v; f(v); }; }, onPause: f => { on.pause = f; }, onResume: f => { on.resume = f; }, getLanguage: async () => 'en' },
    ads: { requestInterstitialAd: async () => { log.push('ad'); } }, health: { logError() { log.push('error'); }, logWarning() { log.push('warning'); } } }; })();`;

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
async function open(width, height, { init = () => {}, arg, path = '' } = {}) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(25000);
  page.on('console', (m) => { if (m.type() === 'error' && !/audio device/.test(m.text())) problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  await page.addInitScript(() => { const add = document.addEventListener; window.__watched = []; document.addEventListener = function (t, ...a) { window.__watched.push(t); return add.call(this, t, ...a); }; const C = window.AudioContext; window.AudioContext = class extends C { constructor() { super(); window.__ctx = this; } }; });
  await page.addInitScript(init, arg);
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('https://www.youtube.com/game_api/')) return REAL ? route.continue() : route.fulfill({ contentType: 'text/javascript', body: SDK });
    if (!url.startsWith(HOST)) { if (!/^(data|blob):/.test(url) && !(REAL && /youtube|google|gstatic/.test(url))) problems.push(`outside request: ${url}`); return route.abort(); }
    const name = url.slice(HOST.length) || 'index.html';
    if (name === 'frame') return route.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><iframe src="./index.html" style="border:0;width:0;height:0"></iframe>' });
    return route.fulfill({ contentType: TYPES[name.split('.').pop()] ?? 'text/plain', headers: name.endsWith('.html') ? { 'Content-Security-Policy': CSP } : {}, body: readFileSync(`${OUT}/${name}`) });
  });
  await page.goto(HOST + path);
  return page;
}
const menu = (p) => p.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('loading'));
const show = (p, key, args) => p.evaluate(([key, args]) => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start(key, args); }, [key, args]);
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/yt-${name}.png` }); };

async function flow() {
  const p = await open(844, 390);
  await menu(p);
  check(!(await p.evaluate(() => window.__watched.includes('visibilitychange'))), 'the page is watched for being hidden');
  if (REAL) { console.log("With YouTube's own script:", await p.evaluate(() => JSON.stringify({ version: ytgame.SDK_VERSION, inside: ytgame.IN_PLAYABLES_ENV }))); return; }
  await p.waitForFunction(() => window.__log.includes('ready'));
  check((await p.evaluate(() => window.__log.join())).startsWith('frame,load,ready'), 'start order');
  await show(p, 'Game', { mode: 'classic', levelId: 'farm-1', again: true });
  await p.waitForFunction(() => window.__game.scene.getScene('Game').phase === 'play');
  await p.mouse.click(422, 200);
  await p.waitForFunction(() => window.__ctx?.state === 'running');
  await p.evaluate(() => window.__on.audio(false)); await p.waitForFunction(() => window.__ctx.state === 'suspended');
  await p.mouse.click(422, 200); await p.waitForTimeout(200); check(await p.evaluate(() => window.__ctx.state === 'suspended'), 'a click brings muted sound back');
  await p.evaluate(() => window.__on.audio(true)); await p.waitForFunction(() => window.__ctx.state === 'running');

  await p.keyboard.down('d'); await p.waitForTimeout(400);
  const now = () => p.evaluate(() => { const g = window.__game, s = g.scene.getScene('Game'); return { frame: g.loop.frame, t: s.sim.time, sound: window.__ctx.state, paused: s.paused, move: s.sim.controls.move }; });
  await p.evaluate(() => window.__on.pause()); await p.waitForTimeout(150);
  const a = await now(); await p.keyboard.press('Escape'); await p.mouse.click(422, 180); await p.waitForTimeout(500); const b = await now();
  check(a.frame === b.frame && a.t === b.t && b.paused, `everything stops on pause: ${JSON.stringify([a, b])}`); check(b.sound === 'suspended', 'sound stops on pause');
  await p.keyboard.up('d'); await p.evaluate(() => window.__on.resume()); await p.waitForFunction((f) => window.__game.loop.frame > f + 3, b.frame);
  check((await now()).paused, 'the pause menu waits after YouTube resumes'); await shot(p, 'resumed');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); const c = await now(); check(!c.paused && c.move === 0, 'play goes on with no key stuck');

  await p.evaluate(() => { window.__game.scene.getScene('Game').sim.status = 'won'; }); await p.waitForFunction(() => window.__game.scene.getScene('Game').dialog);
  const saved = await p.evaluate(() => window.__saved);
  check(JSON.stringify(saved).includes('farm-1'), 'a win is saved with YouTube'); check(await p.evaluate(() => localStorage.length === 0), 'nothing is kept in the browser');
  await p.keyboard.press('Enter'); await p.waitForFunction(() => window.__game.scene.getScene('Game').level.id === 'farm-2'); check(await p.evaluate(() => window.__log.includes('ad')), 'the break between levels is offered');
  const again = await open(390, 844, { init: (s) => { window.__saved = s; window.__audio = false; }, arg: saved }); await menu(again);
  check(await again.evaluate(() => !!window.__game && JSON.stringify(window.__saved).includes('farm-1')), 'a save survives the next visit');
  check(await again.evaluate(() => (function has(l) { return l.some((o) => o.text === 'Continue' || (o.list && has(o.list))); })(window.__game.scene.getScene('Menu').children.list)), 'the menu offers to continue');
  await show(again, 'Game', { mode: 'classic', levelId: 'snow-10', again: true }); await again.waitForFunction(() => window.__game.scene.getScene('Game').phase === 'play');
  await again.evaluate(() => { window.__game.scene.getScene('Game').sim.status = 'won'; }); await again.waitForFunction(() => window.__game.scene.getScene('Game').dialog); await again.waitForTimeout(1800); await shot(again, 'last');
}
/** On Android the game starts in a view of no size at all. */
async function nothing() {
  const p = await open(700, 400, { path: 'frame' }), f = p.frames()[1];
  await f.waitForFunction(() => window.__log?.includes('frame')); await p.waitForTimeout(1500);
  await p.evaluate(() => { const i = document.querySelector('iframe'); i.style.width = '700px'; i.style.height = '400px'; });
  await f.waitForFunction(() => window.__log.includes('ready') && window.__game.canvas.getBoundingClientRect().width === 700); await p.waitForTimeout(500); await shot(p, 'from-nothing');
}
async function shapes() {
  const p = await open(400, 400); await menu(p);
  for (const [name, w, h] of [['9x32', 240, 853], ['9x21', 360, 840], ['3x4', 600, 800], ['1x1', 600, 600], ['4x3', 800, 600], ['21x9', 1050, 450], ['32x9', 1280, 360]]) {
    await p.setViewportSize({ width: w, height: h });
    for (const [key, args] of [['Menu', {}], ['Game', { mode: 'classic', levelId: 'farm-3', again: true }]]) {
      await show(p, key, args); await p.waitForTimeout(500);
      const size = await p.evaluate(() => { const r = window.__game.canvas.getBoundingClientRect(); return [r.width, r.height]; }); check(size[0] === w && size[1] === h, `${name}: the canvas is ${size}`);
      await shot(p, `${name}-${key}`);
    }
    if (SHOTS) { await p.evaluate(() => window.__game.scene.getScene('Game').openPause()); await p.waitForTimeout(450); await shot(p, `${name}-Pause`); }
  }
}
for (const r of await Promise.allSettled(REAL ? [flow()] : [flow(), nothing(), shapes()])) if (r.status === 'rejected') problems.push(`${r.reason.message.split('\n')[0]} ${r.reason.stack.match(/test\.mjs:\d+/)?.[0]}`);
await browser.close();
console.log(problems.length ? `FAILED\n- ${[...new Set(problems)].join('\n- ')}` : 'YouTube run passed.');
process.exit(problems.length ? 1 : 0);
