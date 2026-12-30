import type { Mover, PendulumDef, RamDef, SawDef } from '../levels/types';
import type { Pt } from '../utils/geometry';

const TAU = Math.PI * 2;

export function slideAt(m: Pick<Mover | SawDef, 'x' | 'y' | 'dx' | 'dy' | 'period' | 'phase'>, t: number): Pt {
  if (!m.period) return { x: m.x, y: m.y };
  const k = 0.5 - 0.5 * Math.cos((TAU * t) / m.period + m.phase);
  return { x: m.x + m.dx * k, y: m.y + m.dy * k };
}

/** Angle from straight down; positive is to the right. */
export const pendulumAngle = (s: PendulumDef, t: number) => s.amp * Math.cos((TAU * t) / s.period + s.phase);
export function pendulumAt(s: PendulumDef, t: number): Pt {
  const a = pendulumAngle(s, t);
  return { x: s.x + Math.sin(a) * s.len, y: s.y + Math.cos(a) * s.len };
}

/** Something that is on for a while, then off. `left` counts down to the next change; `warn` rises to 1 before it comes on. */
export function cycle(on: number, off: number, delay: number, t: number, notice = 0.6): { on: boolean; left: number; warn: number } {
  if (!off) return { on: true, left: Infinity, warn: 0 };
  const span = on + off, k = (((t - delay) % span) + span) % span;
  if (t >= delay && k < on) return { on: true, left: on - k, warn: 0 };
  const left = t < delay ? delay - t : span - k;
  return { on: false, left, warn: Math.max(0, 1 - left / notice) };
}

/** Where a ram is in its stroke: `k` is how far out, from 0 to 1. It trembles for the last half second of its rest. */
export function ramAt(r: RamDef, t: number): { x: number; y: number; k: number; warn: boolean; striking: boolean } {
  const span = r.rest + r.out + r.hold + r.back, u = (((t - r.delay) % span) + span) % span;
  let k = 0;
  const a = r.rest, b = a + r.out, c = b + r.hold;
  if (u >= a && u < b) k = ((u - a) / r.out) ** 2;
  else if (u >= b && u < c) k = 1;
  else if (u >= c) k = 1 - (u - c) / r.back;
  return { x: r.x + r.dx * k, y: r.y + r.dy * k, k, warn: u < a && a - u < 0.5, striking: u >= a && u < b };
}
