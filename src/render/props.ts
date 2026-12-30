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

export function paintPlatform(c: Ctx, w: number, h: number, mat: MaterialName, deadly: boolean): void {
  const p = 14;
  if (deadly) {
    c.fillStyle = '#e8ecf6';
    for (let x = p; x < p + w - 4; x += 14) { c.beginPath(); c.moveTo(x, p + h - 4); c.lineTo(x + 7, p + h + 12); c.lineTo(x + 14, p + h - 4); c.fill(); }
    c.fillStyle = gradient(c, p, p + h, '#8791a8', '#566079');
    roundRect(c, p, p, w, h - 2, 8); c.fill(); c.strokeStyle = '#3f475e'; c.lineWidth = 3; c.stroke();
    const mx = p + w / 2, my = p + h * 0.5;
    for (const s of [-1, 1]) {
      ellipse(c, mx + s * 14, my, 8, 9, '#fff'); ellipse(c, mx + s * 12, my + 2, 4, 4.5, '#3f2436');
      c.strokeStyle = '#3f475e'; c.lineWidth = 5; c.beginPath(); c.moveTo(mx + s * 24, my - 15); c.lineTo(mx + s * 7, my - 8); c.stroke();
    }
    c.lineWidth = 4; c.beginPath(); c.arc(mx, my + 28, 9, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    return;
  }
  const [a, b, edge] = mat === 'ice' ? ['#e4fbff', '#87c9ee', '#5a9fce'] : ['#ffd166', '#ef9f45', '#b66a2c'];
  c.fillStyle = gradient(c, p, p + h, a, b); roundRect(c, p, p, w, h, Math.min(8, w / 3)); c.fill();
  if (w > 40) { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(p + 6, p + 3, w - 12, 3); for (const x of [p + 12, p + w - 12]) ellipse(c, x, p + h / 2 + 1, 4, 4, edge); }
  c.strokeStyle = edge; c.lineWidth = 3; roundRect(c, p, p, w, h, Math.min(8, w / 3)); c.stroke();
}

export function paintSack(c: Ctx, r: number): void {
  const m = r + 14;
  ellipse(c, m, m + 2, r, r, gradient(c, m - r, m + r, '#f7e6c4', '#cfae7c'));
  c.beginPath(); c.moveTo(m - 13, m - r - 9); c.lineTo(m + 13, m - r - 9); c.lineTo(m + 7, m - r + 6); c.lineTo(m - 7, m - r + 6); c.fillStyle = '#e8cd9c'; c.fill();
  c.strokeStyle = '#c4574f'; c.lineWidth = 5; c.beginPath(); c.moveTo(m - 9, m - r + 5); c.lineTo(m + 9, m - r + 5); c.stroke();
  c.strokeStyle = '#a9834f'; c.lineWidth = 3; c.beginPath(); c.arc(m, m + 2, r - 1, 0, Math.PI * 2); c.stroke();
  c.setLineDash([5, 5]); c.strokeRect(m - 12, m - 4, 24, 20); c.setLineDash([]);
}

export function paintRock(c: Ctx, r: number): void {
  const m = r + 6, big = r >= 40;
  ellipse(c, m, m, r, r, gradient(c, m - r, m + r, big ? '#ffffff' : '#b1b9ca', big ? '#a9c1e8' : '#687189'));
  c.strokeStyle = big ? '#7f9bcf' : '#4c5570'; c.lineWidth = 3; c.beginPath(); c.arc(m, m, r - 1, 0, Math.PI * 2); c.stroke();
  for (const [dx, dy, k] of [[-0.35, -0.3, 0.2], [0.3, 0.1, 0.16], [-0.1, 0.45, 0.13]]) ellipse(c, m + dx * r, m + dy * r, k * r, k * r * 0.7, big ? 'rgba(120,150,210,.3)' : 'rgba(40,45,70,.25)');
}

export function paintBranch(c: Ctx, w: number): void {
  c.fillStyle = gradient(c, 8, 28, '#a87650', '#6b4632'); roundRect(c, 8, 8, w, 20, 9); c.fill(); c.strokeStyle = '#4b3026'; c.lineWidth = 3; c.stroke();
  for (const [k, s] of [[0.2, -1], [0.55, -1], [0.8, 1]]) ellipse(c, 8 + w * k, 18 + s * 9, 12, 6, '#62b46a', s * 0.6);
  ellipse(c, 14, 18, 4, 7, '#dcb587');
}

export function paintBricks(c: Ctx, w: number, h: number): void {
  c.save(); roundRect(c, 4, 4, w, h, 4); c.clip();
  c.fillStyle = '#7d4038'; c.fillRect(4, 4, w, h);
  for (let y = 4, row = 0; y < h + 4; y += 16, row++) for (let x = 4 - (row % 2) * 13; x < w + 4; x += 26) { c.fillStyle = (row + Math.round(x)) % 3 ? '#e08763' : '#ee9c74'; c.fillRect(x + 1.5, y + 1.5, 23, 13); }
  c.restore();
  // Cracks hint that a good bang would bring it down.
  c.strokeStyle = '#5c2c2a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(4 + w * 0.3, 4); c.lineTo(4 + w * 0.6, 4 + h * 0.22); c.lineTo(4 + w * 0.35, 4 + h * 0.45); c.lineTo(4 + w * 0.7, 4 + h * 0.7); c.stroke();
  c.lineWidth = 3; roundRect(c, 4, 4, w, h, 4); c.stroke();
}

export const TNT_PIC = 76;
export function paintTnt(c: Ctx): void {
  c.strokeStyle = '#e8d9b8'; c.lineWidth = 4; c.beginPath(); c.moveTo(38, 18); c.quadraticCurveTo(40, 6, 52, 8); c.stroke();
  c.fillStyle = gradient(c, 16, 60, '#ff7a6b', '#d23c45'); roundRect(c, 16, 16, 44, 44, 7); c.fill(); c.strokeStyle = '#7c1f33'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#fff3dc'; c.fillRect(17.5, 28, 41, 19);
  c.fillStyle = '#7c1f33'; c.font = '800 17px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.fillText('TNT', 38, 43.5);
}

export const KEY_PIC = 84;
export function paintKey(c: Ctx, label?: string): void {
  const glow = c.createRadialGradient(42, 42, 8, 42, 42, 40);
  glow.addColorStop(0, 'rgba(255,240,160,.9)'); glow.addColorStop(1, 'rgba(255,240,160,0)'); c.fillStyle = glow; c.fillRect(0, 0, 84, 84);
  if (label) {
    ellipse(c, 42, 42, 27, 27, '#8a5a1c'); ellipse(c, 42, 41, 23, 23, gradient(c, 18, 64, '#ffe98f', '#ffb52e'));
    c.fillStyle = '#5c3413'; c.font = '800 32px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.fillText(label, 42, 52);
    return;
  }
  const draw = (colour: string, width: number) => { c.strokeStyle = colour; c.lineWidth = width; c.beginPath(); c.arc(42, 28, 10, 0, Math.PI * 2); c.moveTo(42, 38); c.lineTo(42, 66); c.moveTo(42, 64); c.lineTo(52, 64); c.moveTo(42, 54); c.lineTo(50, 54); c.stroke(); };
  draw('#8a5a1c', 12); draw('#ffd24a', 6.5);
}
