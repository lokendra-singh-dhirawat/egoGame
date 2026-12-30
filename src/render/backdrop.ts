import type { Theme } from '../levels/types';
import { seededRandom } from '../utils/random';
import { ellipse, gradient, type Ctx } from './bake';

interface Palette { sky: string[]; far: string; mid: string; near: string; glow: string }
export const PALETTES: Record<Theme, Palette> = {
  farm: { sky: ['#5ec8f2', '#a8e6f7', '#fdf3cf'], far: '#a5d9b4', mid: '#86cc83', near: '#64b867', glow: '#fff6c9' },
  forest: { sky: ['#1f6f78', '#57ad97', '#d4e7a5'], far: '#4e9c8a', mid: '#347e6c', near: '#215c52', glow: '#f3ffc4' },
  snow: { sky: ['#5b7fd6', '#a3c4f3', '#f8e3ee'], far: '#a9bfe8', mid: '#c4d6f3', near: '#dfeafb', glow: '#ffffff' },
  desert: { sky: ['#f08a5d', '#f9c270', '#fdeebb'], far: '#e5a067', mid: '#dc8a54', near: '#c97445', glow: '#fff3c0' },
  volcano: { sky: ['#4a3a86', '#d9698a', '#ffd08a'], far: '#a4577f', mid: '#4f9a86', near: '#2f7f6b', glow: '#fff0b8' },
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

function farm(c: Ctx, w: number, h: number, rnd: () => number): void {
  const P = PALETTES.farm;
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
  ridge(c, w, h, h * 0.82, [[20, 150, 5], [8, 50, 1]], gradient(c, h * 0.8, h, P.near, '#4c9f5b'));
  for (let x = 60; x < w; x += 170 + rnd() * 190) roundTree(c, x, h * 0.85, 0.85 + rnd() * 0.35, '#57ad5e', '#83cd74');
}

function forest(c: Ctx, w: number, h: number, rnd: () => number): void {
  const P = PALETTES.forest;
  const row = (y: number, s: number, gap: number, col: string, tip: string) => { for (let x = -20; x < w + 40; x += gap * (0.7 + rnd() * 0.6)) pine(c, x, y + rnd() * 14, s * (0.8 + rnd() * 0.5), col, tip); };
  row(h * 0.66, 1.5, 58, P.far, '#66b29b'); ridge(c, w, h, h * 0.64, [[14, 120, 2]], P.far);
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

function snow(c: Ctx, w: number, h: number, rnd: () => number): void {
  const P = PALETTES.snow;
  peaks(c, w, h, h * 0.66, h * 0.42, 260, '#8fa8de', '#7d97d2', rnd);
  ridge(c, w, h, h * 0.68, [[22, 190, 0]], P.mid);
  for (let x = 10; x < w; x += 60 + rnd() * 90) pine(c, x, h * 0.72 + rnd() * 20, 0.6 + rnd() * 0.4, '#6d93bd', '#eef5ff');
  ridge(c, w, h, h * 0.82, [[20, 140, 4], [7, 45, 0]], gradient(c, h * 0.8, h, P.near, '#b8cff0'));
  for (let x = 90; x < w; x += 210 + rnd() * 200) pine(c, x, h * 0.88, 1.1 + rnd() * 0.4, '#4f7ba9', '#fff');
}

function desert(c: Ctx, w: number, h: number, rnd: () => number): void {
  const P = PALETTES.desert;
  for (const fx of [0.18, 0.55, 0.86]) {
    const x = w * fx, bw = 90 + rnd() * 60, top = h * (0.42 + rnd() * 0.08);
    c.beginPath(); c.moveTo(x - bw, h); c.lineTo(x - bw * 0.72, top); c.lineTo(x + bw * 0.72, top); c.lineTo(x + bw, h); c.fillStyle = P.far; c.fill();
    c.fillStyle = 'rgba(180,90,60,.25)'; c.fillRect(x - bw * 0.76, top + 34, bw * 1.52, 12); c.fillRect(x - bw * 0.82, top + 78, bw * 1.64, 9);
  }
  ridge(c, w, h, h * 0.7, [[30, 200, 1]], P.mid);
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

function volcano(c: Ctx, w: number, h: number, rnd: () => number): void {
  const P = PALETTES.volcano;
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
  ridge(c, w, h, h * 0.86, [[16, 130, 1], [6, 40, 3]], gradient(c, h * 0.84, h, '#3f9a7c', P.near));
  for (let x = 90; x < w; x += 230 + rnd() * 200) palm(c, x, h * 0.92, 1 + rnd() * 0.3, rnd() < 0.5 ? -1 : 1);
}

function space(c: Ctx, w: number, h: number, rnd: () => number): void {
  const P = PALETTES.space;
  for (let i = 0; i < 150; i++) ellipse(c, rnd() * w, rnd() * h * 0.85, 0.7 + rnd() * 1.9, 0.7 + rnd() * 1.9, `rgba(255,255,255,${0.3 + rnd() * 0.7})`);
  const x = w * 0.78, y = h * 0.24;
  ellipse(c, x, y, 70, 70, gradient(c, y - 70, y + 70, '#ffc98a', '#ee7c8b'));
  c.strokeStyle = '#ffe3ae'; c.lineWidth = 10;
  c.beginPath(); c.ellipse(x, y + 4, 118, 24, -0.3, -0.15, Math.PI + 0.15); c.stroke();
  ellipse(c, w * 0.16, h * 0.36, 32, 32, gradient(c, h * 0.3, h * 0.42, '#9df0e4', '#4aa5b8'));
  for (const [base, col] of [[0.74, P.mid], [0.86, P.near]] as const) {
    ridge(c, w, h, h * base, [[22, 180, base * 9]], col);
    for (let i = 0; i < 9; i++) ellipse(c, rnd() * w, h * (base + 0.06 + rnd() * 0.05), 24 + rnd() * 24, 7 + rnd() * 5, 'rgba(0,0,0,.16)');
  }
}

export function paintBackdrop(c: Ctx, w: number, h: number, theme: Theme): void {
  const P = PALETTES[theme], rnd = seededRandom(theme.length * 977 + 5);
  c.fillStyle = gradient(c, 0, h * 0.85, ...P.sky);
  c.fillRect(0, 0, w, h);
  if (theme !== 'space') {
    const x = w * 0.2, y = h * 0.17;
    const halo = c.createRadialGradient(x, y, 10, x, y, 190);
    halo.addColorStop(0, P.glow); halo.addColorStop(0.24, P.glow); halo.addColorStop(0.27, 'rgba(255,255,225,.35)'); halo.addColorStop(1, 'rgba(255,255,225,0)');
    c.fillStyle = halo; c.fillRect(x - 190, y - 190, 380, 380);
  }
  ({ farm, forest, snow, desert, space, volcano })[theme](c, w, h, rnd);
}

export function paintCloud(c: Ctx): void {
  for (const [col, dy] of [['rgba(120,150,200,.25)', 5], ['#fff', 0]] as const) {
    for (const [x, y, r] of [[36, 48, 22], [66, 36, 30], [102, 40, 26], [130, 50, 18]]) ellipse(c, x, y + dy, r, r * 0.9, col);
    c.fillStyle = col; c.beginPath(); c.roundRect(18, 46 + dy, 128, 22, 11); c.fill();
  }
}
