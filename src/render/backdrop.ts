import type { Mood, Theme } from '../levels/types';
import { seededRandom } from '../utils/random';
import { ellipse, gradient, type Ctx } from './bake';

interface Palette { sky: string[]; far: string; mid: string; near: string; glow: string }
export const PALETTES: Record<Theme, Palette> = {
  farm: { sky: ['#5ec8f2', '#a8e6f7', '#fdf3cf'], far: '#a5d9b4', mid: '#86cc83', near: '#64b867', glow: '#fff6c9' },
  forest: { sky: ['#1f6f78', '#57ad97', '#d4e7a5'], far: '#4e9c8a', mid: '#347e6c', near: '#215c52', glow: '#f3ffc4' },
  snow: { sky: ['#5b7fd6', '#a3c4f3', '#f8e3ee'], far: '#a9bfe8', mid: '#c4d6f3', near: '#dfeafb', glow: '#ffffff' },
  desert: { sky: ['#f08a5d', '#f9c270', '#fdeebb'], far: '#e5a067', mid: '#dc8a54', near: '#c97445', glow: '#fff3c0' },
  volcano: { sky: ['#4a3a86', '#d9698a', '#ffd08a'], far: '#a4577f', mid: '#4f9a86', near: '#2f7f6b', glow: '#fff0b8' },
  garden: { sky: ['#6fc3f5', '#bfe6fa', '#ffe9f0'], far: '#b5dfc6', mid: '#8fce9f', near: '#6db985', glow: '#fff6d8' },
  falls: { sky: ['#3f9fd0', '#8fd3ea', '#e3f7ee'], far: '#7fb9c4', mid: '#5a9fae', near: '#3f8290', glow: '#ffffff' },
  haunted: { sky: ['#2a2350', '#59468a', '#a779a8'], far: '#6a5a96', mid: '#4d4177', near: '#372f5a', glow: '#f4ecd0' },
  cave: { sky: ['#141a35', '#26305a', '#3e4a7c'], far: '#34406e', mid: '#2a3360', near: '#1f264b', glow: '#7fd4ff' },
  factory: { sky: ['#4f6184', '#8c9ab5', '#e0c9b0'], far: '#8390ab', mid: '#6b7794', near: '#525d7a', glow: '#ffe6b8' },
  sky: { sky: ['#4aa3ee', '#97d2fb', '#fdf0dc'], far: '#c3e4fa', mid: '#dcefff', near: '#f3faff', glow: '#fffbe0' },
  space: { sky: ['#1b1446', '#3d2b7d', '#8a55a6'], far: '#5b3f94', mid: '#46307d', near: '#342465', glow: '#ffe9ff' },
};

function ridge(c: Ctx, w: number, h: number, base: number, waves: [number, number, number][], fill: string | CanvasGradient): void {
  c.beginPath();
  c.moveTo(0, h);
  for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, base + waves.reduce((y, [amp, len, shift]) => y + Math.sin(x / len + shift) * amp, 0));
  c.lineTo(w, h);
  c.fillStyle = fill;
  c.fill();
}

function roundTree(c: Ctx, x: number, y: number, s: number, leaf: string, lit: string): void {
  c.fillStyle = '#8a5f43';
  c.fillRect(x - 5 * s, y - 40 * s, 10 * s, 44 * s);
  for (const [dx, dy, r] of [[-22, -52, 24], [22, -52, 24], [0, -74, 32]]) ellipse(c, x + dx * s, y + dy * s, r * s, r * s, leaf);
  ellipse(c, x - 9 * s, y - 84 * s, 13 * s, 10 * s, lit);
}

function pine(c: Ctx, x: number, y: number, s: number, leaf: string, tip: string): void {
  for (let i = 0; i < 3; i++) {
    const top = y - (118 - i * 30) * s, half = (20 + i * 10) * s, low = top + 48 * s;
    c.beginPath(); c.moveTo(x, top); c.lineTo(x + half, low); c.quadraticCurveTo(x, low + 9 * s, x - half, low); c.closePath();
    c.fillStyle = leaf; c.fill();
    c.beginPath(); c.moveTo(x, top); c.lineTo(x + half * 0.5, top + 24 * s); c.quadraticCurveTo(x, top + 17 * s, x - half * 0.5, top + 24 * s); c.closePath();
    c.fillStyle = tip; c.fill();
  }
}

