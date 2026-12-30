import type Phaser from 'phaser';
import { EGG_BOTTOM, EGG_HALF_W, EGG_TOP } from '../physics/constants';
import type { Skin } from '../systems/skins';
import { ellipse, gradient, type Ctx } from './bake';

/** Egg pictures are EGG_PIC square; the shell's origin sits at the centre. */
export const EGG_PIC = 140;
const M = EGG_PIC / 2;
const LINE = '#5a4650';

export function shellPath(c: Ctx, x = M, y = M, s = 1): void {
  c.beginPath();
  c.ellipse(x, y, EGG_HALF_W * s, EGG_BOTTOM * s, 0, 0, Math.PI);
  c.ellipse(x, y, EGG_HALF_W * s, EGG_TOP * s, 0, Math.PI, Math.PI * 2);
  c.closePath();
}

/** Wobbin's trademark: a curly sprout of down on top. */
function sprout(c: Ctx, colour: string): void {
  c.strokeStyle = LINE; c.lineWidth = 6;
  const curl = () => { c.beginPath(); c.moveTo(M, M - 26); c.bezierCurveTo(M - 2, M - 36, M + 4, M - 42, M + 9, M - 38); c.bezierCurveTo(M + 13, M - 34, M + 6, M - 31, M + 5, M - 35); c.moveTo(M - 1, M - 27); c.quadraticCurveTo(M - 4, M - 36, M - 10, M - 36); c.stroke(); };
  curl(); c.strokeStyle = colour; c.lineWidth = 3; curl();
}

