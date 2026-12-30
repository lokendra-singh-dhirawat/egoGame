/**
 * Takes screenshots: `node scripts/shots.mjs outDir 844x390x2 name=Scene:json@ms ...`. Needs `npx vite --port 4199`.
 * For the Game scene, json may hold `at` (route point to put the egg at) and `t` (seconds to let the traps run first).
 */
import { chromium } from 'playwright';
const [out, size, ...jobs] = process.argv.slice(2);
const [width, height, dpr = 1] = size.split('x').map(Number), LANES = Math.min(4, jobs.length);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(Array.from({ length: LANES }, async (_, lane) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|AudioContext/i.test(m.text()) && console.log('console:', m.text()));
  page.on('pageerror', (e) => console.log('pageerror:', e.stack));
  await page.goto('http://localhost:4199/');
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu'), null, { timeout: 60000 });
  for (const job of jobs.filter((_, i) => i % LANES === lane)) {
    const [, name, scene, data, wait] = job.match(/^([^=]+)=(\w+)(?::(\{.*\}))?(?:@(\d+))?$/);
    const args = data ? JSON.parse(data) : {};
    await page.evaluate(([scene, args]) => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start(scene, args.at === undefined ? args : { ...args, again: true }); }, [scene, args]);
    await page.waitForFunction((k) => window.__game.scene.getScene(k).scene.isActive(), scene);
    if (args.at !== undefined) await page.evaluate(({ at, t = 2 }) => {
      const s = window.__game.scene.getScene('Game'), p = s.level.route[at] ?? s.level.egg, { sim } = s;
      s.hideTip();
      sim.lose = () => {};
      for (let i = 0; i < t * 120; i++) { const b = sim.egg, dx = p.x - b.position.x, dy = p.y - b.position.y; b.position.x += dx; b.position.y += dy; b.positionPrev.x = p.x; b.positionPrev.y = p.y; for (const v of b.vertices) { v.x += dx; v.y += dy; } sim.step(); }
      sim.impacts.length = sim.happenings.length = 0;
      s.cameras.main.fadeEffect.reset(); s.follow.jump(p); s.advance = () => {}; s.follow.update = () => {};
    }, args);
    await page.waitForTimeout(Number(wait ?? 700));
    await page.screenshot({ path: `${out}/${name}.png` });
  }
}));
await browser.close();