function farm(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.farm;
  if (!near) {
  ridge(c, w, h, h * 0.58, [[26, 170, 1], [12, 60, 0]], P.far);
  for (let x = 30; x < w; x += 90 + rnd() * 120) roundTree(c, x, h * 0.6 + rnd() * 10, 0.5, '#8ecb9d', '#a9dcb0');
  ridge(c, w, h, h * 0.68, [[30, 230, 3]], P.mid);
  // Crop rows curving over the hill.
  c.strokeStyle = 'rgba(255,255,200,.28)'; c.lineWidth = 7;
  for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(w * 0.16 + i * 34, h * 0.7 + 14); c.quadraticCurveTo(w * 0.1 + i * 52, h * 0.82, w * 0.02 + i * 76, h); c.stroke(); }
  const bx = w * 0.8, by = h * 0.665;
  c.fillStyle = '#e0705e'; c.fillRect(bx - 48, by - 56, 96, 74);
  c.beginPath(); c.moveTo(bx - 60, by - 52); c.lineTo(bx - 36, by - 92); c.lineTo(bx + 36, by - 92); c.lineTo(bx + 60, by - 52); c.closePath(); c.fillStyle = '#8f4a55'; c.fill();
  c.fillStyle = '#fff1dc'; c.fillRect(bx - 18, by - 28, 36, 46);
  c.fillStyle = '#b85548'; c.fillRect(bx - 14, by - 24, 28, 42);
  ellipse(c, bx, by - 68, 9, 9, '#fff1dc');
    return;
  }
  ridge(c, w, h, h * 0.82, [[20, 150, 5], [8, 50, 1]], gradient(c, h * 0.8, h, P.near, '#4c9f5b'));
  for (let x = 60; x < w; x += 170 + rnd() * 190) roundTree(c, x, h * 0.85, 0.85 + rnd() * 0.35, '#57ad5e', '#83cd74');
}

function forest(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.forest;
  const row = (y: number, s: number, gap: number, col: string, tip: string) => { for (let x = -20; x < w + 40; x += gap * (0.7 + rnd() * 0.6)) pine(c, x, y + rnd() * 14, s * (0.8 + rnd() * 0.5), col, tip); };
  if (!near) { row(h * 0.66, 1.5, 58, P.far, '#66b29b'); ridge(c, w, h, h * 0.64, [[14, 120, 2]], P.far); return; }
  row(h * 0.8, 2, 92, P.mid, '#458f79'); ridge(c, w, h, h * 0.77, [[18, 160, 0]], P.mid);
  c.fillStyle = 'rgba(250,255,190,.10)';
  for (let i = 0; i < 5; i++) { const x = w * (0.1 + i * 0.2); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60, 0); c.lineTo(x - 90, h); c.lineTo(x - 210, h); c.fill(); }
  ridge(c, w, h, h * 0.88, [[14, 90, 1], [6, 30, 0]], P.near);
  for (let i = 0; i < 16; i++) {
    const x = rnd() * w, y = h * (0.9 + rnd() * 0.05), s = 0.6 + rnd() * 0.8;
    c.fillStyle = '#e8dcbb'; c.fillRect(x - 4 * s, y - 14 * s, 8 * s, 18 * s);
    c.beginPath(); c.arc(x, y - 13 * s, 15 * s, Math.PI, 0); c.fillStyle = i % 2 ? '#d98bb0' : '#e9b45f'; c.fill();
  }
}

function peaks(c: Ctx, w: number, h: number, base: number, size: number, gap: number, rock: string, shade: string, rnd: () => number): void {
  for (let x = -gap * 0.3; x < w + gap; x += gap * (0.8 + rnd() * 0.4)) {
    const s = size * (0.75 + rnd() * 0.5), top = base - s;
    c.beginPath(); c.moveTo(x, top); c.lineTo(x + s * 0.85, h); c.lineTo(x - s * 0.85, h); c.fillStyle = rock; c.fill();
    c.beginPath(); c.moveTo(x, top); c.lineTo(x + s * 0.85, h); c.lineTo(x + s * 0.12, h); c.lineTo(x + s * 0.1, top + s * 0.45); c.fillStyle = shade; c.fill();
    c.beginPath(); c.moveTo(x, top); c.lineTo(x + s * 0.2, top + s * 0.34); c.lineTo(x + s * 0.08, top + s * 0.27); c.lineTo(x, top + s * 0.4); c.lineTo(x - s * 0.08, top + s * 0.28); c.lineTo(x - s * 0.2, top + s * 0.34); c.closePath(); c.fillStyle = '#fff'; c.fill();
  }
}

