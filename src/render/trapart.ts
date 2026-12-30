import type { BouldersDef, DropDef, LauncherDef, PendulumDef, RamDef, SawDef } from '../levels/types';
import { ellipse, gradient, roundRect, type Ctx } from './bake';
import { paintBurr } from './terrain';

const LINE = '#33283c', STEEL: [string, string] = ['#aab4cc', '#5d6782'];
const rim = (c: Ctx, w = 3, col = LINE) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

/** 80 square, muzzle pointing right. */
export function paintLauncher(c: Ctx, shot: LauncherDef['shot']): void {
  if (shot === 'seed') {
    for (let i = 0; i < 8; i++) ellipse(c, 36 + Math.cos(i * 0.785) * 22, 40 + Math.sin(i * 0.785) * 22, 12, 9, i % 2 ? '#e98ad0' : '#c763b8', i * 0.785);
    c.beginPath(); c.arc(38, 40, 19, 0, Math.PI * 2); c.fillStyle = gradient(c, 20, 60, '#a5dd6c', '#569a3f'); c.fill(); rim(c);
    c.beginPath(); c.ellipse(56, 40, 8, 12, 0, 0, Math.PI * 2); c.fillStyle = '#3d5a2a'; c.fill(); rim(c);
    return;
  }
  if (shot === 'lava') { c.beginPath(); c.moveTo(6, 12); c.lineTo(58, 24); c.lineTo(58, 56); c.lineTo(6, 68); c.closePath(); c.fillStyle = '#4a2f3f'; c.fill(); rim(c); ellipse(c, 58, 40, 8, 17, '#ff7a2e'); ellipse(c, 58, 40, 5, 11, '#ffe07a'); return; }
  roundRect(c, 8, 18, 48, 44, 8); c.fillStyle = gradient(c, 18, 62, '#8d6a56', '#553a35'); c.fill(); rim(c);
  roundRect(c, 50, 26, 16, 28, 4); c.fillStyle = gradient(c, 26, 54, ...STEEL); c.fill(); rim(c);
  ellipse(c, 66, 40, 4, 8, '#22192b');
  c.strokeStyle = 'rgba(255,220,180,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(14, 26); c.lineTo(46, 26); c.stroke();
}

export function paintEmitter(c: Ctx): void {
  ellipse(c, 25, 25, 19, 19, LINE); ellipse(c, 25, 24, 16, 16, gradient(c, 8, 42, ...STEEL)); ellipse(c, 25, 25, 8, 8, '#591f33'); ellipse(c, 23, 22, 3, 3, 'rgba(255,255,255,.7)');
}

/** The part that comes out of the ground, `w` x `h`, pointing up. */
export function paintSpikes(c: Ctx, w: number, h: number, thorny: boolean): void {
  const n = thorny ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * w, half = w / n / 1.7, top = thorny && i !== 1 ? h * 0.28 : 2;
    c.beginPath(); c.moveTo(x - half, h); c.quadraticCurveTo(x - half * 0.4, h * 0.5, x + (thorny ? (i - 1) * 5 : 0), top); c.quadraticCurveTo(x + half * 0.6, h * 0.5, x + half, h); c.closePath();
    c.fillStyle = thorny ? gradient(c, 0, h, '#c264b0', '#4a7a3a') : gradient(c, 0, h, '#eef2fb', '#7b87a6'); c.fill(); rim(c, 2.5);
    if (thorny) for (let k = 0.45; k < 0.95; k += 0.22) { const y = top + (h - top) * k; c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x - half - 7, y - 7); c.lineTo(x - 2, y + 7); c.fillStyle = '#ff8fa8'; c.fill(); }
    else { c.beginPath(); c.moveTo(x - 4, 14); c.lineTo(x, 2); c.lineTo(x + 4, 14); c.fillStyle = '#ff6f6f'; c.fill(); }
  }
}

