import type { Hazard, Level, Solid, Theme } from '../levels/types';
import type { MaterialName } from '../physics/constants';
import { boxesMeet, boxOf, dist, lerp, type Box, type Pt } from '../utils/geometry';
import { seededRandom } from '../utils/random';
import { ellipse, gradient, type Ctx } from './bake';

const EARTH: Record<Theme, [string, string, string]> = {
  farm: ['#c98a58', '#8d5638', 'rgba(90,45,25,.22)'],
  forest: ['#8a6a52', '#4b3a3a', 'rgba(35,25,30,.28)'],
  snow: ['#8ea0c6', '#566797', 'rgba(40,50,100,.2)'],
  desert: ['#e3a468', '#a5603c', 'rgba(120,60,30,.22)'],
  volcano: ['#8a5a66', '#4a3047', 'rgba(35,15,35,.25)'],
  space: ['#8d7bb8', '#4b3b7c', 'rgba(30,20,70,.26)'],
  garden: ['#a9764f', '#6b4234', 'rgba(60,30,25,.26)'],
  falls: ['#6f7f86', '#3d4c5c', 'rgba(20,35,50,.28)'],
  haunted: ['#6b5a72', '#372f4a', 'rgba(20,12,35,.32)'],
  cave: ['#6a7196', '#333a5e', 'rgba(15,18,45,.3)'],
  factory: ['#8b93a8', '#535c75', 'rgba(25,30,50,.24)'],
  sky: ['#b98f6c', '#7d5a52', 'rgba(70,35,40,.22)'],
};
const ROCKS: Partial<Record<Theme, [string, string]>> = { cave: ['#7b83ab', '#3a4168'], volcano: ['#7d6474', '#3f2d42'], desert: ['#d8a071', '#8f5a42'], forest: ['#7f8a7c', '#454f4c'], haunted: ['#7a6f92', '#3f3759'], snow: ['#93a8cf', '#53648f'] };
const ROCK: [string, string] = ['#9aa3b5', '#5d667e'];
const CAPS: Partial<Record<MaterialName, [string, string, string]>> = {
  grass: ['#4fa648', '#7ed35c', '#a9ea75'],
  moss: ['#2f8f7c', '#58c9a4', '#a0f0cb'],
  snow: ['#c3d8f5', '#ffffff', '#ffffff'],
  sand: ['#eab869', '#ffdc93', '#fff0c0'],
  moon: ['#a596cf', '#cfc3ec', '#efe8ff'],
  cloud: ['#cfe0f5', '#ffffff', '#ffffff'],
  mud: ['#4a3a2c', '#7a5f42', '#a58860'],
  rock: ['#4a5068', '#8088a2', '#b3bbd0'],
  ice: ['#7cc0ea', '#d9f6ff', '#ffffff'],
};

const trace = (c: Ctx, pts: Pt[], close = true) => {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  if (close) c.closePath();
};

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
      ellipse(c, x, y + depth - 4, 8 + rnd() * 4, 7 + rnd() * 5, main);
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

/** Stones bedded in the soil: scattered through it, and packed along the edges. */
function pebbles(c: Ctx, o: Pt[], b: Box, theme: Theme, rnd: () => number, view: Box): void {
  const shade = EARTH[theme][2], area = (b.x2 - b.x1) * Math.min(700, b.y2 - b.y1);
  const stone = (x: number, y: number, r: number, turn: number, k: number) => {
    if (x < view.x1 - 20 || x > view.x2 + 20 || y < view.y1 - 20 || y > view.y2 + 20) return;
    ellipse(c, x, y + 2, r, r * 0.66, shade, turn); ellipse(c, x, y, r, r * 0.62, k < 0.5 ? 'rgba(255,240,225,.13)' : 'rgba(255,240,225,.22)', turn);
  };
  for (let i = 0; i < Math.min(320, area / 5200); i++) stone(lerp(b.x1, b.x2, rnd()), lerp(b.y1, Math.min(b.y2, b.y1 + 900), rnd()), 4 + rnd() * 10, rnd() * 3, rnd());
  o.forEach((p, i) => { const q = o[(i + 1) % o.length], len = Math.min(2400, dist(p, q)); for (let d = 10; d < len; d += 20 + rnd() * 26) { const t = d / dist(p, q); stone(lerp(p.x, q.x, t) + (rnd() - 0.5) * 34, lerp(p.y, q.y, t) + (rnd() - 0.5) * 34, 5 + rnd() * 8, rnd() * 3, rnd()); } });
}