function snow(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.snow;
  if (!near) {
  peaks(c, w, h, h * 0.66, h * 0.42, 260, '#8fa8de', '#7d97d2', rnd);
  ridge(c, w, h, h * 0.68, [[22, 190, 0]], P.mid);
  for (let x = 10; x < w; x += 60 + rnd() * 90) pine(c, x, h * 0.72 + rnd() * 20, 0.6 + rnd() * 0.4, '#6d93bd', '#eef5ff');
    return;
  }
  ridge(c, w, h, h * 0.82, [[20, 140, 4], [7, 45, 0]], gradient(c, h * 0.8, h, P.near, '#b8cff0'));
  for (let x = 90; x < w; x += 210 + rnd() * 200) pine(c, x, h * 0.88, 1.1 + rnd() * 0.4, '#4f7ba9', '#fff');
}

function desert(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.desert;
  if (!near) {
  for (const fx of [0.18, 0.55, 0.86]) {
    const x = w * fx, bw = 90 + rnd() * 60, top = h * (0.42 + rnd() * 0.08);
    c.beginPath(); c.moveTo(x - bw, h); c.lineTo(x - bw * 0.72, top); c.lineTo(x + bw * 0.72, top); c.lineTo(x + bw, h); c.fillStyle = P.far; c.fill();
    c.fillStyle = 'rgba(180,90,60,.25)'; c.fillRect(x - bw * 0.76, top + 34, bw * 1.52, 12); c.fillRect(x - bw * 0.82, top + 78, bw * 1.64, 9);
  }
  ridge(c, w, h, h * 0.7, [[30, 200, 1]], P.mid);
    return;
  }
  ridge(c, w, h, h * 0.82, [[26, 170, 4]], gradient(c, h * 0.78, h, '#e79a5c', P.near));
  for (let x = 70; x < w; x += 190 + rnd() * 160) {
    const y = h * 0.86, s = 0.8 + rnd() * 0.6;
    c.strokeStyle = '#5f9c6a'; c.lineWidth = 20 * s;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 86 * s); c.stroke();
    c.lineWidth = 13 * s;
    c.beginPath(); c.moveTo(x, y - 34 * s); c.lineTo(x + 28 * s, y - 38 * s); c.lineTo(x + 28 * s, y - 62 * s); c.moveTo(x, y - 24 * s); c.lineTo(x - 26 * s, y - 28 * s); c.lineTo(x - 26 * s, y - 48 * s); c.stroke();
    ellipse(c, x, y - 98 * s, 8 * s, 6 * s, '#f58fa3');
  }
}

function palm(c: Ctx, x: number, y: number, s: number, lean: number): void {
  const tx = x + lean * 34 * s, ty = y - 104 * s;
  c.strokeStyle = '#8a5f43'; c.lineWidth = 10 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 4 * s, y - 60 * s, tx, ty); c.stroke();
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI, ex = tx + Math.cos(a) * 52 * s, ey = ty + Math.sin(a) * 22 * s + 22 * s;
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * 34 * s, ty - 26 * s + Math.sin(a) * 14 * s, ex, ey); c.quadraticCurveTo(tx + Math.cos(a) * 24 * s, ty - 8 * s, tx, ty);
    c.fillStyle = i % 2 ? '#4fb57a' : '#379a68'; c.fill();
  }
  for (const d of [-5, 5]) ellipse(c, tx + d * s, ty + 5 * s, 5 * s, 5 * s, '#6d4630');
}

