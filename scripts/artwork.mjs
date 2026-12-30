/**
 * Makes the covers and preview videos that CrazyGames asks for, from the game itself: `node scripts/artwork.mjs [covers|videos] [outDir]`.
 * Needs `npx vite --port 4199`, and for videos FFMPEG=path/to/ffmpeg. The title comes from src/config.ts, so after a change of name just run it again.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const what = process.argv[2] ?? 'covers', out = process.argv[3] ?? 'store/crazygames', FFMPEG = process.env.FFMPEG ?? 'ffmpeg', FPS = 30;
mkdirSync(out, { recursive: true });
const tapes = JSON.parse(readFileSync('tests/tapes.json', 'utf8'));
const COVERS = [['landscape', 1920, 1080], ['portrait', 800, 1200], ['square', 800, 800]];

async function open(w, h, levelId, dpr = 2) {
  // A browser each, because pages in one browser queue for the same graphics process.
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }), page = await browser.newPage({ viewport: { width: w / dpr, height: h / dpr }, deviceScaleFactor: dpr });
  await page.goto('http://localhost:4199/'); await page.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('loading'));
  await page.evaluate((id) => { const g = window.__game; g.scene.getScene('Game').events.once('create', () => { g.scene.getScene('Game').phase = 'hold'; }); g.scene.stop('Menu'); g.scene.start('Game', { mode: 'classic', levelId: id, again: true }); }, levelId);
  await page.waitForFunction(() => { const s = window.__game.scene.getScene('Game'); return s.scene.isActive() && s.phase === 'hold'; });
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('Game'), all = s.children.list;
    s.cameras.main.fadeEffect.reset();
    all.slice(all.indexOf(s.world.root) + 1).forEach((o) => { if (!(o.type === 'Image' && o.texture.key.startsWith('vignette'))) o.setVisible(false); });
  });
  return { browser, page };
}

/** Where things go on each cover: `title` holds each line's height and size, `ground` is the cliffs' top, `gap` the chasm, and `egg`, `jaws`, `nest` and `chaser` are scales. */
const LAYOUT = {
  landscape: { title: [[132, 156], [288, 194]], ground: 740, gap: [610, 1370], egg: 4.1, jaws: 4.5, nest: 2.3, chaser: 3.1, cliff: [270, 1660] },
  portrait: { title: [[128, 205], [308, 270]], ground: 875, gap: [165, 635], egg: 4, jaws: 3.9, nest: 0, chaser: 0, cliff: [70, 740] },
  square: { title: [[104, 134], [232, 160]], ground: 628, gap: [165, 635], egg: 2.8, jaws: 2.8, nest: 0, chaser: 0, cliff: [70, 740] },
};
/** The hero on a freshly drawn bridge, over a hungry snapdragon. Drawn with the game's own painters at full size, so every edge is sharp. */
async function cover(name, w, h) {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto('http://localhost:4199/'); await page.waitForFunction(() => window.__game && !document.getElementById('loading'));
  const png = await page.evaluate(async ({ w, h, L }) => {
    const [egg, props, trap, back, bake, skins, config] = await Promise.all(['render/egg', 'render/props', 'render/trapart', 'render/backdrop', 'render/bake', 'systems/skins', 'config'].map((m) => import(`/src/${m}.ts`)));
    await document.fonts.load(`800 100px ${config.FONT}`);
    const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = cv.getContext('2d'), { ellipse, gradient } = bake, mid = w / 2, [g1, g2] = L.gap, y0 = L.ground;
    const at = (x, y, k, turn, f) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(k, k); f(); c.restore(); };
    c.lineCap = c.lineJoin = 'round';

    // Sky, distance and clouds, standing on the ground line.
    const k = Math.max(w / 1280, y0 / 600); c.save(); c.scale(k, k); back.paintLayer(c, w / k, h / k, 'farm', 0); c.restore();
    at(0, y0 - (h / k) * k * 0.9 + 40, k, 0, () => { back.paintLayer(c, w / k, h / k, 'farm', 1); back.paintLayer(c, w / k, h / k, 'farm', 2); });
    // Rays behind the hero lead the eye to it.
    const ey = y0 - 90, rays = c.createRadialGradient(mid, ey - 100, 20, mid, ey - 100, w * 0.5); rays.addColorStop(0, 'rgba(255,255,230,.75)'); rays.addColorStop(1, 'rgba(255,255,230,0)'); c.fillStyle = rays;
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.12; c.beginPath(); c.moveTo(mid, ey - 100); c.arc(mid, ey - 100, w, a, a + 0.2); c.closePath(); c.fill(); }

    // The chasm, darker as it falls.
    c.fillStyle = gradient(c, y0 + 12, h, '#6a5590', '#2a1a48'); c.fillRect(g1 - 40, y0 + 12, g2 - g1 + 80, h);
    const jaws = (x, y, s, turn, gape) => at(x, y, s, turn, () => {
      ellipse(c, 30, 0, 32, 34, '#4d1430'); ellipse(c, 38, 0, 20, 15, '#f0587f');
      c.save(); c.rotate(gape); c.scale(1, -0.9); c.translate(-12, -48); trap.paintJaw(c, true); c.restore();
      c.save(); c.rotate(-gape); c.translate(-12, -48); trap.paintJaw(c, false); c.restore();
    });
    const stem = (x1, y1, x2, y2, s) => { for (const [lw, col] of [[17, '#2f5a33'], [10, '#5da24c']]) { c.strokeStyle = col; c.lineWidth = lw * s; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(x1 - 30 * s, (y1 + y2) / 2, x2, y2); c.stroke(); } };
    const by = h - 20 * L.jaws; stem(mid, h + 60, mid, by, L.jaws); jaws(mid, by, L.jaws, -Math.PI / 2, 0.62);

    // Cliffs of turf and earth.
    for (const [x1, x2] of [[-60, g1], [g2, w + 60]]) {
      c.save(); c.beginPath(); c.roundRect(x1, y0, x2 - x1, h, 34); c.fillStyle = gradient(c, y0, h, '#a8734c', '#7d4f38'); c.fill(); c.clip();
      for (let i = 0; i < 9; i++) ellipse(c, x1 + ((i * 97 + 60) % (x2 - x1)), y0 + 110 + ((i * 83) % Math.max(60, h - y0 - 120)), 18 + (i % 3) * 7, 13 + (i % 2) * 5, 'rgba(255,225,190,.2)', i);
      c.restore();
      c.fillStyle = '#4fa34a'; for (let x = x1 + 22; x < x2; x += 44) { c.beginPath(); c.arc(x, y0 + 44, 27, 0, 7); c.fill(); }
      c.fillStyle = '#7ed45c'; c.beginPath(); c.roundRect(x1 - 8, y0 - 6, x2 - x1 + 16, 50, 24); c.fill(); for (let x = x1 + 10; x < x2; x += 44) { c.beginPath(); c.arc(x, y0 + 36, 23, 0, 7); c.fill(); }
      c.fillStyle = '#a8ec74'; c.beginPath(); c.roundRect(x1 - 4, y0 - 6, x2 - x1 + 8, 16, 8); c.fill();
    }
    const flower = (x, s, col) => { c.strokeStyle = '#4fa34a'; c.lineWidth = 5 * s; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 - 34 * s); c.stroke(); for (let i = 0; i < 5; i++) { const a = i * 1.257; ellipse(c, x + Math.cos(a) * 11 * s, y0 - 40 * s + Math.sin(a) * 11 * s, 9 * s, 9 * s, col); } ellipse(c, x, y0 - 40 * s, 7 * s, 7 * s, '#ffcf4a'); };
    flower(L.cliff[0] - 25, 1.3, '#fff'); if (L.nest) { flower(1870, 1.3, '#fff'); flower(520, 1.1, '#ffb0c2'); } else flower(L.cliff[1], 1.2, '#ffb0c2');
    if (L.chaser) { const s = L.chaser, x = L.cliff[0] - 70, y = y0 - 62 * s; stem(x + 60, y0 + 4, x + 60, y + 20, s * 0.8); for (const d of [-1, 1]) { ellipse(c, x + 60 + d * 72, y0 - 14, 74, 24, '#3f8442'); ellipse(c, x + 60 + d * 72, y0 - 20, 54, 12, '#79c465'); } jaws(x, y, s, -0.12, 0.5); }
    const nest = (paint) => at(L.cliff[1], y0 + 6, L.nest, 0, () => { c.translate(-85, -150); paint(c); });
    if (L.nest) { nest(props.paintNestBack); nest(props.paintNestFront); }

    // The bridge the player has just drawn, bending under the egg.
    const a = { x: g1 - 45, y: y0 - 14 }, z = { x: g2 + 45, y: y0 - 14 }, dip = y0 - 100, line = () => { c.beginPath(); c.moveTo(a.x, a.y); c.bezierCurveTo(g1 + 60, dip - 10, mid - 130, dip, mid, dip); c.bezierCurveTo(mid + 130, dip, g2 - 60, dip - 10, z.x, z.y); c.stroke(); };
    for (const [lw, col, up] of [[40, '#2c2350', 0], [28, '#6a53d9', 0], [6, '#b7a8ff', 6]]) { c.strokeStyle = col; c.lineWidth = lw * (w > 1000 ? 1 : 0.8); c.save(); c.translate(0, -up); line(); c.restore(); }

    const coin = (x, y, s) => at(x, y, s, 0, () => { c.translate(-20, -20); props.paintCoin(c); });
    if (L.nest) { for (const [x, y] of [[1190, 520], [1330, 480], [1470, 530]]) coin(x, y, 2.3); at(730, 500, 1.9, -0.15, () => { c.translate(-45, -45); props.paintGem(c); }); }
    else { const s = w < h ? 1 : 0.75; coin(675, y0 - 210 * s, 2 * s); coin(735, y0 - 110 * s, 1.7 * s); at(125, y0 - 215 * s, 1.8 * s, -0.15, () => { c.translate(-45, -45); props.paintGem(c); }); }

    // The hero. Its face is drawn by the game through a small stand-in for Phaser's pen.
    at(mid, dip - 8 - 25 * L.egg, L.egg, 0.1, () => {
      c.save(); c.translate(-egg.EGG_PIC / 2, -egg.EGG_PIC / 2); egg.paintEgg(c, skins.skinById('classic')); c.restore();
      const css = (n, o = 1) => `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${o})`, pen = {
        clear() { return pen; }, fillStyle(n, o) { c.fillStyle = css(n, o); return pen; }, lineStyle(lw, n, o) { c.lineWidth = lw; c.strokeStyle = css(n, o); return pen; },
        fillEllipse(x, y, a, b) { c.beginPath(); c.ellipse(x, y, a / 2, b / 2, 0, 0, 7); c.fill(); return pen; }, fillCircle(x, y, r) { return pen.fillEllipse(x, y, r * 2, r * 2); },
        lineBetween(x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); return pen; },
      };
      egg.drawFace(pen, 'scared', 1, 0.2, 0.9, 0);
    });

    const colours = ['#ffe07a', '#ffb0c2', '#9be86a', '#8fdcff']; let n = 0;
    const words = config.GAME_TITLE.split(' '), lines = L.title.length > 1 && words.length > 1 ? [words.slice(0, -1).join(' '), words.at(-1)] : [config.GAME_TITLE];
    for (const [i, text] of lines.entries()) {
      const [y, wanted] = L.title[i];
      const width = (px) => { c.font = `800 ${px}px ${config.FONT}`; return c.measureText(text).width + text.length * px * 0.05; }, px = Math.min(wanted, wanted * (w - 90) / width(wanted)), total = width(px);
      const glyphs = []; let x = mid - total / 2; for (const ch of text) { const cw = c.measureText(ch).width + px * 0.05; glyphs.push([ch, x + cw / 2, n++]); x += cw; }
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const pass of [0, 1, 2]) for (const [ch, gx, i] of glyphs) { const u = (gx - mid) / (w / 2); at(gx, y + u * u * px * 0.14, 1, u * 0.12, () => { if (pass === 2) { c.fillStyle = colours[i % 4]; c.fillText(ch, 0, 0); } else { c.lineWidth = px * 0.24; c.strokeStyle = pass ? '#46305e' : 'rgba(50,30,80,.45)'; c.strokeText(ch, 0, pass ? 0 : px * 0.07); } }); }
    }
    return cv.toDataURL('image/png');
  }, { w, h, L: LAYOUT[name] });
  await browser.close();
  return Buffer.from(png.split(',')[1], 'base64');
}