/** Vines and roots trailing from the underside of an island. */
function trailing(c: Ctx, s: Solid, theme: Theme, rnd: () => number): void {
  if (s.kind !== 'isle' || ['snow', 'factory', 'desert', 'volcano', 'space'].includes(theme) || s.mat === 'cloud') return;
  const n = s.outline.length, col = theme === 'haunted' ? '#4b3d63' : theme === 'cave' ? '#3f6f7c' : '#3f8a45';
  for (let i = Math.ceil(n / 2); i < n - 1; i++) {
    if (rnd() < 0.45) continue;
    const p = s.outline[i], len = 24 + rnd() * 70, sway = (rnd() - 0.5) * 30;
    c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.moveTo(p.x, p.y - 6); c.quadraticCurveTo(p.x + sway, p.y + len * 0.5, p.x + sway * 0.4, p.y + len); c.stroke();
    for (let d = 0.3; d < 1; d += 0.24) ellipse(c, p.x + sway * d * 0.9 + 5, p.y + len * d, 7, 4, col, 0.6);
  }
}

function paintSolid(c: Ctx, s: Solid, theme: Theme, seed: number, view: Box): void {
  const rnd = seededRandom(seed), b = boxOf(s.outline), o = s.outline;
  if (s.kind === 'peg') {
    const x = (b.x1 + b.x2) / 2, y = (b.y1 + b.y2) / 2, r = (b.x2 - b.x1) / 2;
    ellipse(c, x + 1, y + 3, r + 1, r + 1, 'rgba(40,20,10,.35)'); ellipse(c, x, y, r, r, '#8a5636'); ellipse(c, x, y - 1, r - 3, r - 3, '#e2ae74'); ellipse(c, x, y - 1, r * 0.35, r * 0.35, '#b57a4b');
    return;
  }
  if (s.mat === 'wood' && s.kind === 'block' && b.y2 - b.y1 < 400) { paintWood(c, o); return; }
  trailing(c, s, theme, rnd);

  c.save();
  trace(c, o);
  const low = Math.min(b.y2, b.y1 + 700);
  c.fillStyle = s.mat === 'ice' ? gradient(c, b.y1, low, '#d8f6ff', '#8fd0f2', '#5a9bd6') : s.mat === 'hay' ? gradient(c, b.y1, b.y2, '#ffdf7e', '#e2a83f')
    : s.mat === 'wood' ? gradient(c, b.y1, b.y2, '#8a5f43', '#5c3d30') : s.mat === 'rock' ? gradient(c, b.y1, low, ...(ROCKS[theme] ?? ROCK))
      : s.mat === 'metal' ? gradient(c, b.y1, low, '#8f9ab5', '#4d566f') : s.mat === 'cloud' ? gradient(c, b.y1, b.y2, '#ffffff', '#bcd6f2')
        : s.mat === 'snow' && s.kind === 'block' ? gradient(c, b.y1, b.y2, '#ffffff', '#c6d9f4') : gradient(c, b.y1, low, EARTH[theme][0], EARTH[theme][1]);
  c.fill();
  c.clip();

  const x1 = Math.max(b.x1, view.x1), x2 = Math.min(b.x2, view.x2), y1 = Math.max(b.y1, view.y1), y2 = Math.min(b.y2, view.y2);
  if (s.mat === 'ice') {
    c.strokeStyle = 'rgba(255,255,255,.45)';
    for (let i = 0; i < Math.min(160, (b.x2 - b.x1) / 14); i++) { const x = lerp(b.x1, b.x2, rnd()), y = lerp(b.y1, low, rnd()), l = 20 + rnd() * 40; c.lineWidth = 3 + rnd() * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l); c.stroke(); }
  } else if (s.mat === 'hay') {
    c.lineWidth = 2;
    for (let i = 0; i < 90; i++) { const x = lerp(b.x1, b.x2, rnd()), y = lerp(b.y1, b.y2, rnd()); c.strokeStyle = rnd() < 0.5 ? 'rgba(180,120,30,.5)' : 'rgba(255,245,180,.7)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 12 * (rnd() - 0.5), y + 9 * (rnd() - 0.5)); c.stroke(); }
  } else if (s.mat === 'wood') {
    // The bark of a great trunk.
    for (let x = b.x1 + 14; x < b.x2; x += 26) { c.strokeStyle = 'rgba(45,25,20,.35)'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y1 - 40); for (let y = Math.floor(y1 / 60) * 60; y < y2 + 80; y += 60) c.lineTo(x + Math.sin(y / 70 + x) * 7, y); c.stroke(); }
  } else if (s.mat === 'metal') {
    c.strokeStyle = 'rgba(30,36,56,.32)'; c.lineWidth = 3;
    for (let x = Math.ceil(x1 / 120) * 120; x < x2; x += 120) { c.beginPath(); c.moveTo(x, y1); c.lineTo(x, y2); c.stroke(); }
    for (let y = b.y1 + 70; y < y2; y += 90) { c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke(); for (let x = Math.ceil(x1 / 40) * 40; x < x2; x += 40) ellipse(c, x, y - 9, 3, 3, 'rgba(255,255,255,.25)'); }
  } else if (s.mat !== 'cloud') pebbles(c, o, b, theme, rnd, view);
  const runs = s.kind === 'roof' ? [] : skyward(o);
  if (CAPS[s.mat] && s.kind !== 'block') for (const run of runs) cap(c, run, s.mat, rnd);
  if (s.mat === 'metal') for (const run of runs) {
    // Hazard tape marks where a metal floor can be walked on.
    c.lineCap = 'butt'; trace(c, run.map((p) => ({ x: p.x, y: p.y + 7 })), false); c.strokeStyle = '#e8b44a'; c.lineWidth = 14; c.stroke(); c.setLineDash([16, 16]); c.strokeStyle = '#3d4560'; c.stroke(); c.setLineDash([]); c.lineCap = 'round';
  }
  c.restore();

  c.strokeStyle = { ice: '#f4fdff', hay: '#b9822c', wood: '#442a22', rock: 'rgba(25,25,50,.55)', metal: '#363e55', cloud: '#a9c6e8' }[s.mat as string] ?? 'rgba(40,22,32,.5)';
  c.lineWidth = s.mat === 'ice' ? 5 : 3.5;
  trace(c, o); c.stroke();
  if (s.kind !== 'block') for (const run of runs) tufts(c, run, s.mat, rnd);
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
    const b = boxOf(o), x = (b.x1 + b.x2) / 2, y = (b.y1 + b.y2) / 2, r = (b.x2 - b.x1) / 2;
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

