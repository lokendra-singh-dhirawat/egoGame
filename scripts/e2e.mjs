/**
 * Plays the built game in a real browser. All 40 levels are run from start to nest with key presses and mouse
 * strokes on phone-sized screens (`--portrait` for upright ones), then touch, menus, modes and saving are tried
 * on a phone. Any console error fails the run. `SHOTS=dir` keeps pictures; `ONLY=farm-3,phone` picks parts.
 */
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { chromium, devices } from 'playwright';

const PORTRAIT = process.argv.includes('--portrait'), PORT = PORTRAIT ? 4188 : 4187, OUT = PORTRAIT ? 'dist-e2e-portrait' : 'dist-e2e', URL = `http://localhost:${PORT}/`, SHOTS = process.env.SHOTS, ONLY = process.env.ONLY?.split(',');
const sh = (args) => new Promise((done, fail) => spawn('npx', args, { stdio: 'ignore' }).on('exit', (c) => (c ? fail(new Error(`${args.join(' ')} failed`)) : done())));
await sh(['vite', 'build', '--mode', 'e2e', '--outDir', OUT]);
const server = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--outDir', OUT, '--port', `${PORT}`, '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { await fetch(URL); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }

const tapes = JSON.parse(readFileSync('tests/tapes.json', 'utf8')), browsers = [], problems = [], notes = [];
const check = (ok, what) => { if (!ok) problems.push(what); };

