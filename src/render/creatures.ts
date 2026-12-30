import type { CritterKind } from '../levels/types';
import { ellipse, gradient, type Ctx } from './bake';

/** Creature pictures are CRITTER_PIC square, facing right, centred on the animal. Wings are drawn live. */
export const CRITTER_PIC = 110;
const M = CRITTER_PIC / 2, LINE = '#3b2a3f';
const outline = (c: Ctx, w = 3) => { c.strokeStyle = LINE; c.lineWidth = w; c.stroke(); };
function eye(c: Ctx, x: number, y: number, r: number, cross = true): void {
  ellipse(c, x, y, r + 1.5, r + 1.5, LINE); ellipse(c, x, y, r, r, '#fff'); ellipse(c, x + r * 0.3, y + r * 0.1, r * 0.5, r * 0.5, LINE);
  if (cross) { c.strokeStyle = LINE; c.lineWidth = 3; c.beginPath(); c.moveTo(x - r - 2, y - r - 3); c.lineTo(x + r + 1, y - r + 1); c.stroke(); }
}

function stinger(c: Ctx, body: string, dark: string, stripe: string): void {
  c.beginPath(); c.moveTo(M - 24, M - 5); c.lineTo(M - 38, M + 3); c.lineTo(M - 23, M + 9); c.fillStyle = LINE; c.fill();
  c.beginPath(); c.ellipse(M - 4, M + 1, 25, 18, 0, 0, Math.PI * 2); c.fillStyle = gradient(c, M - 18, M + 20, body, dark); c.fill();
  c.save(); c.clip(); c.fillStyle = stripe; for (const x of [-20, -7]) c.fillRect(M + x, M - 20, 7, 42); c.restore();
  c.beginPath(); c.ellipse(M - 4, M + 1, 25, 18, 0, 0, Math.PI * 2); outline(c);
  c.strokeStyle = LINE; c.lineWidth = 3; for (const s of [0, 9]) { c.beginPath(); c.moveTo(M + 6 + s, M - 14); c.quadraticCurveTo(M + 10 + s, M - 28, M + 18 + s, M - 28); c.stroke(); }
  eye(c, M + 13, M - 3, 6);
}