type Decor = (c: Ctx, x: number, y: number, s: number, rnd: () => number) => void;
const trunk = (c: Ctx, x: number, y: number, s: number, tall: number, col: string) => { c.strokeStyle = col; c.lineWidth = 16 * s; c.beginPath(); c.moveTo(x, y + 8); c.quadraticCurveTo(x + 8 * s, y - tall * 0.5 * s, x, y - tall * s); c.stroke(); };
const leafy = (dark: string, main: string, lit: string): Decor => (c, x, y, s, rnd) => {
  trunk(c, x, y, s, 120, '#6b4632');
  for (const [col, k] of [[dark, 1], [main, 0.86]] as const) for (const [dx, dy, r] of [[-42, -128, 40], [42, -130, 42], [0, -170, 52], [-6, -118, 40]]) ellipse(c, x + dx * s, y + (dy - (1 - k) * 40) * s, r * k * s, r * k * s, col);
  for (let i = 0; i < 6; i++) ellipse(c, x + (rnd() - 0.6) * 80 * s, y - (150 + rnd() * 50) * s, 9 * s, 6 * s, lit);
};
const bush = (dark: string, main: string, lit: string): Decor => (c, x, y, s) => { for (const [col, k] of [[dark, 1], [main, 0.82]] as const) for (const [dx, r] of [[-24, 20], [0, 28], [24, 20]]) ellipse(c, x + dx * s, y - 12 * s, r * k * s, r * k * s, col); ellipse(c, x - 8 * s, y - 26 * s, 8 * s, 5 * s, lit); };
const toadstool = (cap: string): Decor => (c, x, y, s) => { c.fillStyle = '#eadfc8'; c.fillRect(x - 5 * s, y - 24 * s, 10 * s, 28 * s); c.beginPath(); c.arc(x, y - 22 * s, 20 * s, Math.PI, 0); c.fillStyle = cap; c.fill(); for (const [dx, dy] of [[-9, -29], [6, -34], [10, -26]]) ellipse(c, x + dx * s, y + dy * s, 3 * s, 2.4 * s, 'rgba(255,255,255,.8)'); };
const fence: Decor = (c, x, y, s) => { c.fillStyle = '#a8764a'; c.fillRect(x - 46 * s, y - 24 * s, 92 * s, 6 * s); c.fillRect(x - 46 * s, y - 12 * s, 92 * s, 6 * s); for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(x + i * 20 * s - 6 * s, y + 6); c.lineTo(x + i * 20 * s - 6 * s, y - 32 * s); c.lineTo(x + i * 20 * s, y - 39 * s); c.lineTo(x + i * 20 * s + 6 * s, y - 32 * s); c.lineTo(x + i * 20 * s + 6 * s, y + 6); c.fillStyle = '#c4915c'; c.fill(); } };
const fir: Decor = (c, x, y, s) => { trunk(c, x, y, s * 0.8, 60, '#5b4238'); for (let i = 0; i < 4; i++) { const top = y - (190 - i * 38) * s, half = (26 + i * 13) * s; for (const [col, k] of [['#3f6f8f', 1], ['#f2f8ff', 0.5]] as const) { c.beginPath(); c.moveTo(x, top); c.lineTo(x + half * k, top + 58 * k * s); c.quadraticCurveTo(x, top + 66 * k * s, x - half * k, top + 58 * k * s); c.fillStyle = col; c.fill(); } } };
const cactus: Decor = (c, x, y, s) => { for (const [col, k] of [['#3f7a52', 1], ['#6bb079', 0.55]] as const) { c.strokeStyle = col; c.lineWidth = 26 * s * k; c.beginPath(); c.moveTo(x, y + 6); c.lineTo(x, y - 90 * s); c.stroke(); c.lineWidth = 16 * s * k; c.beginPath(); c.moveTo(x, y - 34 * s); c.lineTo(x + 34 * s, y - 38 * s); c.lineTo(x + 34 * s, y - 66 * s); c.moveTo(x, y - 24 * s); c.lineTo(x - 30 * s, y - 28 * s); c.lineTo(x - 30 * s, y - 50 * s); c.stroke(); } ellipse(c, x, y - 106 * s, 9 * s, 6 * s, '#f58fa3'); };
const stones = (a: string, b: string): Decor => (c, x, y, s) => { for (const [dx, r, h] of [[-22, 20, 0.7], [18, 26, 0.9], [-2, 16, 0.6]]) ellipse(c, x + dx * s, y - 4 * s, r * s, r * h * s, gradient(c, y - 26 * s, y + 6, a, b)); };
const crystal: Decor = (c, x, y, s, rnd) => { const col = ['#7fe0ff', '#c19bff', '#8df5cf'][Math.floor(rnd() * 3)]; for (const [dx, h, lean] of [[-14, 34, -9], [0, 62, 0], [15, 40, 10]]) { c.beginPath(); c.moveTo(x + (dx - 9) * s, y + 5); c.lineTo(x + (dx + 9) * s, y + 5); c.lineTo(x + (dx + lean + 7) * s, y - h * s); c.lineTo(x + (dx + lean) * s, y - (h + 13) * s); c.lineTo(x + (dx + lean - 7) * s, y - h * s); c.closePath(); c.fillStyle = col; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.stroke(); } };
const gnarled: Decor = (c, x, y, s) => { c.strokeStyle = '#3c3150'; for (const [w, pts] of [[20, [0, 8, 8, -70, -6, -140]], [10, [-2, -90, -40, -110, -58, -160]], [9, [2, -104, 34, -130, 60, -150]], [6, [-36, -116, -60, -112, -84, -128]], [6, [-6, -138, 10, -170, 6, -196]]] as const) { c.lineWidth = w * s; c.beginPath(); c.moveTo(x + pts[0] * s, y + pts[1] * s); c.quadraticCurveTo(x + pts[2] * s, y + pts[3] * s, x + pts[4] * s, y + pts[5] * s); c.stroke(); } };
const grave: Decor = (c, x, y, s) => { c.beginPath(); c.roundRect(x - 18 * s, y - 46 * s, 36 * s, 54 * s, [18 * s, 18 * s, 0, 0]); c.fillStyle = gradient(c, y - 46 * s, y, '#9a93b5', '#655c82'); c.fill(); c.fillStyle = 'rgba(40,30,60,.4)'; c.fillRect(x - 9 * s, y - 32 * s, 18 * s, 4 * s); c.fillRect(x - 9 * s, y - 24 * s, 18 * s, 4 * s); };
const lamp: Decor = (c, x, y, s) => { c.fillStyle = '#4a546e'; c.fillRect(x - 4 * s, y - 96 * s, 8 * s, 100 * s); const g = c.createRadialGradient(x, y - 104 * s, 2, x, y - 104 * s, 46 * s); g.addColorStop(0, 'rgba(255,230,150,.75)'); g.addColorStop(1, 'rgba(255,230,150,0)'); c.fillStyle = g; c.fillRect(x - 46 * s, y - 150 * s, 92 * s, 92 * s); ellipse(c, x, y - 104 * s, 11 * s, 11 * s, '#fff0b8'); };
const pipes: Decor = (c, x, y, s) => { c.strokeStyle = '#6e7a97'; c.lineWidth = 16 * s; c.beginPath(); c.moveTo(x - 30 * s, y + 8); c.lineTo(x - 30 * s, y - 50 * s); c.lineTo(x + 30 * s, y - 50 * s); c.lineTo(x + 30 * s, y + 8); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 4 * s; c.stroke(); };
const flowers: Decor = (c, x, y, s, rnd) => { for (let i = 0; i < 3; i++) { const fx = x + (i - 1) * 18 * s, fy = y - (18 + rnd() * 14) * s, col = ['#ffb3cb', '#ffe08a', '#c9b5ff', '#ffffff'][Math.floor(rnd() * 4)]; c.strokeStyle = '#4f9f54'; c.lineWidth = 3; c.beginPath(); c.moveTo(fx, y + 4); c.lineTo(fx, fy); c.stroke(); for (let k = 0; k < 5; k++) ellipse(c, fx + Math.cos(k * 1.257) * 5 * s, fy + Math.sin(k * 1.257) * 5 * s, 4.4 * s, 4.4 * s, col); ellipse(c, fx, fy, 3 * s, 3 * s, '#ffcf4d'); } };
const embers = stones('#6b4a5c', '#33212f');

