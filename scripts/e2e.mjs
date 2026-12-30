/**
 * Plays the built game in a real browser: every level with a mouse, then menus, touch,
 * rotation and saving on a phone-sized screen. Any console error fails the run.
 */
import { spawn } from 'node:child_process';
import { chromium, devices } from 'playwright';

const PORT = 4187, URL = `http://localhost:${PORT}/`, SHOTS = process.env.SHOTS;
const sh = (args) => new Promise((done, fail) => spawn('npx', args, { stdio: 'ignore' }).on('exit', (c) => (c ? fail(new Error(`${args.join(' ')} failed`)) : done())));
await sh(['vite', 'build', '--mode', 'e2e', '--outDir', 'dist-e2e']);
const server = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--outDir', 'dist-e2e', '--port', `${PORT}`, '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { await fetch(URL); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }

const browsers = [];
const problems = [];
const check = (ok, what) => { if (!ok) problems.push(what); };

async function open(options, saved) {
  // A browser each, because pages in one browser queue for the same graphics process.
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  browsers.push(browser);
  const context = await browser.newContext(options);
  if (saved) await context.addInitScript((s) => { if (!localStorage.length) localStorage.setItem('save-the-egg/v1', s); }, JSON.stringify(saved));
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver|swiftshader|AudioContext/i.test(m.text()))) problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.stack}`));
  await page.goto(URL);
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu'));
  return page;
}
const scene = (page, key) => page.waitForFunction((k) => { const s = window.__game.scene.getScene(k); return s.scene.isActive() && !s.cameras.main.fadeEffect.isRunning; }, key);
const start = async (page, args) => {
  await page.evaluate((a) => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Game', a); }, args);
  // The fade-in only costs time here; the phone run waits for real ones.
  await page.waitForFunction(() => window.__game.scene.getScene('Game').scene.isActive());
  await page.evaluate(() => window.__game.scene.getScene('Game').cameras.main.fadeEffect.reset());
};
const state = (page) => page.evaluate(() => { const s = window.__game.scene.getScene('Game'); return { phase: s.phase, status: s.sim?.status, reason: s.sim?.reason, strokes: s.drawing.strokes.length, damage: s.sim?.damage, level: s.level.id, dialog: !!s.dialog, tool: s.tool }; });
/** Page positions of the hint drawing, exactly where a player's pointer would go. */
const plan = (page) => page.evaluate(() => { const s = window.__game.scene.getScene('Game'), k = s.view.zoom / (window.devicePixelRatio > 2 ? 2 : window.devicePixelRatio); return window.__solution(s.level).map((st) => st.map((p) => [(p.x + s.field.x) * k, (p.y + s.field.y) * k])); });
/** Page position of a button on a scene, found through the scene's own object. */
const spot = (page, key, find) => page.evaluate(([k, f]) => { const s = window.__game.scene.getScene(k), b = new Function('s', `return ${f}`)(s), m = (b.root ?? b).getWorldTransformMatrix(), z = s.view.zoom / Math.min(2, window.devicePixelRatio); return [m.tx * z, m.ty * z]; }, [key, find]);
/** Runs the level's own update loop quickly instead of waiting for it. */
const finish = (page) => page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.paused = false; for (let i = 0; i < 900 && s.phase === 'run'; i++) s.update(performance.now(), 50); });
/** Holds the level still, so that a slow test machine cannot change what happens. Drawing still works. */
const freeze = (page) => page.evaluate(() => { window.__game.scene.getScene('Game').paused = true; });
/** Plays a frozen level up to a moment, then holds it again. */
const playTo = (page, t) => page.evaluate((until) => { const s = window.__game.scene.getScene('Game'); s.paused = false; while (s.phase === 'run' && s.sim.time < until) s.update(performance.now(), 1000 / 120); s.paused = true; }, t);
const byText = (t) => `(function walk(l){for(const o of l){if(o.input?.enabled&&o.list?.some(c=>c.text===${JSON.stringify(t)}))return o;if(o.list){const r=walk(o.list);if(r)return r}}})(s.children.list)`;

async function everyLevel(ids) {
  const page = await open({ viewport: { width: 590, height: 400 } });
  for (const levelId of ids) {
    await start(page, { mode: 'classic', levelId });
    await freeze(page);
    const lines = await plan(page), when = await page.evaluate(() => { const l = window.__game.scene.getScene('Game').level; return l.solution.map((_, i) => l.solutionAt?.[i] ?? 0); });
    const atStart = when.filter((t) => !t).length;
    if (!atStart) await page.mouse.click(...(await spot(page, 'Game', 's.playButton')));
    for (const [i, st] of lines.entries()) {
      if (when[i]) await playTo(page, when[i]);
      await page.mouse.move(...st[0]); await page.mouse.down();
      for (const p of st.slice(1)) await page.mouse.move(...p);
      await page.mouse.up();
      const { phase, strokes } = await state(page), expected = i + 1 < atStart ? 'draw' : 'run';
      check(phase === expected && strokes === i + 1, `${levelId} after line ${i + 1}: ${phase} with ${strokes} lines, expected ${expected}`);
    }
    await finish(page);
    const s = await state(page);
    check(s.status === 'won', `${levelId} by mouse: ${JSON.stringify(s)}`);
    if (SHOTS && levelId === ids[0]) { await page.waitForTimeout(2600); await page.screenshot({ path: `${SHOTS}/win-${levelId}.png` }); }
  }
  await page.context().close();
}

async function phone() {
  const page = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined });
  const cdp = await page.context().newCDPSession(page);
  const tap = async (key, find) => { const [x, y] = await spot(page, key, find); await page.touchscreen.tap(x, y); };
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/phone-${name}.png` }); };
  const finger = async (st) => {
    const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
    await send('touchStart', st[0]);
    for (const p of st.slice(1)) await send('touchMove', p);
    await send('touchEnd');
  };
  await scene(page, 'Menu'); await shot('menu');
  await tap('Menu', byText('Play')); await scene(page, 'Game');
  check((await state(page)).level === 'farm-1', 'Play opens the first level');
  await shot('level');

  // Launching with nothing drawn fails; trying again returns to the drawing board.
  await tap('Game', 's.playButton'); await finish(page);
  check((await state(page)).status === 'lost', 'an empty launch is lost');
  await page.waitForFunction(() => window.__game.scene.getScene('Game').dialog); await page.waitForTimeout(500); await shot('lost');
  await tap('Game', byText('Try again'));
  check((await state(page)).phase === 'draw', 'try again returns to drawing');

  const [st] = await plan(page);
  await finger(st);
  let now = await state(page);
  check(now.strokes === 1 && now.phase === 'run', 'lifting the finger draws the line and sets the egg off');
  await finger(await page.evaluate(() => { const s = window.__game.scene.getScene('Game'), k = s.view.zoom / Math.min(2, window.devicePixelRatio); return [[600, 130], [660, 130], [720, 130]].map(([x, y]) => [(x + s.field.x) * k, (y + s.field.y) * k]); }));
  now = await state(page);
  check(now.strokes === 2 && now.phase === 'run', `a second line can be drawn while he moves: ${JSON.stringify(now)}`);
  check(await page.evaluate(() => window.__game.scene.getScene('Game').sim.loose.length === 1), 'and it joins the run');
  await shot('live');
  const stop = async () => { await tap('Game', 's.playButton'); check((await state(page)).phase === 'draw', 'stop returns to drawing'); };
  await stop();
  await tap('Game', 's.tools.undo'); await tap('Game', 's.tools.undo'); check((await state(page)).strokes === 0, 'undo removes them');
  await finger(st); await stop();
  await tap('Game', 's.tools.eraser'); await page.touchscreen.tap(...st[Math.floor(st.length / 2)]);
  check((await state(page)).strokes === 0, 'the eraser removes it');
  await tap('Game', 's.tools.pencil'); await finger(st); await stop();
  await tap('Game', 's.tools.reset'); check((await state(page)).strokes === 0, 'reset clears the page');
  await finger(st); await stop();

  // Turning the phone keeps the drawing; stopping mid-run keeps it too.
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500); await shot('landscape');
  check((await state(page)).strokes === 1, 'rotation keeps the drawing');
  await tap('Game', 's.playButton'); check((await state(page)).phase === 'run', 'play starts a run');
  await tap('Game', 's.playButton'); check((await state(page)).phase === 'draw', 'stop ends it');
  await page.evaluate(() => window.__game.scene.getScene('Game').openPause()); await page.waitForTimeout(400); await shot('pause');
  await tap('Game', byText('Resume')); check(!(await state(page)).dialog, 'resume closes the pause menu');
  await tap('Game', 's.playButton'); await finish(page);
  check((await state(page)).status === 'won', 'the line drawn by finger wins');
  await page.waitForFunction(() => window.__game.scene.getScene('Game').dialog); await page.waitForTimeout(1500); await shot('win');
  await tap('Game', byText('Next')); await page.waitForFunction(() => window.__game.scene.getScene('Game').level.id === 'farm-2'); await scene(page, 'Game');

  await page.reload(); await page.waitForFunction(() => window.__game?.scene.isActive('Menu')); await scene(page, 'Menu');
  await tap('Menu', byText('Continue')); await scene(page, 'Game');
  check((await state(page)).level === 'farm-2', 'progress survives a reload');
  await page.context().close();
}

