import type { Level } from '../levels/types';
import { boxesMeet, boxOf, crossing, distToPath, distToPoly, inBox, resample, type Box, type Pt } from '../utils/geometry';
import { ANCHOR_GAP, INK_WIDTH, MATERIALS } from './constants';

interface Piece { poly: Pt[]; box: Box; sticky: boolean }
const known = new WeakMap<Level, Piece[]>();
/** The level's fixed scenery with bounding boxes, worked out once. */
export function pieces(level: Level): Piece[] {
  let list = known.get(level);
  if (!list) known.set(level, list = level.solids.flatMap((s) => s.parts.map((poly) => ({ poly, box: boxOf(poly), sticky: MATERIALS[s.mat].sticky }))));
  return list;
}

const samplesOf = new WeakMap<Pt[], Pt[]>();
const samples = (s: Pt[]) => { let r = samplesOf.get(s); if (!r) samplesOf.set(s, r = resample(s, 4)); return r; };

/**
 * Says, for each stroke, whether it is glued in place. A stroke holds if it touches a
 * sticky surface, or another stroke that holds. The rest fall.
 */
export function findAnchored(level: Level, strokes: Pt[][]): boolean[] {
  const boxes = strokes.map((s) => boxOf(s, ANCHOR_GAP + 2));
  const held = strokes.map((s, i) => pieces(level).some((p) => p.sticky && boxesMeet(p.box, boxes[i]) && samples(s).some((q) => inBox(q, p.box, ANCHOR_GAP) && distToPoly(q, p.poly) <= ANCHOR_GAP)));
  for (let changed = true; changed;) {
    changed = false;
    strokes.forEach((s, i) => {
      if (held[i] || !strokes.some((other, j) => held[j] && boxesMeet(boxes[i], boxes[j]) && samples(s).some((p) => distToPath(p, other) <= INK_WIDTH))) return;
      held[i] = changed = true;
    });
  }
  return held;
}

/** Everything that stops arrows, beams and creatures: scenery and glued lines. */
export class Shields {
  private lines: { path: Pt[]; box: Box }[] = [];
  /** Goes up whenever the lines change, so that beams know to measure themselves again. */
  version = 0;
  constructor(private readonly level: Level) {}

  setLines(paths: Pt[][]): void { this.lines = paths.map((path) => ({ path, box: boxOf(path, INK_WIDTH) })); this.version++; }

  /** Whether a disc touches a drawn line. */
  inkAt(p: Pt, r: number): boolean {
    return this.lines.some((l) => inBox(p, l.box, r) && distToPath(p, l.path) < r + INK_WIDTH / 2);
  }

  /** How far along a-b, from 0 to 1, something solid is met; Infinity if nothing is. */
  cast(a: Pt, b: Pt): { t: number; ink: boolean } {
    const box = boxOf([a, b], 1);
    let t = Infinity, ink = false;
    for (const p of pieces(this.level)) {
      if (!boxesMeet(p.box, box)) continue;
      for (let i = 0; i < p.poly.length; i++) t = Math.min(t, crossing(a, b, p.poly[i], p.poly[(i + 1) % p.poly.length]));
    }
    for (const l of this.lines) {
      if (!boxesMeet(l.box, box)) continue;
      for (let i = 1; i < l.path.length; i++) { const k = crossing(a, b, l.path[i - 1], l.path[i]); if (k < t) { t = k; ink = true; } }
    }
    return { t, ink };
  }
}