const GROVES: Record<Theme, Decor[]> = {
  farm: [leafy('#3c8c46', '#5fb457', '#a5df79'), bush('#3c8c46', '#66bb5c', '#aee586'), fence, flowers, flowers, toadstool('#d9a05c')],
  garden: [flowers, flowers, flowers, bush('#4a9a68', '#77c48b', '#c0ecb8'), leafy('#d9799c', '#f3a2bd', '#ffe0ea'), toadstool('#c79be8')],
  falls: [bush('#2f7f6a', '#4fae86', '#a4e6bb'), stones('#9db4ba', '#566b77'), leafy('#2b7a62', '#4aa67c', '#9adfae'), flowers],
  forest: [leafy('#1f5f4d', '#358a5e', '#86c878'), leafy('#1f5f4d', '#2f7d5b', '#79bd74'), bush('#246852', '#3c9465', '#8fd07f'), toadstool('#e0a85a'), stones('#8b9a8a', '#4c5a54')],
  haunted: [gnarled, gnarled, grave, bush('#453a63', '#655689', '#9a88c4'), toadstool('#8f7bd6')],
  cave: [crystal, crystal, stones('#8f97bf', '#474e78'), toadstool('#6fc7e8')],
  desert: [cactus, stones('#e6b382', '#a06a48'), cactus, bush('#8c8a4a', '#b3ad62', '#dfd890')],
  volcano: [embers, embers, gnarled, stones('#8d6f80', '#4a3447')],
  factory: [lamp, pipes, pipes],
  snow: [fir, fir, stones('#dbe8fb', '#8fa6d0'), bush('#8fb0d8', '#eef6ff', '#ffffff')],
  sky: [flowers, bush('#5aa86a', '#86cf86', '#cdf2b4'), leafy('#5fae74', '#8fd48f', '#d6f5bd')],
  space: [crystal, stones('#b3a4da', '#6b5a9c')],
};