function volcano(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.volcano;
  if (!near) {
  for (const [fx, size, col] of [[0.24, 0.24, '#c1708f'], [0.62, 0.44, P.far]] as const) {
    const x = w * fx, top = h * (0.72 - size), rim = h * size * 0.17, foot = h * size * 0.95;
    const glow = c.createRadialGradient(x, top, 4, x, top, h * size * 0.6);
    glow.addColorStop(0, 'rgba(255,190,90,.75)'); glow.addColorStop(1, 'rgba(255,150,90,0)');
    c.fillStyle = glow; c.fillRect(x - h * size, top - h * size, h * size * 2, h * size * 2);
    c.beginPath(); c.moveTo(x - foot, h * 0.8); c.quadraticCurveTo(x - rim * 1.8, h * 0.6, x - rim, top); c.lineTo(x + rim, top); c.quadraticCurveTo(x + rim * 1.8, h * 0.6, x + foot, h * 0.8); c.fillStyle = col; c.fill();
    c.strokeStyle = '#ff8a4c'; c.lineWidth = 9;
    for (const k of [-0.5, 0.1, 0.6]) { c.beginPath(); c.moveTo(x + rim * k, top + 2); c.quadraticCurveTo(x + rim * k * 1.4, top + 50, x + rim * k * 2.6, top + h * size * (0.35 + Math.abs(k) * 0.3)); c.stroke(); }
    ellipse(c, x, top, rim, rim * 0.24, '#ffcf6b');
  }
  ridge(c, w, h, h * 0.73, [[18, 160, 2]], P.mid);
  for (let x = 40; x < w; x += 100 + rnd() * 120) palm(c, x, h * 0.75 + rnd() * 14, 0.55 + rnd() * 0.2, rnd() < 0.5 ? -1 : 1);
    return;
  }
  ridge(c, w, h, h * 0.86, [[16, 130, 1], [6, 40, 3]], gradient(c, h * 0.84, h, '#3f9a7c', P.near));
  for (let x = 90; x < w; x += 230 + rnd() * 200) palm(c, x, h * 0.92, 1 + rnd() * 0.3, rnd() < 0.5 ? -1 : 1);
}

function space(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.space;
  if (!near) {
  for (let i = 0; i < 150; i++) ellipse(c, rnd() * w, rnd() * h * 0.85, 0.7 + rnd() * 1.9, 0.7 + rnd() * 1.9, `rgba(255,255,255,${0.3 + rnd() * 0.7})`);
  const x = w * 0.78, y = h * 0.24;
  ellipse(c, x, y, 70, 70, gradient(c, y - 70, y + 70, '#ffc98a', '#ee7c8b'));
  c.strokeStyle = '#ffe3ae'; c.lineWidth = 10;
  c.beginPath(); c.ellipse(x, y + 4, 118, 24, -0.3, -0.15, Math.PI + 0.15); c.stroke();
  ellipse(c, w * 0.16, h * 0.36, 32, 32, gradient(c, h * 0.3, h * 0.42, '#9df0e4', '#4aa5b8'));
  }
  for (const [base, col] of near ? [[0.86, P.near]] as const : [[0.74, P.mid]] as const) {
    ridge(c, w, h, h * base, [[22, 180, base * 9]], col);
    for (let i = 0; i < 9; i++) ellipse(c, rnd() * w, h * (base + 0.06 + rnd() * 0.05), 24 + rnd() * 24, 7 + rnd() * 5, 'rgba(0,0,0,.16)');
  }
}

function flower(c: Ctx, x: number, y: number, s: number, petal: string, stem: string): void {
  c.strokeStyle = stem; c.lineWidth = 9 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14 * s, y - 70 * s, x, y - 140 * s); c.stroke();
  ellipse(c, x + 26 * s, y - 60 * s, 26 * s, 10 * s, stem, -0.5); ellipse(c, x - 18 * s, y - 40 * s, 24 * s, 9 * s, stem, 0.5);
  for (let i = 0; i < 7; i++) ellipse(c, x + Math.cos(i * 0.9) * 26 * s, y - 140 * s + Math.sin(i * 0.9) * 26 * s, 17 * s, 17 * s, petal);
  ellipse(c, x, y - 140 * s, 17 * s, 17 * s, '#ffe08a');
}

