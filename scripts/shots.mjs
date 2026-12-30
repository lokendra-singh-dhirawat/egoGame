/** Takes screenshots of screens and levels: `node scripts/shots.mjs outDir name=Scene:json ...`. Needs a server on :4199. */
import { chromium } from 'playwright';
const [out, size, ...jobs] = process.argv.slice(2);
const [width, height, dpr = 1] = size.split('x').map(Number);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([0, 1, 2].map(async (lane) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log('console:', m.text()));
  page.on('pageerror', (e) => console.log('pageerror:', e.stack));
  await page.goto('http://localhost:4199/');
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu'));
  for (const job of jobs.filter((_, i) => i % 3 === lane)) {
    const [, name, scene, data, wait] = job.match(/^([^=]+)=(\w+)(?::(\{.*\}))?(?:@(\d+))?$/);
    await page.evaluate(([scene, data]) => {
      const g = window.__game;
      for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key);
      g.scene.start(scene, data);
      if (data?.play) setTimeout(() => { const s = g.scene.getScene(scene); s.drawing.strokes = window.__solution(s.level); s.togglePlay(); }, 300);
    }, [scene, data ? JSON.parse(data) : {}]);
    await page.waitForTimeout(Number(wait ?? 900));
    await page.screenshot({ path: `${out}/${name}.png` });
  }
}));
await browser.close();