/** Plants and rubbish standing on open ground, well clear of anything the player has to read. */
function dress(c: Ctx, level: Level, view: Box): void {
  const keep = [level.nest, level.egg, ...level.checkpoints, ...level.signs, ...level.springs, ...level.plates, ...level.doors, ...level.traps];
  level.solids.forEach((s, n) => {
    if (s.kind === 'roof' || s.kind === 'block' || s.kind === 'peg') return;
    const rnd = seededRandom(n * 71 + level.id.length * 13 + level.name.length), grove = GROVES[level.theme];
    for (const run of skyward(s.outline)) for (let i = 1; i < run.length; i++) {
      const a = run[i - 1], b = run[i], len = dist(a, b);
      if (Math.abs(b.y - a.y) > (b.x - a.x) * 0.6) continue;
      for (let d = 46 + rnd() * 60; d < len - 40; d += 90 + rnd() * 170) {
        const x = lerp(a.x, b.x, d / len), y = lerp(a.y, b.y, d / len), size = 0.75 + rnd() * 0.5, paint = grove[Math.floor(rnd() * grove.length)];
        const crowded = keep.some((k) => Math.abs(k.x - x) < 75 && Math.abs(k.y - y) < 260), covered = level.solids.some((o) => o !== s && o.parts.some((p) => { const q = boxOf(p); return x > q.x1 - 50 && x < q.x2 + 50 && y > q.y1 && y - 210 * size < q.y2; }));
        if (crowded || covered || x < view.x1 - 160 || x > view.x2 + 160 || y < view.y1 - 20 || y > view.y2 + 280) continue;
        // Its own numbers, so that it looks the same from every tile it falls in.
        c.save(); paint(c, x, y + 4, size, seededRandom(Math.round(x * 7 + y))); c.restore();
      }
    }
  });
}

