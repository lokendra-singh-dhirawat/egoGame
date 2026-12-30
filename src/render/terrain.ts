import type { Hazard, Level, Solid, Theme } from '../levels/types';
import type { MaterialName } from '../physics/constants';
import { dist, lerp, pointInPoly, type Pt } from '../utils/geometry';
import { seededRandom } from '../utils/random';
import { ellipse, gradient, type Ctx } from './bake';

const EARTH: Record<Theme, [string, string, string]> = {
  farm: ['#c98a58', '#8d5638', 'rgba(90,45,25,.22)'],
  forest: ['#8a6a52', '#4b3a3a', 'rgba(35,25,30,.28)'],
  snow: ['#8ea0c6', '#566797', 'rgba(40,50,100,.2)'],
  desert: ['#e3a468', '#a5603c', 'rgba(120,60,30,.22)'],
  volcano: ['#8a5a66', '#4a3047', 'rgba(35,15,35,.25)'],
  space: ['#8d7bb8', '#4b3b7c', 'rgba(30,20,70,.26)'],
};
const ROCK: [string, string] = ['#9aa3b5', '#5d667e'];
const CAPS: Partial<Record<MaterialName, [string, string, string]>> = {
  grass: ['#4fa648', '#7ed35c', '#a9ea75'],
  moss: ['#2f8f7c', '#58c9a4', '#a0f0cb'],
  snow: ['#c3d8f5', '#ffffff', '#ffffff'],
  sand: ['#eab869', '#ffdc93', '#fff0c0'],
  moon: ['#a596cf', '#cfc3ec', '#efe8ff'],
};

const trace = (c: Ctx, pts: Pt[], close = true) => {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  if (close) c.closePath();
};

function box(pts: Pt[]) {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return { x1: Math.max(-1500, Math.min(...xs)), x2: Math.min(2400, Math.max(...xs)), y1: Math.max(-700, Math.min(...ys)), y2: Math.min(1700, Math.max(...ys)) };
}

/** Runs of the outline that face the sky. Outlines are clockwise, so those edges head right. */
function skyward(outline: Pt[]): Pt[][] {
  const runs: Pt[][] = [];
  let run: Pt[] = [];
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    if (b.x - a.x > Math.abs(b.y - a.y) * 0.35) { if (!run.length) run.push(a); run.push(b); }
    else if (run.length) { runs.push(run); run = []; }
  });
  if (run.length) runs.push(run);
  return runs;
}

function cap(c: Ctx, run: Pt[], mat: MaterialName, rnd: () => number): void {
  const [dark, main, light] = CAPS[mat]!;
  const depth = mat === 'snow' ? 24 : 18;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'butt';
  for (const [col, width] of [[dark, depth * 2 + 6], [main, depth * 2 - 6]] as const) { trace(c, run, false); c.strokeStyle = col; c.lineWidth = width; c.stroke(); }
  // An uneven lower edge, so the turf looks laid by hand.
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i], len = dist(a, b);
    for (let d = 6; d < len; d += 15 + rnd() * 10) {
      const x = lerp(a.x, b.x, d / len), y = lerp(a.y, b.y, d / len);
      if (x > -900 && x < 1800) ellipse(c, x, y + depth - 4, 8 + rnd() * 4, 7 + rnd() * 5, main);
    }
  }
  trace(c, run.map((p) => ({ x: p.x, y: p.y + 4 })), false);
  c.strokeStyle = light; c.lineWidth = 5; c.stroke();
  c.restore();
}

