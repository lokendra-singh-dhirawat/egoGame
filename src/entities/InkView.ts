import type Phaser from 'phaser';
import { INK_WIDTH } from '../physics/constants';
import type { Pt } from '../utils/geometry';

const HELD = { edge: 0x2c2350, body: 0x6a53d9, shine: 0xb7a8ff };
const LOOSE = { edge: 0x5a2430, body: 0xf2784b, shine: 0xffd2a8 };
const HINT = 0xffffff;

function strokeRound(g: Phaser.GameObjects.Graphics, pts: Pt[], width: number, colour: number, alpha = 1): void {
  g.lineStyle(width, colour, alpha).fillStyle(colour, alpha);
  g.beginPath().moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
  g.strokePath();
  for (const p of pts) g.fillCircle(p.x, p.y, width / 2);
}

/** Paints a crayon line: violet when it is glued in place, orange when it is going to fall. */
export function drawInk(g: Phaser.GameObjects.Graphics, stroke: Pt[], held: boolean, origin: Pt = { x: 0, y: 0 }): void {
  if (!stroke.length) return;
  const pts = stroke.map((p) => ({ x: p.x - origin.x, y: p.y - origin.y })), c = held ? HELD : LOOSE;
  strokeRound(g, pts, INK_WIDTH, c.edge);
  strokeRound(g, pts, INK_WIDTH - 4, c.body);
  g.lineStyle(2, c.shine, 0.9).beginPath().moveTo(pts[0].x, pts[0].y - 1.6);
  for (const p of pts.slice(1)) g.lineTo(p.x, p.y - 1.6);
  g.strokePath();
}

/** Dots every 16 px along a line, however far apart its points are. */
export function hintDots(path: Pt[], every = 16): Pt[] {
  const dots: Pt[] = [];
  let due = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], len = Math.hypot(b.x - a.x, b.y - a.y);
    for (; due <= len; due += every) dots.push({ x: a.x + ((b.x - a.x) * due) / (len || 1), y: a.y + ((b.y - a.y) * due) / (len || 1) });
    due -= len;
  }
  return dots;
}
export function drawHint(g: Phaser.GameObjects.Graphics, path: Pt[]): void {
  for (const d of hintDots(path)) g.fillStyle(0x2c2350, 0.35).fillCircle(d.x, d.y + 1.5, 5.5).fillStyle(HINT, 0.95).fillCircle(d.x, d.y, 4.5);
}