function garden(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.garden;
  if (!near) {
    ridge(c, w, h, h * 0.6, [[24, 150, 2], [10, 60, 0]], P.far);
    for (let x = 60; x < w; x += 200 + rnd() * 140) {
      // Clipped hedges in balls and cones.
      if (rnd() < 0.5) for (const [dy, r] of [[-20, 40], [-76, 30], [-120, 20]]) ellipse(c, x, h * 0.62 + dy, r, r, '#93cda6');
      else { c.beginPath(); c.moveTo(x, h * 0.62 - 150); c.lineTo(x + 42, h * 0.65); c.lineTo(x - 42, h * 0.65); c.fillStyle = '#93cda6'; c.fill(); }
    }
    ridge(c, w, h, h * 0.68, [[26, 210, 0]], P.mid);
    return;
  }
  const petals = ['#f3a8bf', '#f7cf8a', '#c3b0ee', '#f6b59b'];
  for (let x = 40; x < w; x += 120 + rnd() * 120) flower(c, x, h * 0.86, 0.8 + rnd() * 0.7, petals[Math.floor(rnd() * 4)], '#62ab78');
  ridge(c, w, h, h * 0.82, [[18, 130, 1], [8, 40, 2]], gradient(c, h * 0.8, h, P.near, '#4f9b6c'));
}

function falls(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.falls;
  for (let x = near ? -60 : -120; x < w; x += (near ? 420 : 300) * (0.8 + rnd() * 0.5)) {
    const top = h * ((near ? 0.56 : 0.3) + rnd() * 0.12), cw = 130 + rnd() * 120;
    c.beginPath(); c.moveTo(x - 30, h); c.lineTo(x, top + 20); c.quadraticCurveTo(x + cw / 2, top - 26, x + cw, top + 14); c.lineTo(x + cw + 36, h); c.closePath();
    c.fillStyle = gradient(c, top, h, near ? P.near : P.far, near ? '#2f6a78' : P.mid); c.fill();
    c.fillStyle = near ? '#5fae86' : '#94cbb6'; c.beginPath(); c.ellipse(x + cw / 2, top + 6, cw / 2 + 12, 20, 0, 0, Math.PI * 2); c.fill();
    if (rnd() < 0.7) {
      const fx = x + cw * 0.35, fw = 26 + rnd() * 26;
      c.fillStyle = gradient(c, top, h, 'rgba(240,252,255,.9)', 'rgba(200,238,250,.35)'); c.fillRect(fx, top + 6, fw, h);
      c.fillStyle = 'rgba(255,255,255,.6)'; for (let k = 0; k < 3; k++) c.fillRect(fx + (k * fw) / 3 + 3, top + 14 + rnd() * 40, 4, h);
    }
  }
  if (near) ridge(c, w, h, h * 0.9, [[12, 90, 0], [6, 34, 1]], '#3a7f7c');
}

function deadTree(c: Ctx, x: number, y: number, s: number, col: string, rnd: () => number): void {
  c.strokeStyle = col;
  const limb = (x0: number, y0: number, a: number, len: number, wide: number, depth: number) => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    c.lineWidth = wide; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + Math.cos(a + 0.4) * len * 0.5, y0 + Math.sin(a + 0.4) * len * 0.5, x1, y1); c.stroke();
    if (depth) for (const turn of [-0.7 - rnd() * 0.3, 0.5 + rnd() * 0.4]) limb(x1, y1, a + turn, len * 0.68, wide * 0.6, depth - 1);
  };
  limb(x, y, -Math.PI / 2 + (rnd() - 0.5) * 0.3, 90 * s, 22 * s, 3);
}
function haunted(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.haunted;
  for (let x = 40; x < w; x += (near ? 330 : 190) * (0.7 + rnd() * 0.6)) deadTree(c, x, h * (near ? 0.9 : 0.72), near ? 1.7 : 1, near ? P.near : P.far, rnd);
  ridge(c, w, h, h * (near ? 0.86 : 0.7), [[16, 120, near ? 1 : 3], [6, 36, 0]], near ? gradient(c, h * 0.84, h, P.near, '#241f42') : P.mid);
  if (near) for (let x = 120; x < w; x += 260 + rnd() * 220) { c.beginPath(); c.roundRect(x, h * 0.83, 34, 60, [17, 17, 0, 0]); c.fillStyle = '#5d5384'; c.fill(); }
  c.fillStyle = 'rgba(200,190,235,.12)'; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(rnd() * w, h * (0.7 + rnd() * 0.2), 190, 22, 0, 0, Math.PI * 2); c.fill(); }
}