export function paintEgg(c: Ctx, skin: Skin): void {
  const k = skin.costume;
  if (k === 'bee') for (const s of [-1, 1]) { ellipse(c, M + s * 25, M - 4, 13, 8, 'rgba(215,240,255,.9)', s * -0.5); c.strokeStyle = '#7ba6c9'; c.lineWidth = 2; c.stroke(); }
  if (k === 'scarf' || k === 'flower') sprout(c, skin.freckle);

  shellPath(c); c.fillStyle = gradient(c, M - EGG_TOP, M + EGG_BOTTOM, ...skin.shell); c.fill();
  c.save(); shellPath(c); c.clip();
  if (k === 'bee') { c.fillStyle = '#5c3d2b'; c.fillRect(M - 30, M + 9, 60, 5); c.fillRect(M - 30, M + 17, 60, 5); }
  ellipse(c, M + 9, M + 14, 25, 17, 'rgba(120,80,110,.10)', -0.4);
  for (const [x, y, r] of [[-12, -17, 2.2], [-7, -21, 1.6], [-15, -11, 1.5], [14, 12, 1.8], [10, 17, 1.4]]) ellipse(c, M + x, M + y, r, r, skin.freckle);
  ellipse(c, M - 9, M - 15, 5, 8, 'rgba(255,255,255,.85)', 0.5);
  c.restore();
  shellPath(c); c.strokeStyle = LINE; c.lineWidth = 2.6; c.stroke();

  const shape = (fill: string, draw: () => void) => { c.beginPath(); draw(); c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.4; c.stroke(); };
  switch (k) {
    case 'scarf':
      shape('#2fb5a8', () => { c.moveTo(M - 20, M + 10); c.quadraticCurveTo(M, M + 21, M + 20, M + 10); c.lineTo(M + 17, M + 17); c.quadraticCurveTo(M, M + 27, M - 17, M + 17); });
      shape('#4fd0c0', () => { c.moveTo(M + 10, M + 17); c.lineTo(M + 21, M + 27); c.lineTo(M + 11, M + 29); c.lineTo(M + 6, M + 20); });
      break;
    case 'straw':
      shape('#f3cd72', () => c.ellipse(M, M - 19, 29, 6.5, 0, 0, Math.PI * 2));
      shape('#f9dc8d', () => { c.moveTo(M - 15, M - 21); c.quadraticCurveTo(M - 13, M - 38, M, M - 38); c.quadraticCurveTo(M + 13, M - 38, M + 15, M - 21); });
      c.fillStyle = '#d9574e'; c.fillRect(M - 14, M - 26, 28, 4.5);
      break;
    case 'bee':
      c.strokeStyle = LINE; c.lineWidth = 2.6;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(M + s * 5, M - 27); c.quadraticCurveTo(M + s * 6, M - 38, M + s * 13, M - 39); c.stroke(); ellipse(c, M + s * 13, M - 39, 3.6, 3.6, '#5c3d2b'); }
      break;
    case 'flower':
      for (let i = 0; i < 5; i++) ellipse(c, M + 13 + Math.cos(i * 1.257) * 6, M - 21 + Math.sin(i * 1.257) * 6, 5, 5, '#ff7fa8');
      ellipse(c, M + 13, M - 21, 4, 4, '#ffd84d');
      break;
    case 'leafcap':
      shape('#5fae4e', () => { c.moveTo(M - 21, M - 14); c.quadraticCurveTo(M - 15, M - 38, M + 5, M - 34); c.quadraticCurveTo(M + 20, M - 30, M + 34, M - 14); c.quadraticCurveTo(M + 8, M - 21, M - 21, M - 14); });
      c.strokeStyle = '#a4dc7c'; c.lineWidth = 2; c.beginPath(); c.moveTo(M - 14, M - 19); c.quadraticCurveTo(M + 4, M - 28, M + 26, M - 18); c.stroke();
      break;
    case 'wizard':
      shape('#6b46c1', () => { c.moveTo(M - 18, M - 20); c.quadraticCurveTo(M - 6, M - 36, M + 8, M - 58); c.quadraticCurveTo(M + 9, M - 36, M + 18, M - 20); });
      shape('#8b64dd', () => c.ellipse(M, M - 19, 26, 5.5, 0, 0, Math.PI * 2));
      for (const [x, y] of [[-3, -30], [7, -38], [6, -27]]) ellipse(c, M + x, M + y, 2, 2, '#ffe06b');
      break;
    case 'beanie':
      shape('#e8616b', () => { c.moveTo(M - 20, M - 15); c.quadraticCurveTo(M - 18, M - 37, M, M - 37); c.quadraticCurveTo(M + 18, M - 37, M + 20, M - 15); });
      shape('#fff', () => c.roundRect(M - 22, M - 20, 44, 8, 4));
      shape('#fff', () => c.arc(M, M - 38, 6, 0, Math.PI * 2));
      break;
    case 'headphones':
      c.strokeStyle = LINE; c.lineWidth = 8; c.beginPath(); c.arc(M, M - 4, 25.5, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      c.strokeStyle = '#4b5bd6'; c.lineWidth = 4; c.stroke();
      for (const s of [-1, 1]) shape('#6d7cf0', () => c.roundRect(M + s * 23 - 5.5, M - 12, 11, 18, 5));
      break;
    case 'astronaut':
      c.beginPath(); c.arc(M, M - 3, 34, 0, Math.PI * 2); c.fillStyle = 'rgba(170,215,255,.24)'; c.fill(); c.strokeStyle = '#eef3ff'; c.lineWidth = 5; c.stroke(); c.strokeStyle = LINE; c.lineWidth = 1.6; c.beginPath(); c.arc(M, M - 3, 37, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 4; c.beginPath(); c.arc(M, M - 3, 27, Math.PI * 1.08, Math.PI * 1.35); c.stroke();
      break;
    case 'crown':
      shape('#ffcf40', () => { c.moveTo(M - 16, M - 18); c.lineTo(M - 19, M - 38); c.lineTo(M - 8, M - 30); c.lineTo(M, M - 43); c.lineTo(M + 8, M - 30); c.lineTo(M + 19, M - 38); c.lineTo(M + 16, M - 18); c.quadraticCurveTo(M, M - 22, M - 16, M - 18); });
      for (const [x, y, col] of [[-10, -24, '#ef6f86'], [0, -26, '#4fc3d9'], [10, -24, '#ef6f86']] as const) ellipse(c, M + x, M + y, 2.6, 2.6, col);
      break;
  }
}

/** Half of a broken shell; `side` is -1 for the top and 1 for the base. */
export function paintShellHalf(c: Ctx, skin: Skin, side: -1 | 1): void {
  c.save();
  c.beginPath();
  const edge = side < 0 ? 0 : EGG_PIC;
  c.moveTo(0, edge); c.lineTo(0, M);
  for (let i = 0; i <= 8; i++) c.lineTo(M - 28 + i * 7, M + (i % 2 ? 6 : -5));
  c.lineTo(EGG_PIC, M); c.lineTo(EGG_PIC, edge); c.closePath(); c.clip();
  shellPath(c); c.fillStyle = gradient(c, M - 28, M + 23, ...skin.shell); c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.6; c.stroke();
  c.restore();
}

export type Mood = 'idle' | 'happy' | 'scared' | 'dizzy' | 'joy' | 'sad' | 'brave' | 'wow';

/** Draws the face for one frame. `open` is how far the eyelids are up; `look` moves the pupils. */
export function drawFace(g: Phaser.GameObjects.Graphics, mood: Mood, open: number, lookX: number, lookY: number, t: number): void {
  const ink = 0x3f2f3a, eyeY = -5, gap = 8.5;
  g.clear();
  for (const s of [-1, 1]) g.fillStyle(0xff9aa8, 0.55).fillEllipse(s * 15, 4, 7.5, 4.5);

  for (const s of [-1, 1]) {
    const x = s * gap;
    if (mood === 'joy') {
      g.lineStyle(2.8, ink).beginPath().arc(x, eyeY + 2, 4.6, Math.PI * 1.08, Math.PI * 1.92).strokePath();
      continue;
    }
    if (mood === 'dizzy') {
      g.lineStyle(2.6, ink);
      g.lineBetween(x - s * 4, eyeY - 4, x + s * 3, eyeY).lineBetween(x + s * 3, eyeY, x - s * 4, eyeY + 4);
      continue;
    }
    const big = mood === 'scared' || mood === 'wow' ? 1.22 : 1, h = Math.max(1.6, 14 * open * big);
    g.fillStyle(ink).fillEllipse(x, eyeY, 13 * big + 1, h + 2);
    g.fillStyle(0xffffff).fillEllipse(x, eyeY, 11 * big, h);
    if (h > 5) {
      const px = x + lookX * 2.4, py = eyeY + lookY * 2.6, r = mood === 'scared' ? 2.7 : 4.1;
      g.fillStyle(ink).fillCircle(px, py, Math.min(r, h / 2.2));
      g.fillStyle(0xffffff).fillCircle(px - 1.3, py - 1.5, r * 0.36);
    }
    const lift = { scared: [-13, -15.5], sad: [-11, -15], brave: [-14.5, -13], idle: [-14, -14.5], happy: [-15, -15.5], wow: [-18, -18] }[mood];
    g.lineStyle(2.2, ink).lineBetween(x + s * 4.5, eyeY + lift[0] + 3, x - s * 3.5, eyeY + lift[1] + 3);
  }

  const y = 6;
  if (mood === 'scared') {
    g.fillStyle(ink).fillEllipse(0, y + 2, 8, 8 + Math.sin(t * 30) * 1.5);
    g.fillStyle(0xef6f86).fillEllipse(0, y + 4, 5, 3);
  } else if (mood === 'wow') {
    g.fillStyle(ink).fillEllipse(0, y + 2, 7, 9);
  } else if (mood === 'happy' || mood === 'joy') {
    g.fillStyle(ink).slice(0, y - 1, 6.4, 0, Math.PI, false).fillPath();
    g.fillStyle(0xef6f86).fillEllipse(0, y + 3.2, 6, 3);
  } else if (mood === 'sad') {
    g.lineStyle(2.6, ink).beginPath().arc(0, y + 6, 4.6, Math.PI * 1.15, Math.PI * 1.85).strokePath();
  } else if (mood === 'dizzy') {
    g.lineStyle(2.4, ink).beginPath().moveTo(-6, y + 1).lineTo(-3, y + 4).lineTo(0, y + 1).lineTo(3, y + 4).lineTo(6, y + 1).strokePath();
  } else {
    g.lineStyle(2.6, ink).beginPath().arc(0, y - 1.5, mood === 'brave' ? 4 : 4.8, Math.PI * 0.15, Math.PI * 0.85).strokePath();
  }
}
