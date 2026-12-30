import { NEST_H, NEST_W } from '../physics/constants';
import type { MaterialName } from '../physics/constants';
import { seededRandom } from '../utils/random';
import { ellipse, gradient, roundRect, type Ctx } from './bake';

/** Nest pictures are NEST_PIC wide and tall, with the nest's underside at NEST_PIC - 20. */
export const NEST_PIC = 170;

function straw(c: Ctx, seed: number, n: number, y1: number, y2: number, colours: string[]): void {
  const rnd = seededRandom(seed), mid = NEST_PIC / 2;
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, k = rnd();
    const x = mid + u * (NEST_W / 2 + 2 - k * 14), y = y1 + (y2 - y1) * k - Math.abs(u) * 5;
    const a = u * 0.5 + (rnd() - 0.5) * 0.9, l = 10 + rnd() * 13;
    c.strokeStyle = colours[Math.floor(rnd() * colours.length)]; c.lineWidth = 2.5 + rnd() * 2;
    c.beginPath(); c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); c.quadraticCurveTo(x, y - 4, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
}

export function paintNestBack(c: Ctx): void {
  const mid = NEST_PIC / 2, y = NEST_PIC - 20;
  ellipse(c, mid, y - NEST_H + 2, NEST_W / 2, 13, '#7c4d2b');
  straw(c, 3, 40, y - NEST_H - 8, y - NEST_H + 6, ['#a86f3c', '#8f5a30', '#c08748']);
  for (const [dx, r, turn] of [[-34, 15, -0.7], [-12, 17, -0.2], [14, 17, 0.25], [36, 14, 0.8]]) ellipse(c, mid + dx, y - NEST_H + 4, r * 0.6, r, '#fffaf0', turn);
}

export function paintNestFront(c: Ctx): void {
  const mid = NEST_PIC / 2, y = NEST_PIC - 20, w = NEST_W / 2;
  c.beginPath(); c.moveTo(mid - w, y - NEST_H + 4); c.quadraticCurveTo(mid, y - NEST_H + 24, mid + w, y - NEST_H + 4);
  c.quadraticCurveTo(mid + w - 6, y + 2, mid + 34, y + 2); c.lineTo(mid - 34, y + 2); c.quadraticCurveTo(mid - w + 6, y + 2, mid - w, y - NEST_H + 4);
  c.fillStyle = gradient(c, y - NEST_H, y, '#d59a52', '#9a6233'); c.fill();
  c.save(); c.clip(); straw(c, 8, 70, y - NEST_H + 14, y + 2, ['#e9b768', '#b77b3f', '#f6d08a', '#a0672f']); c.restore();
  straw(c, 21, 16, y - NEST_H + 14, y - NEST_H + 20, ['#f3c97c', '#d59a52']);
  // A gingham ribbon, so that the goal stands out in every world.
  c.strokeStyle = '#ef6f86'; c.lineWidth = 8; c.beginPath(); c.moveTo(mid - w + 13, y - 19); c.quadraticCurveTo(mid, y - 5, mid + w - 13, y - 19); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.setLineDash([4, 7]); c.stroke(); c.setLineDash([]);
  for (const s of [-1, 1]) ellipse(c, mid + s * 11, y - 13, 10, 7, '#ef6f86', s * 0.4);
  ellipse(c, mid, y - 12, 5, 5, '#d4506b');
}

export function paintPlatform(c: Ctx, w: number, h: number, mat: MaterialName): void {
  const p = 14;
  const [a, b, edge] = mat === 'ice' ? ['#e4fbff', '#87c9ee', '#5a9fce'] : mat === 'metal' ? ['#c3cce0', '#7d89a8', '#4a546e'] : mat === 'cloud' ? ['#ffffff', '#c9def5', '#8fb2da'] : ['#ffd166', '#ef9f45', '#b66a2c'];
  c.fillStyle = gradient(c, p, p + h, a, b); roundRect(c, p, p, w, h, Math.min(8, w / 3)); c.fill();
  if (w > 40) { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(p + 6, p + 3, w - 12, 3); for (const x of [p + 12, p + w - 12]) ellipse(c, x, p + h / 2 + 1, 4, 4, edge); }
  c.strokeStyle = edge; c.lineWidth = 3; roundRect(c, p, p, w, h, Math.min(8, w / 3)); c.stroke();
}