function cave(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.cave, col = near ? P.near : P.far;
  for (let x = -20; x < w; x += (near ? 150 : 90) * (0.6 + rnd() * 0.8)) {
    const len = h * ((near ? 0.12 : 0.2) + rnd() * 0.16), half = 22 + rnd() * 26;
    c.fillStyle = col;
    c.beginPath(); c.moveTo(x - half, 0); c.lineTo(x + half, 0); c.lineTo(x, len); c.fill();
    c.beginPath(); c.moveTo(x - half * 1.2, h); c.lineTo(x + half * 1.2, h); c.lineTo(x + 6, h - len * 1.3); c.fill();
  }
  ridge(c, w, h, h * (near ? 0.88 : 0.76), [[20, 90, 0], [10, 28, 2]], near ? P.near : P.mid);
  for (let i = 0; i < (near ? 9 : 14); i++) {
    const x = rnd() * w, y = h * (near ? 0.9 : 0.78) + rnd() * 20, s = 0.6 + rnd() * 0.8, tint = ['#6fd8ff', '#b58cff', '#7ff0c8'][i % 3];
    const g = c.createRadialGradient(x, y - 24 * s, 2, x, y - 24 * s, 80 * s); g.addColorStop(0, `${tint}55`); g.addColorStop(1, `${tint}00`); c.fillStyle = g; c.fillRect(x - 80 * s, y - 104 * s, 160 * s, 160 * s);
    c.globalAlpha = 0.75;
    for (const [dx, hh, lean] of [[-12, 30, -6], [0, 50, 0], [12, 34, 7]]) { c.beginPath(); c.moveTo(x + (dx - 7) * s, y); c.lineTo(x + (dx + 7) * s, y); c.lineTo(x + (dx + lean + 5) * s, y - hh * s); c.lineTo(x + (dx + lean) * s, y - (hh + 10) * s); c.lineTo(x + (dx + lean - 5) * s, y - hh * s); c.fillStyle = tint; c.fill(); }
    c.globalAlpha = 1;
  }
}

function cog(c: Ctx, x: number, y: number, r: number, col: string): void {
  c.fillStyle = col;
  for (let i = 0; i < 10; i++) { c.save(); c.translate(x, y); c.rotate((i * Math.PI) / 5); c.fillRect(-r * 0.14, -r * 1.16, r * 0.28, r * 0.4); c.restore(); }
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.arc(x, y, r * 0.42, 0, Math.PI * 2, true); c.fill();
}
function factory(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  const P = PALETTES.factory, col = near ? P.near : P.far;
  for (let x = -30; x < w; x += (near ? 260 : 170) * (0.8 + rnd() * 0.5)) {
    const bw = 100 + rnd() * 90, top = h * ((near ? 0.66 : 0.46) + rnd() * 0.1);
    c.fillStyle = gradient(c, top, h, col, near ? '#3b4560' : P.mid); c.fillRect(x, top, bw, h);
    if (rnd() < 0.55) { c.fillRect(x + bw * 0.2, top - 110, 30, 112); c.fillStyle = 'rgba(255,255,255,.14)'; for (let k = 0; k < 4; k++) ellipse(c, x + bw * 0.2 + 18 + k * 20, top - 130 - k * 22, 18 + k * 7, 14 + k * 5, 'rgba(255,255,255,.16)'); }
    c.fillStyle = 'rgba(255,220,140,.5)'; for (let wx = x + 14; wx < x + bw - 18; wx += 30) for (let wy = top + 24; wy < top + 120; wy += 38) if (rnd() < 0.6) c.fillRect(wx, wy, 14, 18);
  }
  for (let i = 0; i < (near ? 4 : 6); i++) cog(c, rnd() * w, h * (near ? 0.86 : 0.66), 40 + rnd() * 50, near ? '#5e6985' : P.mid);
  c.fillStyle = near ? '#465069' : '#74809d'; c.fillRect(0, h * (near ? 0.9 : 0.8), w, h); c.fillRect(0, h * (near ? 0.78 : 0.6), w, 12);
}