/** Everything in the level that never moves, in world coordinates, as far as it falls within `view`. */
export function paintScenery(c: Ctx, level: Level, view: Box): void {
  dress(c, level, view);
  for (const h of level.hazards) if (boxesMeet(boxOf(h.poly, 20), view)) paintHazard(c, h);
  level.solids.forEach((s, i) => { if (boxesMeet(boxOf(s.outline, 110), view)) paintSolid(c, s, level.theme, i * 131 + level.id.length * 17, view); });
  // Rails show where moving things travel, which is also where ink will not hold.
  c.save();
  c.setLineDash([4, 12]); c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.6)';
  const rail = (m: { x: number; y: number; dx: number; dy: number }) => { c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x + m.dx, m.y + m.dy); c.stroke(); };
  level.movers.forEach(rail);
  for (const t of level.traps) {
    if (t.t === 'saw' || (t.t === 'launcher' && t.dx)) rail(t);
    if (t.t === 'pendulum') { c.beginPath(); c.arc(t.x, t.y, t.len, Math.PI / 2 - t.amp, Math.PI / 2 + t.amp); c.stroke(); }
  }
  c.restore();
}
/** Whether a stretch of the map has any scenery in it. */
export const hasScenery = (level: Level, view: Box): boolean => [...level.solids.map((s) => boxOf(s.outline, 240)), ...level.hazards.map((h) => boxOf(h.poly, 20)), ...level.traps.map((t) => ({ x1: t.x - 500, y1: t.y - 500, x2: t.x + 500, y2: t.y + 500 })), ...level.movers.map((m) => boxOf([m, { x: m.x + m.dx, y: m.y + m.dy }], 20))].some((b) => boxesMeet(b, view));