/** One jaw of a snapdragon, 90 x 60, hinged at (12, 48) with its teeth along the bottom. */
export function paintJaw(c: Ctx, lower: boolean): void {
  c.beginPath(); c.moveTo(10, 50); c.quadraticCurveTo(6, 8, 46, 6); c.quadraticCurveTo(84, 8, 86, 46); c.quadraticCurveTo(48, 56, 10, 50); c.closePath();
  c.fillStyle = gradient(c, 4, 54, lower ? '#d84a72' : '#ff7d95', lower ? '#9a2b58' : '#d23f6a'); c.fill(); rim(c);
  for (const [x, y, r] of [[30, 24, 6], [52, 18, 7], [68, 32, 5]]) ellipse(c, x, y, r, r * 0.8, 'rgba(255,240,200,.75)');
  c.fillStyle = '#fffbe8'; c.strokeStyle = LINE; c.lineWidth = 1.6; for (let x = 22; x < 84; x += 13) { c.beginPath(); c.moveTo(x - 5, 48); c.lineTo(x + 6, 47); c.lineTo(x + 1, 60); c.closePath(); c.fill(); c.stroke(); }
}

/** (2r + 40) square. */
export function paintBob(c: Ctx, style: PendulumDef['style'], r: number): void {
  const m = r + 20;
  if (style === 'vine') { paintBurr(c, m, m, r); return; }
  if (style === 'log') { ellipse(c, m, m, r, r, gradient(c, m - r, m + r, '#b98253', '#75492f')); c.beginPath(); c.arc(m, m, r - 1, 0, 7); rim(c); for (const k of [0.68, 0.42, 0.18]) { c.beginPath(); c.arc(m, m, r * k, 0, 7); rim(c, 2.5, '#8d5a38'); } return; }
  if (style === 'mace') { c.fillStyle = '#dfe5f2'; for (let i = 0; i < 10; i++) { const a = i * 0.628; c.beginPath(); c.moveTo(m + Math.cos(a - 0.2) * r * 0.8, m + Math.sin(a - 0.2) * r * 0.8); c.lineTo(m + Math.cos(a) * r * 1.25, m + Math.sin(a) * r * 1.25); c.lineTo(m + Math.cos(a + 0.2) * r * 0.8, m + Math.sin(a + 0.2) * r * 0.8); c.fill(); } ellipse(c, m, m, r * 0.88, r * 0.88, gradient(c, m - r, m + r, '#7b86a3', '#3b435c')); ellipse(c, m - r * 0.3, m - r * 0.3, r * 0.2, r * 0.15, 'rgba(255,255,255,.5)'); return; }
  roundRect(c, m - r * 1.15, m - r * 0.75, r * 2.3, r * 1.5, 8); c.fillStyle = gradient(c, m - r, m + r, ...STEEL); c.fill(); rim(c, 4);
  c.fillStyle = '#e8b44a'; c.fillRect(m - r * 0.35, m - r * 0.75, r * 0.7, r * 1.5); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(m - r, m - r * 0.62, r * 2, 5);
}

/** (2r + 24) square. */
export function paintSaw(c: Ctx, style: SawDef['style'], r: number): void {
  const m = r + 12, n = style === 'gear' ? 9 : 14;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, step = (Math.PI * 2) / n, p = (rad: number, k: number) => c.lineTo(m + Math.cos(a + step * k) * rad, m + Math.sin(a + step * k) * rad);
    if (style === 'gear') { p(r * 0.8, 0); p(r * 1.04, 0.12); p(r * 1.04, 0.42); p(r * 0.8, 0.54); } else { p(r * 0.78, 0); p(r * 1.08, 0.62); }
  }
  c.closePath(); c.fillStyle = style === 'gear' ? gradient(c, 0, m * 2, '#e2a35a', '#8a5230') : gradient(c, 0, m * 2, '#f3f6fc', '#8d99b6'); c.fill(); rim(c);
  c.beginPath(); c.arc(m, m, r * 0.5, 0, 7); rim(c, 3, 'rgba(50,40,70,.35)'); ellipse(c, m, m, r * 0.24, r * 0.24, '#e2574c'); ellipse(c, m, m, r * 0.1, r * 0.1, LINE);
}