function sky(c: Ctx, w: number, h: number, rnd: () => number, near: boolean): void {
  if (!near) for (let x = 60; x < w; x += 330 + rnd() * 200) {
    const y = h * (0.3 + rnd() * 0.3), s = 0.6 + rnd() * 0.5;
    c.beginPath(); c.moveTo(x - 90 * s, y); c.quadraticCurveTo(x - 20 * s, y + 130 * s, x + 6 * s, y + 140 * s); c.quadraticCurveTo(x + 50 * s, y + 80 * s, x + 90 * s, y); c.fillStyle = '#b5bfe0'; c.fill();
    ellipse(c, x, y, 94 * s, 17 * s, '#a5dcae'); roundTree(c, x + 20 * s, y - 2, s * 0.8, '#92cfa2', '#b2e0b4');
  }
  for (let k = 0; k < 2; k++) for (let x = -40; x < w + 60; x += 70 + rnd() * 50) { const r = 50 + rnd() * 50; ellipse(c, x, h * ((near ? 0.98 : 0.84) + k * 0.06) + rnd() * 16, r * 1.3, r, near ? (k ? '#ffffff' : '#e6f3ff') : (k ? '#d4eafd' : '#c4e2fa')); }
}

const PAINTERS: Record<Theme, (c: Ctx, w: number, h: number, rnd: () => number, near: boolean) => void> = { farm, forest, snow, desert, space, volcano, garden, falls, haunted, cave, factory, sky };
const MOOD_SKY: Record<Mood, [string, string]> = { dawn: ['rgba(255,170,150,.30)', 'rgba(255,214,150,.38)'], noon: ['rgba(255,255,255,0)', 'rgba(255,255,255,0)'], dusk: ['rgba(120,60,150,.42)', 'rgba(255,140,80,.46)'], night: ['rgba(14,16,66,.72)', 'rgba(50,50,120,.58)'] };
/** Colour laid over scenery at each time of day. */
export const MOOD_TINT: Record<Mood, number> = { dawn: 0xfff0e2, noon: 0xffffff, dusk: 0xf3d0c8, night: 0xa9b2e2 };

/** One sheet of the view: 0 is the sky, 1 the distance, 2 the middle ground. */
export function paintLayer(c: Ctx, w: number, h: number, theme: Theme, layer: 0 | 1 | 2, mood: Mood = 'noon'): void {
  const P = PALETTES[theme], rnd = seededRandom(theme.length * 977 + 5 + layer);
  if (layer) { PAINTERS[theme](c, w, h, rnd, layer === 2); return; }
  c.fillStyle = gradient(c, 0, h * 0.85, ...P.sky);
  c.fillRect(0, 0, w, h);
  c.fillStyle = gradient(c, 0, h, ...MOOD_SKY[mood]);
  c.fillRect(0, 0, w, h);
  if (mood === 'night' && theme !== 'cave') for (let i = 0; i < 90; i++) ellipse(c, rnd() * w, rnd() * h * 0.6, 0.8 + rnd() * 1.5, 0.8 + rnd() * 1.5, `rgba(255,255,255,${0.25 + rnd() * 0.6})`);
  if (theme === 'space' || theme === 'cave') return;
  const x = w * 0.2, y = h * (mood === 'dusk' || mood === 'dawn' ? 0.36 : 0.17), glow = mood === 'night' ? '#eef2ff' : mood === 'dusk' ? '#ffd9a0' : P.glow;
  const halo = c.createRadialGradient(x, y, 10, x, y, 190);
  halo.addColorStop(0, glow); halo.addColorStop(0.24, glow); halo.addColorStop(0.27, mood === 'night' ? 'rgba(210,220,255,.22)' : 'rgba(255,255,225,.35)'); halo.addColorStop(1, 'rgba(255,255,225,0)');
  c.fillStyle = halo; c.fillRect(x - 190, y - 190, 380, 380);
  if (mood === 'night') for (const [dx, dy, r] of [[-14, -8, 8], [12, 10, 11], [6, -18, 5]]) ellipse(c, x + dx, y + dy, r, r * 0.8, 'rgba(170,180,215,.5)');
}

export function paintBackdrop(c: Ctx, w: number, h: number, theme: Theme): void { for (const layer of [0, 1, 2] as const) paintLayer(c, w, h, theme, layer); }

export function paintCloud(c: Ctx): void {
  for (const [col, dy] of [['rgba(120,150,200,.25)', 5], ['#fff', 0]] as const) {
    for (const [x, y, r] of [[36, 48, 22], [66, 36, 30], [102, 40, 26], [130, 50, 18]]) ellipse(c, x, y + dy, r, r * 0.9, col);
    c.fillStyle = col; c.beginPath(); c.roundRect(18, 46 + dy, 128, 22, 11); c.fill();
  }
}