async function open(options, saved) {
  // A browser each, because pages in one browser queue for the same graphics process.
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  browsers.push(browser);
  const context = await browser.newContext(options);
  if (saved) await context.addInitScript((s) => { if (!localStorage.length) localStorage.setItem('save-the-egg/v1', s); }, JSON.stringify(saved));
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('console', (m) => { if (/AudioContext encountered an error from the audio device/.test(m.text())) return; if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver|swiftshader|AudioContext/i.test(m.text()))) problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.stack}`));
  await page.goto(URL);
  // The loading picture lies over the game a moment longer, and would take the first press.
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('loading'));
  return page;
}
const scene = (page, key) => page.waitForFunction((k) => { const s = window.__game.scene.getScene(k); return s.scene.isActive() && !s.cameras.main.fadeEffect.isRunning; }, key);
const start = async (page, args, freeze = false) => {
  await page.evaluate(([a, freeze]) => { const g = window.__game; g.loop.wake(); if (freeze) g.scene.getScene('Game').events.once('create', () => { const s = g.scene.getScene('Game'); s.phase = 'hold'; }); for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Game', { again: true, ...a }); }, [args, freeze]);
  await page.waitForFunction((a) => { const s = window.__game.scene.getScene('Game'); return s.scene.isActive() && s.sim.time < 1 && s.args.levelId === a.levelId; }, args);
  await page.evaluate(() => window.__game.scene.getScene('Game').cameras.main.fadeEffect.reset());
};
const state = (page) => page.evaluate(() => { const s = window.__game.scene.getScene('Game'), p = s.sim.egg.position; return { phase: s.phase, status: s.sim.status, reason: s.sim.reason, strokes: s.drawing.strokes.length, level: s.level.id, dialog: !!s.dialog, tool: s.tool, x: p.x, y: p.y, vx: s.sim.velocity.x, gems: s.sim.gems.filter(Boolean).length, flag: s.sim.checkpoint, paused: s.paused, lives: s.lives, move: s.sim.controls.move }; });
/** Page position of something on a scene, found through the scene's own object. */
const spot = (page, key, find) => page.evaluate(([k, f]) => { const s = window.__game.scene.getScene(k), b = new Function('s', `return ${f}`)(s), m = (b.root ?? b).getWorldTransformMatrix(), z = s.view.zoom / Math.min(2, window.devicePixelRatio); return [m.tx * z, m.ty * z]; }, [key, find]);
const byText = (t) => `(function walk(l){for(const o of l){if(o.input?.enabled&&o.list?.some(c=>c.text===${JSON.stringify(t)}))return o;if(o.list){const r=walk(o.list);if(r)return r}}})(s.children.list)`;
/** One of the level's known lines as close-set points of the world, and whether a finger could start it where the screen is now. */
const strokeOf = (page, i) => page.evaluate((n) => {
  const s = window.__game.scene.getScene('Game'), c = s.level.lines[n].pts, out = [];
  for (let i = 0; i < c.length - 1; i++) {
    const [a, b, d, e] = [c[i - 1] ?? c[i], c[i], c[i + 1], c[i + 2] ?? c[i + 1]], m = c.length < 3 ? 40 : 24;
    for (let j = i ? 1 : 0; j <= m; j++) { const t = j / m, f = (p, q, r, u) => (c.length < 3 ? q + (r - q) * t : 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - u) * t * t + (3 * q - p - 3 * r + u) * t ** 3)); out.push({ x: f(a.x, b.x, d.x, e.x), y: f(a.y, b.y, d.y, e.y) }); }
  }
  const { w, h } = s.view, on = (p) => { const q = s.follow.toScreen(p); return q.x > 8 && q.x < w - 8 && q.y > 8 && q.y < h - 8; }, first = s.follow.toScreen(out[0]), z = s.view.zoom;
  const hit = s.input.hitTestPointer({ ...s.input.activePointer, x: first.x * z, y: first.y * z, worldX: first.x, worldY: first.y, camera: s.cameras.main }).length;
  return { pts: out, starts: on(out[0]) && !hit, seen: out.every(on) };
}, i);
/** Draws it with the mouse. The view may slide along meanwhile, as it does for a player, and the hand follows the line. */
async function trace(page, pts) {
  const at = (p, frames) => page.evaluate(([p, frames]) => {
    const s = window.__game.scene.getScene('Game'), k = s.view.zoom / Math.min(2, devicePixelRatio), { w, h } = s.view;
    const hand = () => s.input.manager.pointers.find((q) => q.id === s.pointer && q.isDown);
    for (let i = 0; i < frames; i++) { const f = hand(); if (f) s.follow.update(1 / 60, s.sim.egg.position, { x: 0, y: 0 }, { x: f.x / s.view.zoom, y: f.y / s.view.zoom }); }
    const q = s.follow.toScreen(p); return { x: q.x * k, y: q.y * k, on: q.x > 8 && q.x < w - 8 && q.y > 8 && q.y < h - 8 };
  }, [p, frames]);
  let last = pts[0], q = await at(last, 0);
  await page.mouse.move(q.x, q.y); await page.mouse.down();
  for (const p of pts.slice(1)) {
    q = await at(p, 1);
    for (let i = 0; !q.on && i < 80; i++) { const hold = await at(last, 1); await page.mouse.move(hold.x, hold.y); q = await at(p, 0); }
    if (!q.on) { await page.mouse.up(); return false; }
    await page.mouse.move(q.x, q.y); last = p;
  }
  await page.mouse.up();
  return true;
}

async function everyLevel(ids) {
  const page = await open({ viewport: PORTRAIT ? { width: 390, height: 844 } : { width: 844, height: 390 } });
  for (const levelId of ids) {
    const { keys, ink } = tapes[levelId];
    await start(page, { mode: 'classic', levelId }, true);
    // The game's own clock is stopped and wound by hand, so that a slow test machine cannot change what happens.
    await page.evaluate(() => { const g = window.__game, s = g.scene.getScene('Game'); g.loop.sleep(); s.phase = 'play'; s.lag = 1e-6; if (s.sim.time) throw new Error('late'); });
    /** Holds the recorded keys down with real key events from one beat to another. */
    const play = (from, to) => page.evaluate(([keys, from, to]) => {
      const s = window.__game.scene.getScene('Game'), CODE = { left: 37, right: 39, hop: 32 }, held = (window.__held ??= {});
      const set = (k, on) => { if (!!held[k] === on) return; held[k] = on; const e = new KeyboardEvent(on ? 'keydown' : 'keyup', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'keyCode', { value: CODE[k] }); window.dispatchEvent(e); };
      for (let b = from; b < to && s.phase === 'play'; b++) {
        const c = keys[b] ?? '.';
        set('left', 'lL'.includes(c)); set('right', 'rR'.includes(c));
        for (let i = 0; i < 4 && s.phase === 'play'; i++) { set('hop', 'LR^'.includes(c) && i < 2); s.update(performance.now(), 50); }
      }
      if (to > keys.length) for (const k in CODE) set(k, false);
    }, [keys, from, to]);
    let beat = 0, wide = 0, slid = 0;
    for (const [at, line] of ink) {
      await play(beat, at); beat = at;
      if ((await state(page)).phase !== 'play') break;
      let st = await strokeOf(page, line);
      if (!st.seen || !st.starts) {
        // A player would press the zoom button for a wider view.
        wide++;
        await page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.follow.setZoom(1); for (let i = 0; i < 90; i++) s.follow.update(1 / 30, s.sim.egg.position, { x: 0, y: 0 }); s.show(0); });
        st = await strokeOf(page, line); if (!st.seen) slid++;
        check(st.starts, `${levelId} line ${line + 1} starts off the screen or under a button`);
      }
      const before = (await state(page)).strokes;
      check(await trace(page, st.pts), `${levelId} line ${line + 1} cannot be reached by drawing`);
      const now = await state(page);
      check(now.strokes === before + 1, `${levelId} line ${line + 1}: ${now.strokes - before} strokes drawn`);
      // The mouse moves in whole pixels. Once its line is seen to be right, the recording's own takes its place, so that
      // the key presses that follow, which cannot steer, still fit. (The probe wins with shaky lines too: --shaky.)
      const off = await page.evaluate((i) => {
        const s = window.__game.scene.getScene('Game'), d = new s.drawing.constructor(s.level); window.__draw(d, s.level.lines[i].pts, s.sim.egg.position);
        const drawn = s.drawing.strokes.at(-1) ?? [], ref = d.strokes[0], near = (p, line) => Math.min(...line.slice(1).map((b, j) => { const a = line[j], x = b.x - a.x, y = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1))); return Math.hypot(a.x + x * t - p.x, a.y + y * t - p.y); }));
        const worst = Math.max(...drawn.map((p) => near(p, ref)), ...ref.map((p) => near(p, drawn)));
        s.drawing.strokes = [...s.drawing.strokes.slice(0, -1), ref]; s.sim.setInk(s.drawing.strokes); s.redrawInk(); s.follow.setZoom(0); s.lag = 1e-6;
        return worst;
      }, line);
      check(off < 8, `${levelId} line ${line + 1} came out ${off.toFixed(1)} px away from where the mouse went`);
    }
    await play(beat, keys.length + 10);
    const s = await state(page);
    check(s.status === 'won' && s.gems === 3, `${levelId}: ${JSON.stringify(s)}`);
    if (wide) notes.push(`${levelId}:${wide}${slid ? ` (${slid} past the edge)` : ''}`);
    await page.evaluate(() => { window.__held = {}; window.__game.loop.wake(); });
    if (SHOTS && levelId === ids[0]) { await page.waitForTimeout(2600); await page.screenshot({ path: `${SHOTS}/win-${levelId}.png` }); }
  }
}

async function phone() {
  const page = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1 }), cdp = await page.context().newCDPSession(page);
  const tap = async (key, find) => { const [x, y] = await spot(page, key, find); await page.touchscreen.tap(x, y); };
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/phone-${name}.png` }); };
  const touch = (type, ...fingers) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: fingers.map(([id, [x, y]]) => ({ id, x, y })) });
  const until = (f, what, arg) => page.waitForFunction(f, arg, { timeout: 30000 }).catch(() => problems.push(`phone: ${what}`));
  await scene(page, 'Menu'); await shot('menu');
  await tap('Menu', byText('Play')); await scene(page, 'Game');
  check((await state(page)).level === 'farm-1', 'Play opens the first level');
  await until(() => window.__game.scene.getScene('Game').phase === 'play', 'the opening view ends by itself');

  // Hold to roll, let go to stop, slide from one arrow to the other.
  const right = await spot(page, 'Game', 's.hud.pads.right'), left = await spot(page, 'Game', 's.hud.pads.left'), hop = await spot(page, 'Game', 's.hud.pads.hop');
  let was = await state(page);
  await touch('touchStart', [1, right]);
  await until((x) => window.__game.scene.getScene('Game').sim.egg.position.x > x + 60, 'holding right rolls him right', was.x);
  check(await page.evaluate(() => window.__game.scene.getScene('Game').hud.pads.right.isPressed), 'the button looks pressed'); await shot('rolling');
  await touch('touchMove', [1, left]);
  await until(() => window.__game.scene.getScene('Game').sim.velocity.x < -60, 'sliding to the other arrow turns him round');
  await touch('touchEnd');
  await until(() => { const s = window.__game.scene.getScene('Game'); return s.sim.controls.move === 0 && s.sim.speed < 10; }, 'letting go stops him');
  await touch('touchStart', [1, hop]); await until(() => window.__game.scene.getScene('Game').sim.velocity.y < -100, 'the hop button hops'); await touch('touchEnd');
  check((await state(page)).strokes === 0, 'the buttons never draw');

  // Draw with one finger while another holds an arrow.
  await touch('touchStart', [1, left]); await touch('touchStart', [1, left], [2, [150, 200]]);
  for (let i = 1; i <= 10; i++) await touch('touchMove', [1, left], [2, [150 + i * 14, 200]]);
  check((await state(page)).move === -1, 'he keeps rolling while a line is drawn'); await shot('drawing');
  await touch('touchEnd', [1, left]); await touch('touchEnd');
  check((await state(page)).strokes === 1, `a second finger draws a line: ${JSON.stringify(await page.evaluate(() => { const s = window.__game.scene.getScene('Game'); return { strokes: s.drawing.strokes.map((l) => [l.length, l[0], l.at(-1)]), ink: s.drawing.ink, box: s.follow.box, egg: s.sim.egg.position, ptr: s.pointer, phase: s.phase }; }))}`);
  await until(() => window.__game.scene.getScene('Game').sim.controls.move === 0, 'nothing sticks after two fingers lift');
  await tap('Game', 's.hud.buttons.undo'); check((await state(page)).strokes === 0, 'undo removes it');
  await touch('touchStart', [1, [150, 200]]); for (let i = 1; i <= 8; i++) await touch('touchMove', [1, [150 + i * 14, 200]]); await touch('touchEnd');
  await tap('Game', 's.hud.buttons.eraser');
  await until(() => { const l = window.__game.scene.getScene('Game').sim.loose[0]; return l && l.body.position.y - l.origin.y > 20 && l.body.speed < 2; }, 'a loose line falls');
  // It was stuck to nothing, so it is rubbed out where it has fallen to.
  const line = await page.evaluate(() => { const s = window.__game.scene.getScene('Game'), l = s.sim.loose[0], p = s.follow.toScreen(l.body.position), k = s.view.zoom / Math.min(2, devicePixelRatio); return [p.x * k, p.y * k]; });
  await page.touchscreen.tap(line[0], line[1]); check((await state(page)).strokes === 0, 'the eraser removes a line'); await tap('Game', 's.hud.buttons.pencil');

  // Pause, volume, rotation, blur.
  await tap('Game', 's.hud.buttons.pause'); await page.waitForTimeout(400); await shot('pause');
  was = await state(page); await page.waitForTimeout(300); check(was.paused && (await state(page)).x === was.x, 'pausing holds everything still');
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(700); await shot('pause-landscape'); check(await page.evaluate(() => { const r = window.__game.canvas.getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight; }), 'the picture fills the turned screen'); check((await state(page)).paused, 'turning the phone keeps the pause menu');
  await until(() => { const d = window.__game.scene.getScene('Game').dialog; return d && d.body.scale === 1; }, 'the pause menu settles after turning');
  await tap('Game', byText('Resume')); check(!(await state(page)).dialog, 'resume closes the pause menu'); await page.waitForTimeout(200); await shot('landscape');
  const pad = await spot(page, 'Game', 's.hud.pads.left'); await touch('touchStart', [1, pad]);
  await until(() => window.__game.scene.getScene('Game').sim.controls.move === -1, 'the arrows work after turning');
  await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await until(() => window.__game.scene.getScene('Game').sim.controls.move === 0, 'leaving the window lets go of the buttons'); await touch('touchEnd');

  // A loss, a flag, the bulb.
  const doom = () => page.evaluate(() => window.__game.scene.getScene('Game').sim.lose('spikes'));
  const lost = async () => { await until(() => window.__game.scene.getScene('Game').dialog, 'a loss is explained'); await page.waitForTimeout(400); };
  await page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.sim.checkpoint = 0; });
  await doom(); await lost(); await shot('lost'); await tap('Game', byText('Try again'));
  was = await state(page); check(was.phase === 'play' && Math.abs(was.x - await page.evaluate(() => window.__game.scene.getScene('Game').level.checkpoints[0].x)) < 80, `a lost egg returns to its flag: ${JSON.stringify(was)}`);
  await doom(); await lost(); await tap('Game', 's.dialog.body.list.find(o=>o.input&&o.y>80&&o.x<0&&o.x>-120)');
  check(await page.evaluate(() => { const s = window.__game.scene.getScene('Game'); return s.hintShown && s.phase === 'play' && s.hud.buttons.hint.root.visible; }), 'after two losses the bulb shows where to draw'); await shot('hint');

  // Home at last, on to the next level, and still there after a reload.
  await page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.sim.status = 'won'; });
  await lost(); await page.waitForTimeout(1500); await shot('win');
  await tap('Game', byText('Next')); await page.waitForFunction(() => window.__game.scene.getScene('Game').level.id === 'farm-2'); await scene(page, 'Game');
  await page.reload(); await page.waitForFunction(() => window.__game?.scene.isActive('Menu')); await scene(page, 'Menu');
  await tap('Menu', byText('Continue')); await scene(page, 'Game'); check((await state(page)).level === 'farm-2', 'progress survives a reload');
}

