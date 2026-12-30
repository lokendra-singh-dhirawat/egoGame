/** Makes plain cover pictures, with no name, logo or buttons, as YouTube asks. `node scripts/thumbs.mjs outDir`. Needs `npx vite --port 4199`. */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const out = process.argv[2] ?? 'store'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
await Promise.all([['16x9', 1920, 1080], ['1x1', 1080, 1080], ['9x16', 1080, 1920]].map(async ([name, w, h]) => {
  const page = await browser.newPage({ viewport: { width: w / 2, height: h / 2 }, deviceScaleFactor: 2 });
  await page.goto('http://localhost:4199/'); await page.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('loading'));
  await page.evaluate(() => { const g = window.__game; g.scene.stop('Menu'); g.scene.start('Game', { mode: 'classic', levelId: 'farm-3', again: true }); });
  await page.waitForFunction(() => { const s = window.__game.scene.getScene('Game'); return s.scene.isActive() && s.sim.time > 0; });
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('Game');
    s.phase = 'hold'; s.follow.scale = s.view.portrait ? 2.3 : 2.2;
    const all = s.children.list, from = all.indexOf(s.world.root);
    all.slice(from + 1).forEach((o) => { if (o !== s.world.stage && !(o.type === 'Image' && o.texture.key.startsWith('vignette'))) o.setVisible(false); });
    const target = s.level.gems[0]; s.follow.update = () => {}; s.follow.jump({ x: target.x - 60, y: target.y + (s.view.portrait ? 60 : 20) });
    s.egg.place(target.x - 150, target.y + 76, 0); s.egg.feel('joy');
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/cover-${name}.png` });
}));
await browser.close();