/** (w + 28) x (h + 36), body centred. */
export function paintRam(c: Ctx, d: RamDef): void {
  const x = 14, y = 18, { w, h } = d, [a, b] = d.style === 'ice' ? ['#e2f7ff', '#7fbfe8'] : d.style === 'stone' ? ['#a08a94', '#594757'] : d.style === 'piston' ? ['#e9b75a', '#a96a35'] : STEEL;
  if (d.deadly) { c.fillStyle = d.style === 'ice' ? '#f4fcff' : '#e8ecf6'; for (let k = 0; k < Math.round(w / 18); k++) { const t = w / Math.round(w / 18); c.beginPath(); c.moveTo(x + k * t, y + h - 6); c.lineTo(x + (k + 0.5) * t, y + h + 8); c.lineTo(x + (k + 1) * t, y + h - 6); c.fill(); rim(c, 2); } }
  roundRect(c, x, y, w, h - 4, 10); c.fillStyle = gradient(c, y, y + h, a, b); c.fill(); rim(c, 4);
  if (d.style === 'press') { c.save(); roundRect(c, x + 3, y + h - 34, w - 6, 24, 3); c.clip(); c.fillStyle = '#e8b44a'; c.fillRect(x, y, w, h); c.strokeStyle = LINE; c.lineWidth = 9; for (let k = -30; k < w + 30; k += 24) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + 34, y + h - 40); c.stroke(); } c.restore(); }
  if (d.deadly) { for (const s of [-1, 1]) { ellipse(c, x + w / 2 + s * 17, y + h * 0.36, 10, 11, '#fff'); ellipse(c, x + w / 2 + s * 15, y + h * 0.4, 5, 6, LINE); c.beginPath(); c.moveTo(x + w / 2 + s * 29, y + h * 0.2); c.lineTo(x + w / 2 + s * 8, y + h * 0.28); rim(c, 5); } }
  else { c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(x + 6, y + 5, w - 12, 4); for (const k of [0.2, 0.5, 0.8]) ellipse(c, x + w * k, y + h * 0.55, 5, 5, '#7c4a26'); }
}

/** (2r + 24) x (2r + 40). */
export function paintDrop(c: Ctx, kind: DropDef['kind'], r: number): void {
  const m = r + 12;
  if (kind === 'icicle') { c.beginPath(); c.moveTo(m - r, 6); c.lineTo(m + r, 6); c.lineTo(m + r * 0.3, m + r * 0.6); c.lineTo(m, m + r + 14); c.lineTo(m - r * 0.35, m + r * 0.5); c.closePath(); c.fillStyle = gradient(c, 6, m + r + 14, '#ffffff', '#86c9f0'); c.fill(); rim(c, 3, '#4d86b8'); c.beginPath(); c.moveTo(m - r * 0.4, 14); c.lineTo(m - r * 0.1, m + r * 0.4); rim(c, 4, 'rgba(255,255,255,.9)'); return; }
  if (kind === 'nut') { for (const [dx, k] of [[-0.45, 0.62], [0.45, 0.62], [0, 0.75]]) { ellipse(c, m + dx * r, m + 2, r * k, r * 0.92, gradient(c, m - r, m + r, '#ffab4d', '#d8622a')); c.beginPath(); c.ellipse(m + dx * r, m + 2, r * k, r * 0.92, 0, 0, 7); rim(c, 2.5, '#8f3a22'); } c.fillStyle = '#4f8a3c'; c.fillRect(m - 4, m - r - 10, 8, 14); return; }
  c.beginPath(); for (let i = 0; i < 9; i++) { const a = i * 0.698, k = i % 2 ? 1.04 : 0.88; c.lineTo(m + Math.cos(a) * r * k, m + Math.sin(a) * r * k); } c.closePath(); c.fillStyle = gradient(c, m - r, m + r, '#b9b0bd', '#5f5566'); c.fill(); rim(c);
  c.beginPath(); c.moveTo(m - r * 0.4, m - r * 0.4); c.lineTo(m, m); c.lineTo(m - r * 0.1, m + r * 0.5); rim(c, 2.5, 'rgba(40,30,50,.45)');
}

/** (2r + 12) square. */
export function paintBoulder(c: Ctx, look: BouldersDef['look'], r: number): void {
  const m = r + 6, [a, b, l] = look === 'snow' ? ['#ffffff', '#a9c1e8', '#6f8fc4'] : look === 'log' ? ['#d9a066', '#8a5636', '#4f2f22'] : ['#a99aa2', '#5a4a57', LINE];
  ellipse(c, m, m, r, r, gradient(c, m - r, m + r, a, b)); c.beginPath(); c.arc(m, m, r - 1, 0, 7); rim(c, 3, l);
  if (look === 'log') for (const k of [0.7, 0.42, 0.16]) { c.beginPath(); c.arc(m, m, r * k, 0, 6); rim(c, 2.5, l); } else for (const [dx, dy, k] of [[-0.35, -0.3, 0.2], [0.35, 0.05, 0.17], [-0.1, 0.5, 0.14]]) ellipse(c, m + dx * r, m + dy * r, k * r, k * r * 0.75, 'rgba(60,60,110,.22)');
}