async function modesAndMenus() {
  const classic = {};
  for (const w of ['farm', 'volcano', 'forest', 'snow']) for (let i = 1; i <= 10; i++) classic[`${w}-${i}`] = { stars: 1 + (i % 3), score: 2000, ink: 300, time: 5, attempts: 2 };
  // A save from before the redesign.
  const page = await open({ viewport: { width: 390, height: 844 } }, { version: 1, results: { classic, challenge: {}, perfect: {} } });
  const click = async (key, find) => page.mouse.click(...(await spot(page, key, find)));
  const visit = async (from, text, to) => { await click(from, byText(text)); await scene(page, to); await page.waitForTimeout(500); if (SHOTS) await page.screenshot({ path: `${SHOTS}/menu-${text.replaceAll(' ', '')}.png` }); };
  const go = async (key) => { await page.evaluate((k) => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start(k); }, key); await scene(page, key); };
  await visit('Menu', 'Levels', 'Worlds'); check(await page.evaluate(() => JSON.stringify(window.__game.scene.getScene('Worlds').children.list.flatMap((c) => c.list ?? []).map((t) => t.text)).includes('20 / 30')), 'old stars are kept'); await visit('Worlds', 'Go', 'Levels'); await go('Menu');
  await visit('Menu', 'Perfect', 'Worlds'); await go('Menu'); await visit('Menu', 'Challenge', 'Worlds'); await go('Menu');
  await visit('Menu', 'Daily Road', 'Daily'); await visit('Daily', 'Play', 'Game'); check((await state(page)).level.startsWith('daily-'), 'the daily road opens');
  await go('Skins'); await go('Settings');
  await visit('Settings', 'About', 'About'); await go('Settings');
  const bar = await spot(page, 'Settings', 's.children.list.filter(o=>o.type==="Container"&&o.input&&o.width>300&&o.height===60)[0]');
  await page.mouse.move(bar[0], bar[1]); await page.mouse.down(); await page.mouse.move(bar[0] - 60, bar[1]); await page.mouse.up();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('save-the-egg/v1')));
  check(saved.musicVolume > 0.05 && saved.musicVolume < 0.45 && saved.soundVolume === 0.8, `volumes are set apart and saved: ${saved.musicVolume}`);

  const lose = async () => { await page.evaluate(() => window.__game.scene.getScene('Game').sim.lose('spikes')); await page.waitForFunction(() => window.__game.scene.getScene('Game').dialog?.body.scale === 1); };
  await start(page, { mode: 'challenge', levelId: 'farm-1' });
  for (let i = 0; i < 3; i++) { await lose(); check((await state(page)).lives === 2 - i, 'challenge counts eggs'); if (i < 2) await click('Game', byText('Try again')); }
  await click('Game', byText('Try again')); await page.waitForFunction(() => window.__game.scene.getScene('Game').lives === 3); await scene(page, 'Game');
  await start(page, { mode: 'perfect', levelId: 'snow-10' }); check(await page.evaluate(() => window.__game.scene.getScene('Game').sim.noDamage), 'perfect mode allows no cracks');
  // Keyboard: Escape pauses and resumes, R starts again.
  await page.keyboard.press('Escape'); check((await state(page)).paused, 'Escape pauses'); await page.keyboard.press('Escape'); check(!(await state(page)).paused, 'and resumes');
  check(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth), 'the page does not scroll');
}