export const KEY_PIC = 84;
export function paintKey(c: Ctx, tint: string): void {
  const glow = c.createRadialGradient(42, 42, 8, 42, 42, 40);
  glow.addColorStop(0, 'rgba(255,240,160,.9)'); glow.addColorStop(1, 'rgba(255,240,160,0)'); c.fillStyle = glow; c.fillRect(0, 0, 84, 84);
  const draw = (colour: string, width: number) => { c.strokeStyle = colour; c.lineWidth = width; c.beginPath(); c.arc(42, 28, 10, 0, Math.PI * 2); c.moveTo(42, 38); c.lineTo(42, 66); c.moveTo(42, 64); c.lineTo(52, 64); c.moveTo(42, 54); c.lineTo(50, 54); c.stroke(); };
  draw('#8a5a1c', 12); draw(tint, 6.5);
}

/** Doors, keys and floor plates that belong together share a colour. */
export const LINKS = ['#ffd24a', '#6fd3ff', '#ff8fb0', '#9be86a', '#c9a2ff'];

export const COIN_PIC = 40;
export function paintCoin(c: Ctx): void {
  ellipse(c, 20, 21, 16, 16, '#a8651a'); ellipse(c, 20, 20, 16, 16, '#ffb52e'); ellipse(c, 20, 20, 12.5, 12.5, gradient(c, 6, 34, '#fff0a0', '#ffc940'));
  c.beginPath(); c.ellipse(20, 21, 5, 6, 0, 0, Math.PI); c.ellipse(20, 21, 5, 8.5, 0, Math.PI, Math.PI * 2); c.fillStyle = '#e08f1f'; c.fill();
  ellipse(c, 14, 13, 3.5, 2.2, 'rgba(255,255,255,.9)', -0.7);
}
export const GEM_PIC = 90;
export function paintGem(c: Ctx): void {
  const glow = c.createRadialGradient(45, 45, 8, 45, 45, 44);
  glow.addColorStop(0, 'rgba(255,170,220,.85)'); glow.addColorStop(1, 'rgba(255,170,220,0)'); c.fillStyle = glow; c.fillRect(0, 0, 90, 90);
  const poly = (col: string, ...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fillStyle = col; c.fill(); };
  poly('#ff5fa2', 27, 27, 63, 27, 73, 42, 45, 71, 17, 42); poly('#ffa3cb', 27, 27, 36, 42, 17, 42); poly('#ffd3e6', 27, 27, 45, 27, 36, 42); poly('#ff8abb', 45, 27, 63, 27, 54, 42, 36, 42); poly('#e33d86', 54, 42, 73, 42, 45, 71); poly('#ff74ae', 36, 42, 54, 42, 45, 71);
  c.beginPath(); for (const [x, y] of [[27, 27], [63, 27], [73, 42], [45, 71], [17, 42]]) c.lineTo(x, y); c.closePath(); c.strokeStyle = '#7d1f57'; c.lineWidth = 3.5; c.stroke();
}
export const BOTTLE_PIC = 70;
export function paintBottle(c: Ctx): void {
  const glow = c.createRadialGradient(35, 38, 6, 35, 38, 34);
  glow.addColorStop(0, 'rgba(190,170,255,.8)'); glow.addColorStop(1, 'rgba(190,170,255,0)'); c.fillStyle = glow; c.fillRect(0, 0, 70, 70);
  roundRect(c, 27, 12, 16, 12, 3); c.fillStyle = '#b57a4b'; c.fill(); c.strokeStyle = '#4a2f6b'; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.moveTo(29, 23); c.lineTo(41, 23); c.lineTo(41, 29); c.quadraticCurveTo(56, 34, 55, 50); c.quadraticCurveTo(54, 60, 35, 60); c.quadraticCurveTo(16, 60, 15, 50); c.quadraticCurveTo(14, 34, 29, 29); c.closePath(); c.fillStyle = '#e8e2ff'; c.fill();
  c.save(); c.clip(); c.fillStyle = gradient(c, 38, 60, '#8a74f0', '#5a42c4'); c.fillRect(10, 38, 50, 26); c.restore(); c.stroke(); ellipse(c, 23, 42, 3, 7, 'rgba(255,255,255,.75)', 0.3);
}
/** (w + 20) x 44, standing on its underside. */
export function paintSpring(c: Ctx, w: number): void {
  const m = w / 2 + 10; c.fillStyle = gradient(c, 20, 44, '#f6e8cf', '#cdb18c'); roundRect(c, m - 16, 20, 32, 24, 7); c.fill(); c.strokeStyle = '#6d3a3a'; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.moveTo(10, 30); c.quadraticCurveTo(12, 4, m, 4); c.quadraticCurveTo(w + 8, 4, w + 10, 30); c.quadraticCurveTo(m, 38, 10, 30); c.closePath(); c.fillStyle = gradient(c, 4, 36, '#ff9a5c', '#e2502f'); c.fill(); c.stroke();
  for (const [k, r] of [[0.22, 5], [0.5, 7], [0.78, 5]]) ellipse(c, 10 + w * k, 18, r * 1.3, r * 0.8, '#fff3dc');
}
export function paintDoor(c: Ctx, w: number, h: number, tint: string, by: 'plate' | 'key' | 'clock'): void {
  roundRect(c, 3, 3, w, h, 6); c.fillStyle = gradient(c, 0, h, '#9aa6c2', '#59637f'); c.fill(); c.strokeStyle = '#33283c'; c.lineWidth = 4; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(8, 8, 5, h - 12);
  for (let y = 30; y < h - 10; y += 46) { ellipse(c, 3 + w / 2, y, 8, 8, '#33283c'); ellipse(c, 3 + w / 2, y, 5.5, 5.5, tint); }
  if (by === 'key') { const y = 3 + h / 2; ellipse(c, 3 + w / 2, y, 15, 17, tint); c.strokeStyle = '#33283c'; c.lineWidth = 3; c.beginPath(); c.ellipse(3 + w / 2, y, 15, 17, 0, 0, 7); c.stroke(); ellipse(c, 3 + w / 2, y - 3, 4.5, 4.5, '#33283c'); c.fillStyle = '#33283c'; c.fillRect(w / 2 + 0.5, y, 5, 10); }
}
export function paintCrate(c: Ctx, w: number, h: number): void {
  roundRect(c, 3, 3, w, h, 6); c.fillStyle = gradient(c, 0, h, '#dba568', '#a86e40'); c.fill(); c.strokeStyle = '#6d4028'; c.lineWidth = 4; c.stroke();
  c.lineWidth = 7; c.strokeStyle = '#8f5a36'; c.beginPath(); c.moveTo(12, 12); c.lineTo(w - 6, h - 6); c.moveTo(w - 6, 12); c.lineTo(12, h - 6); c.stroke();
  c.lineWidth = 6; c.strokeStyle = '#e8bc83'; c.strokeRect(9, 9, w - 12, h - 12);
}
export function paintCrumble(c: Ctx, w: number, h: number): void {
  roundRect(c, 3, 3, w, h, 6); c.fillStyle = gradient(c, 0, h, '#d9c3a4', '#a08468'); c.fill(); c.strokeStyle = '#6a5243'; c.lineWidth = 3; c.stroke();
  c.lineWidth = 2.5; c.beginPath(); c.moveTo(w * 0.28, 4); c.lineTo(w * 0.36, h * 0.5); c.lineTo(w * 0.27, h + 2); c.moveTo(w * 0.66, 4); c.lineTo(w * 0.6, h * 0.55); c.lineTo(w * 0.72, h + 2); c.moveTo(w * 0.36, h * 0.5); c.lineTo(w * 0.6, h * 0.55); c.stroke();
}
export function paintSign(c: Ctx, w: number): void {
  c.fillStyle = '#7d4a2d'; c.fillRect(w / 2 - 2, 40, 12, 66); c.fillStyle = '#a8693f'; c.fillRect(w / 2, 40, 6, 66);
  roundRect(c, 5, 5, w, 46, 10); c.fillStyle = gradient(c, 4, 52, '#ffe2ae', '#dda762'); c.fill(); c.strokeStyle = '#7d4a2d'; c.lineWidth = 4; c.stroke();
}
