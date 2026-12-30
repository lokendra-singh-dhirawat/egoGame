import type { Geyser, Mover, Swing } from '../levels/types';
import type { Pt } from '../utils/geometry';

const TAU = Math.PI * 2;

export function moverAt(m: Mover, t: number): Pt {
  const k = 0.5 - 0.5 * Math.cos((TAU * t) / m.period + m.phase);
  return { x: m.x + m.dx * k, y: m.y + m.dy * k };
}

/** How strongly a geyser is blowing, from 0 to 1. */
export function geyserPower(g: Geyser, t: number): number {
  const u = t - g.delay;
  if (u < 0) return 0;
  const k = u % (g.on + g.off);
  return k > g.on ? 0 : Math.min(1, k / 0.25, (g.on - k) / 0.25);
}

/** Angle from straight down; positive is to the right. */
export const swingAngle = (s: Swing, t: number) => s.amp * Math.cos((TAU * t) / s.period + s.phase);

export function swingAt(s: Swing, t: number): Pt {
  const a = swingAngle(s, t);
  return { x: s.x + Math.sin(a) * s.len, y: s.y + Math.cos(a) * s.len };
}