function tufts(c: Ctx, run: Pt[], mat: MaterialName, rnd: () => number): void {
  if (mat !== 'grass' && mat !== 'moss') return;
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i], len = dist(a, b);
    for (let d = 14 + rnd() * 20; d < len - 6; d += 26 + rnd() * 44) {
      const x = lerp(a.x, b.x, d / len), y = lerp(a.y, b.y, d / len) + 2;
      if (x < -900 || x > 1800) continue;
      c.strokeStyle = mat === 'grass' ? '#63bd50' : '#49b795'; c.lineWidth = 3; c.lineCap = 'round';
      for (const lean of [-5, 0, 5]) { c.beginPath(); c.moveTo(x + lean * 0.4, y); c.quadraticCurveTo(x + lean * 0.6, y - 5, x + lean * 1.3, y - 8 - rnd() * 3); c.stroke(); }
      if (mat === 'grass' && rnd() < 0.22) { for (let k = 0; k < 5; k++) ellipse(c, x + Math.cos(k * 1.257) * 4, y - 13 + Math.sin(k * 1.257) * 4, 3, 3, '#fff'); ellipse(c, x, y - 13, 2.6, 2.6, '#ffcf4d'); }
    }
  }
}

function paintWood(c: Ctx, o: Pt[]): void {
  const a = Math.atan2(o[1].y - o[0].y, o[1].x - o[0].x), w = dist(o[0], o[1]), h = dist(o[1], o[2]);
  c.save();
  c.translate(o[0].x, o[0].y); c.rotate(a);
  c.fillStyle = gradient(c, 0, h, '#d9a066', '#a8693f'); c.beginPath(); c.roundRect(0, 0, w, h, 4); c.fill();
  c.clip();
  c.strokeStyle = 'rgba(110,60,30,.35)'; c.lineWidth = 2;
  if (w >= h) for (let y = 7; y < h; y += 9) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y - 3, w * 0.6, y + 3, w, y); c.stroke(); }
  else for (let y = 24; y < h; y += 34) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  c.fillStyle = 'rgba(255,235,190,.5)'; c.fillRect(0, 0, w, 3);
  c.restore();
  c.strokeStyle = '#7d4a2d'; c.lineWidth = 3; trace(c, o); c.stroke();
}

