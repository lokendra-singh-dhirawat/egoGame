import type { MaterialName } from '../physics/constants';
import { rectPoly, type Pt } from '../utils/geometry';
import type { Hazard, Level, Mover, Seesaw, Solid, Swing, Theme } from './types';

type P = [number, number];
const pt = ([x, y]: P): Pt => ({ x, y });
/** Far enough past the field to fill any screen. */
export const FAR_LEFT = -1400, FAR_RIGHT = 2300, FAR_DOWN = 2000;

/** Land under a surface line. Points run left to right; repeat an x for a cliff. */
export function ground(line: P[], mat: MaterialName = 'grass', bottom = FAR_DOWN): Solid {
  const top = line.map(pt), parts: Pt[][] = [];
  for (let i = 1; i < top.length; i++) {
    const a = top[i - 1], b = top[i];
    if (b.x - a.x > 0.5) parts.push([a, b, { x: b.x, y: bottom }, { x: a.x, y: bottom }]);
  }
  return { mat, kind: 'ground', parts, outline: [...top, { x: top[top.length - 1].x, y: bottom }, { x: top[0].x, y: bottom }] };
}

/** Rock hanging from above. Points run left to right along its underside. */
export function ceiling(line: P[], mat: MaterialName = 'rock', top = -1500): Solid {
  const low = line.map(pt), parts: Pt[][] = [];
  for (let i = 1; i < low.length; i++) {
    const a = low[i - 1], b = low[i];
    if (b.x - a.x > 0.5) parts.push([{ x: a.x, y: top }, { x: b.x, y: top }, b, a]);
  }
  return { mat, kind: 'ground', parts, outline: [{ x: low[0].x, y: top }, { x: low[low.length - 1].x, y: top }, ...low.slice().reverse()] };
}

export function block(x: number, y: number, w: number, h: number, mat: MaterialName = 'wood', degrees = 0): Solid {
  const poly = rectPoly(x, y, w, h, (degrees * Math.PI) / 180);
  return { mat, kind: 'block', outline: poly, parts: [poly] };
}

const roundPoly = (x: number, y: number, rx: number, ry: number, n: number): Pt[] =>
  Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * Math.PI * 2) * rx, y: y + Math.sin((i / n) * Math.PI * 2) * ry }));

/** A wooden peg: something for ink to hold on to in mid-air. */
export function peg(x: number, y: number, r = 11): Solid {
  const poly = roundPoly(x, y, r, r, 12);
  return { mat: 'wood', kind: 'peg', outline: poly, parts: [poly] };
}

export function boulder(x: number, y: number, r: number, mat: MaterialName = 'rock'): Solid {
  const poly = roundPoly(x, y, r, r * 0.86, 11);
  return { mat, kind: 'block', outline: poly, parts: [poly] };
}

/** (x, y) is the foot of the stalk. */
export function mushroom(x: number, y: number, w = 110, h = 60): Solid {
  const cap: Pt[] = [];
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; cap.push({ x: x + (Math.cos(a) * w) / 2, y: y - h * 0.4 + Math.sin(a) * h * 0.6 }); }
  return { mat: 'mushroom', kind: 'mushroom', outline: cap, parts: [cap] };
}

export function spikes(x: number, y: number, w: number, h = 26, degrees = 0): Hazard {
  return { kind: 'spikes', poly: rectPoly(x, y, w, h, (degrees * Math.PI) / 180) };
}
export const thorns = (x: number, y: number, r: number): Hazard => ({ kind: 'thorns', poly: roundPoly(x, y, r, r, 14) });
export const water = (x1: number, x2: number, y: number, bottom = FAR_DOWN): Hazard =>
  ({ kind: 'water', poly: [{ x: x1, y }, { x: x2, y }, { x: x2, y: bottom }, { x: x1, y: bottom }] });

export const mover = (x: number, y: number, w: number, dx: number, dy: number, period: number, more: Partial<Mover> = {}): Mover =>
  ({ x, y, w, h: 20, angle: 0, dx, dy, period, phase: 0, mat: 'wood', ...more });
export const swing = (x: number, y: number, len: number, r: number, amp: number, period: number, more: Partial<Swing> = {}): Swing =>
  ({ x, y, len, r, amp, period, phase: 0, kind: 'sack', ...more });
export const seesaw = (x: number, y: number, w: number, degrees = 0): Seesaw => ({ x, y, w, angle: (degrees * Math.PI) / 180 });

export interface LevelSpec extends Partial<Omit<Level, 'egg' | 'nest' | 'solution' | 'id' | 'theme'>> {
  name: string; tip: string; egg: P; nest: P; solution: P[][];
}

export function makeLevel(id: string, theme: Theme, spec: LevelSpec): Level {
  return {
    solids: [], hazards: [], movers: [], swings: [], fallers: [], winds: [], seesaws: [], basins: [], geysers: [], keys: [], tnt: [], volcanoes: [],
    ...spec, id, theme, egg: pt(spec.egg), nest: pt(spec.nest), solution: spec.solution.map((s) => s.map(pt)),
  };
}