try {
  const ids = Object.keys(tapes).filter((id) => !ONLY || ONLY.includes(id)), LANES = 5, began = Date.now(), timed = (name, job) => job.finally(() => process.env.TIMES && console.log(`${name}: ${Math.round((Date.now() - began) / 1000)} s`));
  const run = async (jobs) => { for (const r of await Promise.allSettled(jobs)) if (r.status === 'rejected') problems.push(`${r.reason.message.split('\n')[0]} ${r.reason.stack.match(/e2e\.mjs:\d+/g)?.join(' < ')}`); };
  const wants = (part) => !PORTRAIT && (!ONLY || ONLY.includes(part));
  // These run in real time, so they go first: beside five busy level lanes they would be starved of frames.
  await run([...(wants('phone') ? [timed('phone', phone())] : []), ...(wants('menus') ? [timed('menus', modesAndMenus())] : [])]);
  await run(Array.from({ length: LANES }, (_, lane) => ids.filter((_, i) => i % LANES === lane)).filter((l) => l.length).map((l, i) => timed(`levels ${i + 1}`, everyLevel(l))));
} finally {
  await Promise.all(browsers.map((b) => b.close()));
  server.kill();
}
if (notes.length) console.log(`Lines that wanted the wide view (${PORTRAIT ? 'portrait' : 'landscape'} phone): ${notes.join(', ')}`);
console.log(problems.length ? `FAILED\n- ${problems.join('\n- ')}` : `Browser run passed (${PORTRAIT ? 'levels, portrait' : 'levels, landscape; touch, modes, menus and saving'}).`);
process.exit(problems.length ? 1 : 0);