/** Four moments, each with a line being drawn, played by the levels' recorded winning runs. */
const CLIPS = [['farm-3', 0, 2.1], ['volcano-4', 1, 1.0], ['forest-5', 1, 1.0], ['snow-6', 1, 1.0]], CLIP = Math.round(4.1 * FPS);
async function clip(w, h, [id, nth, lead]) {
  const { browser, page } = await open(w, h, id), tape = tapes[id], from = Math.max(0, tape.ink[nth][0] - Math.round(lead * 5)), shots = [];
  await page.evaluate(({ tape, from }) => {
    const g = window.__game, s = g.scene.getScene('Game'), press = (k) => ({ move: 'lL'.includes(k) ? -1 : 'rR'.includes(k) ? 1 : 0, hop: 'LR^'.includes(k) });
    g.loop.sleep(); s.phase = 'play'; s.lag = 1e-6; s.follow.setZoom(2);
    let n = 0, queue = [], pen = null, inked = -1;
    const wish = () => { const c = press(tape.keys[Math.floor(n / 6)] ?? '.'); return { move: c.move, hop: c.hop && n % 6 < 3 }; };
    s.controls.read = () => wish();
    const lines = () => { if (n % 6 === 0 && n !== inked) for (const [b, i] of tape.ink) if (b === n / 6) queue.push(i); inked = n; };
    const finish = (i) => { window.__draw(s.drawing, s.level.lines[i].pts, s.sim.egg.position); s.sim.setInk(s.drawing.strokes); s.redrawInk(); s.lag = 1e-6; };
    let at = 0;
    window.__frame = (quick) => {
      if (!pen && !queue.length) { lines(); }
      if (queue.length && !pen) { const i = queue.shift(); if (quick) finish(i); else pen = { i, k: 0 }; }
      at += 1000 / 30;
      if (pen) {
        // The line grows while the world waits.
        const p = s.level.lines[pen.i].pts, seg = p.slice(1).map((b, j) => Math.hypot(b.x - p[j].x, b.y - p[j].y)), all = seg.reduce((x, y) => x + y, 0), part = [p[0]];
        let left = (++pen.k / 14) * all;
        for (let j = 0; j < seg.length && left > 0; j++) { const t = Math.min(1, left / seg[j]); for (let q = 1; q <= 8; q++) part.push({ x: p[j].x + (p[j + 1].x - p[j].x) * t * q / 8, y: p[j].y + (p[j + 1].y - p[j].y) * t * q / 8 }); left -= seg[j]; }
        s.world.sketch(part); s.phase = 'hold';
        g.step(at, 1000 / 30); s.phase = 'play';
        if (pen.k >= 14) { s.world.sketch(null); finish(pen.i); pen = null; }
        return;
      }
      if (quick) s.update(at, 1000 / 30); else g.step(at, 1000 / 30);
      n++;
    };
    while (n < from * 6) window.__frame(true);
  }, { tape, from });
  for (let i = 0; i < CLIP; i++) { await page.evaluate(() => window.__frame(false)); shots.push(await page.screenshot({ type: 'jpeg', quality: 92 })); }
  const end = await page.evaluate(() => window.__game.scene.getScene('Game').sim.status);
  await browser.close();
  if (end === 'lost') throw new Error(`${id}: the run came apart`);
  return shots;
}
const encode = (file, frames, w, h) => new Promise((done, fail) => {
  const f = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', `${FPS}`, '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=${w}:${h}`, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  f.on('error', fail).on('exit', (c) => (c ? fail(new Error(`ffmpeg ${c}`)) : done()));
  for (const x of frames) f.stdin.write(x);
  f.stdin.end();
});

if (what === 'covers') {
  const { writeFileSync } = await import('node:fs');
  await Promise.all(COVERS.map(async ([name, w, h]) => writeFileSync(`${out}/cover-${name}-${w}x${h}.png`, await cover(name, w, h))));
} else {
  for (const [name, w, h, from] of [['landscape', 1920, 1080, 'landscape-1920x1080'], ['portrait', 1080, 1620, 'portrait-800x1200']].filter(([n]) => !process.env.ONLY || process.env.ONLY === n)) {
    const clips = await Promise.all(CLIPS.map((c) => clip(w, h, c)));
    // It opens on the cover, so that the picture seems to come to life.
    const page = await (await chromium.launch()).newPage({ viewport: { width: w, height: h } });
    await page.setContent(`<body style="margin:0"><img style="width:${w}px;height:${h}px" src="data:image/png;base64,${readFileSync(`${out}/cover-${from}.png`, 'base64')}">`);
    const still = await page.screenshot({ type: 'jpeg', quality: 95 }); await page.context().browser().close();
    await encode(`${out}/preview-${name}-${w}x${h}.mp4`, [...Array(Math.round(0.6 * FPS)).fill(still), ...clips.flat()], w, h);
    console.log(`${name}: ${((clips.flat().length + 0.6 * FPS) / FPS).toFixed(1)} s`);
  }
}