function paintSolid(c: Ctx, s: Solid, theme: Theme, seed: number): void {
  const rnd = seededRandom(seed), b = box(s.outline), o = s.outline;
  if (s.kind === 'peg') {
    const x = (b.x1 + b.x2) / 2, y = (b.y1 + b.y2) / 2, r = (b.x2 - b.x1) / 2;
    ellipse(c, x + 1, y + 3, r + 1, r + 1, 'rgba(40,20,10,.35)'); ellipse(c, x, y, r, r, '#8a5636'); ellipse(c, x, y - 1, r - 3, r - 3, '#e2ae74'); ellipse(c, x, y - 1, r * 0.35, r * 0.35, '#b57a4b');
    return;
  }
  if (s.kind === 'mushroom') {
    const x = (b.x1 + b.x2) / 2, w = b.x2 - b.x1, h = b.y2 - b.y1;
    c.fillStyle = gradient(c, b.y2 - 4, b.y2 + h * 0.7, '#fff3dc', '#dcc6a2'); c.beginPath(); c.moveTo(x - w * 0.16, b.y2 - 4); c.lineTo(x + w * 0.16, b.y2 - 4); c.lineTo(x + w * 0.21, b.y2 + h * 0.72); c.lineTo(x - w * 0.21, b.y2 + h * 0.72); c.fill();
    trace(c, o); c.fillStyle = gradient(c, b.y1, b.y2, '#c98bf0', '#8f55c9'); c.fill(); c.strokeStyle = '#6d3fa3'; c.lineWidth = 3; c.stroke();
    for (const [dx, dy, r] of [[-0.27, 0.62, 9], [0.02, 0.36, 12], [0.3, 0.66, 8]]) ellipse(c, x + dx * w, b.y1 + dy * h, r, r * 0.72, '#fdf0ff');
    return;
  }
  if (s.mat === 'wood' && o.length === 4 && s.kind === 'block') { paintWood(c, o); return; }

  c.save();
  trace(c, o);
  if (s.mat === 'ice') c.fillStyle = gradient(c, b.y1, Math.min(b.y2, b.y1 + 520), '#d8f6ff', '#8fd0f2', '#5a9bd6');
  else if (s.mat === 'hay') c.fillStyle = gradient(c, b.y1, b.y2, '#ffdf7e', '#e2a83f');
  else if (s.mat === 'wood') c.fillStyle = gradient(c, b.y1, b.y2, '#cf9560', '#93583a');
  else if (s.mat === 'rock') c.fillStyle = gradient(c, b.y1, Math.min(b.y2, b.y1 + 700), ...ROCK);
  else if (s.mat === 'snow' && s.kind === 'block') c.fillStyle = gradient(c, b.y1, b.y2, '#ffffff', '#c6d9f4');
  else c.fillStyle = gradient(c, b.y1, Math.min(b.y2, b.y1 + 560), EARTH[theme][0], EARTH[theme][1]);
  c.fill();
  c.clip();

  if (s.mat === 'ice') {
    c.strokeStyle = 'rgba(255,255,255,.45)';
    for (let i = 0; i < 40; i++) { const x = lerp(-300, 1200, rnd()), y = lerp(b.y1, 1100, rnd()), l = 20 + rnd() * 40; c.lineWidth = 3 + rnd() * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l); c.stroke(); }
  } else if (s.mat === 'hay') {
    c.lineWidth = 2;
    for (let i = 0; i < 90; i++) { const x = lerp(b.x1, b.x2, rnd()), y = lerp(b.y1, b.y2, rnd()); c.strokeStyle = rnd() < 0.5 ? 'rgba(180,120,30,.5)' : 'rgba(255,245,180,.7)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 12 * (rnd() - 0.5), y + 9 * (rnd() - 0.5)); c.stroke(); }
    c.fillStyle = '#c77a4a'; c.fillRect(b.x1, lerp(b.y1, b.y2, 0.28), b.x2 - b.x1, 4); c.fillRect(b.x1, lerp(b.y1, b.y2, 0.7), b.x2 - b.x1, 4);
  } else if (s.mat === 'wood') {
    c.strokeStyle = 'rgba(90,45,25,.35)'; c.lineWidth = 3;
    for (let y = b.y1; y < b.y2; y += 26) { c.beginPath(); c.moveTo(b.x1, y); c.lineTo(b.x2, y); c.stroke(); }
  } else {
    const small = s.kind === 'block';
    for (let i = 0; i < (small ? 8 : 130); i++) {
      const x = small ? lerp(b.x1, b.x2, rnd()) : lerp(-500, 1400, rnd()), y = small ? lerp(b.y1, b.y2, rnd()) : lerp(b.y1, 1200, rnd()), r = 4 + rnd() * (small ? 6 : 14);
      ellipse(c, x, y, r, r * 0.6, s.mat === 'rock' ? 'rgba(40,45,70,.15)' : s.mat === 'snow' && small ? 'rgba(120,150,210,.12)' : EARTH[theme][2], rnd());
    }
  }
  const runs = skyward(o);
  if (CAPS[s.mat] && s.kind === 'ground') for (const run of runs) cap(c, run, s.mat, rnd);
  c.restore();

  c.strokeStyle = { ice: '#f4fdff', hay: '#b9822c', wood: '#744427', rock: '#4c5570' }[s.mat as string] ?? 'rgba(50,30,40,.35)';
  c.lineWidth = s.mat === 'ice' ? 6 : 3;
  trace(c, o); c.stroke();
  if (s.mat === 'rock') { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 3; for (const run of runs) { trace(c, run.map((p) => ({ x: p.x, y: p.y + 4 })), false); c.stroke(); } }
  if (s.kind === 'ground') for (const run of runs) tufts(c, run, s.mat, rnd);
}