const PAINT: Record<CritterKind, (c: Ctx) => void> = {
  bee: (c) => stinger(c, '#ffe169', '#f5a623', '#5b3a2a'),
  wasp: (c) => stinger(c, '#ff9d5c', '#d9482f', '#3b2238'),
  swarm: (c) => { for (const [x, y, r] of [[-20, -10, 8], [2, -18, 9], [20, -6, 8], [-10, 8, 9], [12, 12, 10], [-26, 12, 7], [0, 0, 7]]) { ellipse(c, M + x, M + y, r + 1.5, r, LINE); ellipse(c, M + x, M + y, r - 0.5, r - 2, '#ffcb47'); ellipse(c, M + x + 3, M + y - 1, 2, 2, LINE); } },
  fly: (c) => { c.beginPath(); c.ellipse(M - 3, M + 2, 20, 15, 0, 0, Math.PI * 2); c.fillStyle = gradient(c, M - 14, M + 18, '#7ee0b8', '#2f8f86'); c.fill(); outline(c); eye(c, M + 12, M - 3, 8, false); ellipse(c, M + 14, M - 3, 5, 5, '#e2574c'); },
  beetle: (c) => {
    c.strokeStyle = LINE; c.lineWidth = 4; for (const x of [-14, 0, 14]) { c.beginPath(); c.moveTo(M + x, M + 10); c.lineTo(M + x - 4, M + 21); c.stroke(); }
    c.beginPath(); c.ellipse(M - 2, M + 11, 27, 27, 0, Math.PI, 0); c.closePath(); c.fillStyle = gradient(c, M - 16, M + 12, '#7f8cff', '#3f3fa8'); c.fill(); outline(c);
    c.beginPath(); c.moveTo(M - 4, M - 15); c.lineTo(M - 4, M + 10); outline(c, 2.5); ellipse(c, M - 14, M - 2, 5, 5, '#c5ccff'); ellipse(c, M + 6, M + 2, 4, 4, '#c5ccff');
    c.beginPath(); c.moveTo(M + 24, M + 2); c.quadraticCurveTo(M + 42, M - 8, M + 36, M - 20); c.quadraticCurveTo(M + 32, M - 8, M + 22, M - 6); c.fillStyle = LINE; c.fill(); eye(c, M + 22, M + 3, 5);
  },
  bat: (c) => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(M + s * 6, M - 10); c.lineTo(M + s * 15, M - 28); c.lineTo(M + s * 17, M - 6); c.fillStyle = '#6a4d8f'; c.fill(); outline(c, 2.5); } c.beginPath(); c.ellipse(M, M + 1, 18, 17, 0, 0, Math.PI * 2); c.fillStyle = gradient(c, M - 16, M + 18, '#8e6bb8', '#543a78'); c.fill(); outline(c); eye(c, M - 6, M - 3, 5); eye(c, M + 7, M - 3, 5); c.fillStyle = '#fff'; for (const x of [-4, 4]) { c.beginPath(); c.moveTo(M + x - 2, M + 7); c.lineTo(M + x + 2, M + 7); c.lineTo(M + x, M + 13); c.fill(); } },
  snake: (c) => {
    c.beginPath(); c.moveTo(M - 14, M - 13); c.quadraticCurveTo(M + 22, M - 22, M + 27, M - 3); c.lineTo(M + 8, M + 1); c.lineTo(M + 26, M + 8); c.quadraticCurveTo(M + 14, M + 20, M - 14, M + 13); c.closePath(); c.fillStyle = gradient(c, M - 16, M + 16, '#b9df5a', '#5f9e34'); c.fill(); outline(c);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(M + 21, M - 3); c.lineTo(M + 18, M + 6); c.lineTo(M + 15, M - 2); c.fill();
    c.strokeStyle = '#e2465c'; c.lineWidth = 3; c.beginPath(); c.moveTo(M + 12, M + 2); c.lineTo(M + 34, M + 2); c.lineTo(M + 41, M - 2); c.moveTo(M + 34, M + 2); c.lineTo(M + 41, M + 6); c.stroke(); eye(c, M + 6, M - 10, 5);
  },
  frog: (c) => { for (const s of [-1, 1]) { ellipse(c, M + s * 20, M + 13, 13, 8, LINE); ellipse(c, M + s * 20, M + 12, 11, 6, '#e08b3c'); } c.beginPath(); c.ellipse(M, M + 3, 25, 18, 0, 0, Math.PI * 2); c.fillStyle = gradient(c, M - 14, M + 20, '#ffb14d', '#d0572f'); c.fill(); outline(c); for (const [x, y] of [[-12, 8], [2, 12], [14, 6]]) ellipse(c, M + x, M + y, 3.5, 3, '#7a2c3d'); eye(c, M - 9, M - 14, 7); eye(c, M + 11, M - 14, 7); c.beginPath(); c.moveTo(M - 10, M + 1); c.quadraticCurveTo(M + 4, M + 8, M + 18, M); outline(c); },
  hawk: (c) => { c.beginPath(); c.moveTo(M - 38, M - 8); c.lineTo(M - 20, M - 6); c.lineTo(M - 20, M + 10); c.closePath(); c.fillStyle = '#5a4666'; c.fill(); outline(c, 2.5); c.beginPath(); c.ellipse(M, M, 26, 16, 0.1, 0, Math.PI * 2); c.fillStyle = gradient(c, M - 14, M + 16, '#8b7396', '#4c3b5c'); c.fill(); outline(c); ellipse(c, M + 2, M + 7, 15, 7, '#d9c9d4'); c.beginPath(); c.moveTo(M + 24, M - 7); c.lineTo(M + 42, M + 1); c.quadraticCurveTo(M + 34, M + 5, M + 23, M + 5); c.closePath(); c.fillStyle = '#ffc04a'; c.fill(); outline(c, 2.5); eye(c, M + 17, M - 5, 5.5); },
  grumblin: (c) => {
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(M + s * 8, M - 20); c.lineTo(M + s * 20, M - 36); c.lineTo(M + s * 22, M - 12); c.fillStyle = '#f3e2c0'; c.fill(); outline(c, 2.5); ellipse(c, M + s * 13, M + 24, 11, 6, LINE); }
    c.beginPath(); c.moveTo(M - 27, M + 22); for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI, r = i % 2 ? 31 : 26; c.lineTo(M + Math.cos(a) * r, M - 2 + Math.sin(a) * r * 0.95); } c.lineTo(M + 27, M + 22); c.closePath(); c.fillStyle = gradient(c, M - 30, M + 24, '#c15a8e', '#6d2d6b'); c.fill(); outline(c);
    eye(c, M - 7, M - 7, 7); eye(c, M + 12, M - 7, 7);
    c.beginPath(); c.moveTo(M - 16, M + 7); c.quadraticCurveTo(M + 3, M + 26, M + 22, M + 6); c.closePath(); c.fillStyle = LINE; c.fill(); c.fillStyle = '#fff'; for (const x of [-9, 0, 9]) { c.beginPath(); c.moveTo(M + x - 1, M + 7); c.lineTo(M + x + 7, M + 7); c.lineTo(M + x + 3, M + 14); c.fill(); }
  },
  ghost: (c) => { c.beginPath(); c.moveTo(M - 24, M + 26); c.quadraticCurveTo(M - 28, M - 30, M, M - 30); c.quadraticCurveTo(M + 28, M - 30, M + 24, M + 26); c.quadraticCurveTo(M + 16, M + 14, M + 8, M + 25); c.quadraticCurveTo(M, M + 14, M - 8, M + 25); c.quadraticCurveTo(M - 16, M + 14, M - 24, M + 26); c.fillStyle = gradient(c, M - 30, M + 26, 'rgba(240,235,255,.95)', 'rgba(165,150,225,.7)'); c.fill(); c.strokeStyle = '#7d6bb5'; c.lineWidth = 3; c.stroke(); for (const x of [-7, 10]) ellipse(c, M + x, M - 6, 5, 8, '#3a2c5e'); ellipse(c, M + 2, M + 9, 6, 7, '#3a2c5e'); },
};
export const paintCritter = (c: Ctx, kind: CritterKind) => PAINT[kind](c);
/** Colour and size of the wings, for those that have them. */
export const WINGS: Partial<Record<CritterKind, { tint: number; len: number; wide: number; beat: number }>> = {
  bee: { tint: 0xe6f6ff, len: 24, wide: 13, beat: 55 }, wasp: { tint: 0xffe9d2, len: 26, wide: 11, beat: 60 }, fly: { tint: 0xe2fff4, len: 20, wide: 11, beat: 60 },
  bat: { tint: 0x6a4d8f, len: 40, wide: 22, beat: 16 }, hawk: { tint: 0x6b5678, len: 44, wide: 20, beat: 9 },
};
