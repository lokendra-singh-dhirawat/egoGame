import type { Mover, Swing } from '../levels/types';
import type { Pt } from '../utils/geometry';

const TAU = Math.PI * 2;

export function moverAt(m: Mover, t: number): Pt {
  const k = 0.5 - 0.5 * Math.cos((TAU * t) / m.period + m.phase);
  return { x: m.x + m.dx * k, y: m.y + m.dy * k };
}

/** Angle from straight down; positive is to the right. */
export const swingAngle = (s: Swing, t: number) => s.amp * Math.cos((TAU * t) / s.period + s.phase);

export function swingAt(s: Swing, t: number): Pt {
  const a = swingAngle(s, t);
  return { x: s.x + Math.sin(a) * s.len, y: s.y + Math.cos(a) * s.len };
}