function paintHazard(c: Ctx, h: Hazard): void {
  const o = h.poly;
  if (h.kind === 'spikes') {
    const w = dist(o[0], o[1]), tall = dist(o[1], o[2]), n = Math.max(2, Math.round(w / 24)), a = Math.atan2(o[1].y - o[0].y, o[1].x - o[0].x);
    c.save(); c.translate(o[0].x, o[0].y); c.rotate(a);
    for (let i = 0; i < n; i++) {
      const x = (i * w) / n, d = w / n;
      c.beginPath(); c.moveTo(x, tall + 4); c.lineTo(x + d / 2, -4); c.lineTo(x + d, tall + 4); c.closePath(); c.fillStyle = '#dfe5f2'; c.fill();
      c.beginPath(); c.moveTo(x + d / 2, -4); c.lineTo(x + d, tall + 4); c.lineTo(x + d * 0.55, tall + 4); c.closePath(); c.fillStyle = '#8f9bb8'; c.fill();
      c.beginPath(); c.moveTo(x + d * 0.36, 5); c.lineTo(x + d / 2, -4); c.lineTo(x + d * 0.64, 5); c.closePath(); c.fillStyle = '#ff6f6f'; c.fill();
    }
    c.restore();
  } else if (h.kind === 'thorns') {
    const b = box(o), x = (b.x1 + b.x2) / 2, y = (b.y1 + b.y2) / 2, r = (b.x2 - b.x1) / 2;
    paintBurr(c, x, y, r);
  }
}

/** A prickly bramble ball; its red tips mark it as dangerous. */
export function paintBurr(c: Ctx, x: number, y: number, r: number): void {
  const n = Math.max(9, Math.round(r / 2.8));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, tip = r * 1.12, base = r * 0.72;
    const at = (rad: number, turn: number): [number, number] => [x + Math.cos(a + turn) * rad, y + Math.sin(a + turn) * rad];
    c.beginPath(); c.moveTo(...at(base, -0.2)); c.lineTo(...at(tip, 0)); c.lineTo(...at(base, 0.2)); c.fillStyle = '#6c3b78'; c.fill();
    c.beginPath(); c.moveTo(...at(r * 0.98, -0.05)); c.lineTo(...at(tip, 0)); c.lineTo(...at(r * 0.98, 0.05)); c.fillStyle = '#ff7b8b'; c.fill();
  }
  ellipse(c, x, y, r * 0.8, r * 0.8, gradient(c, y - r, y + r, '#a865a8', '#5c3170'));
  c.strokeStyle = 'rgba(255,200,240,.35)'; c.lineWidth = Math.max(2, r * 0.07);
  for (const k of [0.3, 0.55]) { c.beginPath(); c.arc(x, y, r * k, 3.4 + k, 5.4 + k); c.stroke(); }
}

/** Everything in the level that never moves, in field coordinates. */
export function paintScenery(c: Ctx, level: Level): void {
  for (const h of level.hazards) paintHazard(c, h);
  // A nest sunk into the ground gets a shaded hollow behind it instead of a view of the sky.
  const { x, y } = level.nest, inGround = (px: number) => level.solids.some((s) => s.kind === 'ground' && s.parts.some((p) => pointInPoly({ x: px, y: y - 18 }, p)));
  if (inGround(x - 68) && inGround(x + 68)) { c.fillStyle = gradient(c, y - 42, y, EARTH[level.theme][1], '#3d2836'); c.fillRect(x - 66, y - 38, 132, 40); }
  level.solids.forEach((s, i) => s.mat !== 'brick' && paintSolid(c, s, level.theme, i * 131 + level.id.length * 17));
  // Rails show where moving things travel, which is also where ink will not hold.
  c.save();
  c.setLineDash([4, 12]); c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.65)';
  for (const m of level.movers) { c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x + m.dx, m.y + m.dy); c.stroke(); }
  for (const s of level.swings) { c.beginPath(); c.arc(s.x, s.y, s.len, Math.PI / 2 - s.amp, Math.PI / 2 + s.amp); c.stroke(); }
  c.restore();
}