async function modesAndMenus() {
  const classic = {};
  for (const w of ['farm', 'volcano', 'forest', 'snow']) for (let i = 1; i <= 10; i++) classic[`${w}-${i}`] = { stars: 1 + (i % 3), score: 2000, ink: 300, time: 20, attempts: 2 };
  const base = { version: 1, results: { classic, challenge: {}, perfect: {} } };
  const page = await open({ viewport: { width: 390, height: 844 } }, base);
  const click = async (key, find) => page.mouse.click(...(await spot(page, key, find)));
  const visit = async (from, text, to) => { await click(from, byText(text)); await scene(page, to); await page.waitForTimeout(500); if (SHOTS) await page.screenshot({ path: `${SHOTS}/menu-${text.replaceAll(' ', '')}.png` }); };
  const home = async () => { await page.evaluate(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Menu'); }); await scene(page, 'Menu'); };
  await visit('Menu', 'Levels', 'Worlds'); await visit('Worlds', 'Go', 'Levels'); await home();
  await visit('Menu', 'Perfect', 'Worlds'); await home();
  await visit('Menu', 'Challenge', 'Worlds'); await home();
  await visit('Menu', 'Daily Puzzle', 'Daily'); await visit('Daily', 'Play', 'Game');
  check((await state(page)).level.startsWith('daily-'), 'the daily puzzle opens');
  for (const [key, name] of [['Skins', 'skins'], ['Settings', 'settings']]) {
    await page.evaluate((k) => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start(k); }, key);
    await scene(page, key); await page.waitForTimeout(300); if (SHOTS) await page.screenshot({ path: `${SHOTS}/menu-${name}.png` });
  }
  await click('Settings', byText('Music on')); await click('Settings', byText('Sounds on')); await click('Settings', byText('Sounds off'));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('save-the-egg/v1')));
  check(saved.music === false && saved.sound === true, 'music and sounds are set separately and saved');

  // Challenge: three failed launches use up the tries. Perfect: one crack ends it.
  await start(page, { mode: 'challenge', levelId: 'farm-1' });
  for (let i = 0; i < 3; i++) {
    await click('Game', 's.playButton'); await finish(page);
    await page.waitForFunction(() => window.__game.scene.getScene('Game').dialog); await page.waitForTimeout(350);
    if (i < 2) await click('Game', byText('Try again'));
  }
  check(await page.evaluate(() => window.__game.scene.getScene('Game').triesLeft === 0), 'challenge counts tries');
  await click('Game', byText('Try again'));
  check(await page.evaluate(() => window.__game.scene.getScene('Game').triesLeft === 3), 'challenge starts over');
  await start(page, { mode: 'perfect', levelId: 'snow-10' });
  await click('Game', 's.playButton'); await finish(page);
  check(['cracked', 'broken'].includes((await state(page)).reason), 'perfect mode fails on damage');
  await page.context().close();
}

try {
  const ids = ['farm', 'volcano', 'forest', 'snow'].flatMap((w) => Array.from({ length: 10 }, (_, i) => `${w}-${i + 1}`));
  const began = Date.now(), timed = (name, job) => job.finally(() => process.env.TIMES && console.log(`${name}: ${Math.round((Date.now() - began) / 1000)} s`));
  const jobs = [timed('phone', phone()), timed('menus', modesAndMenus()), ...[0, 1, 2, 3, 4, 5].map((lane) => timed(`levels ${lane + 1}`, everyLevel(ids.filter((_, i) => i % 6 === lane))))];
  for (const r of await Promise.allSettled(jobs)) if (r.status === 'rejected') problems.push(`${r.reason.message.split('\n')[0]} ${r.reason.stack.match(/e2e\.mjs:\d+/g)?.join(' < ')}`);
} finally {
  await Promise.all(browsers.map((b) => b.close()));
  server.kill();
}
console.log(problems.length ? `FAILED\n- ${problems.join('\n- ')}` : 'Browser run passed: 40 levels by mouse, touch, live drawing, rotation, modes, menus and saving.');
process.exit(problems.length ? 1 : 0);
