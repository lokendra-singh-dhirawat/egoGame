import { nestParts } from '../physics/Simulation';
import { ANCHOR_GAP, EGG_R, INK_TANK, INK_TRICKLE, INK_WIDTH, NEST_H, NEST_W } from '../physics/constants';
import { findAnchored, pieces } from '../physics/ink';
import { pendulumAt, slideAt } from '../physics/motion';
import type { Level } from '../levels/types';
import { boxOf, curveThrough, dist, distToPath, inBox, lerp, pathLength, pointInPoly, rectPoly, simplify, smooth, type Box, type Pt } from '../utils/geometry';

const SPACING = 5;
const MIN_STROKE = 14;
export interface InkRules { tank: number; trickle: number }
export const INK_RULES = {
  normal: { tank: INK_TANK, trickle: INK_TRICKLE },
  tight: { tank: 640, trickle: 20 },
} satisfies Record<string, InkRules>;

/** Everything about the player's pencil, in world coordinates: where ink can go, how much is left, undo and erase. */
export class Drawing {
  strokes: Pt[][] = [];
  /** The stroke under the player's finger. */
  current: Pt[] | null = null;
  /** Ink left in the tank. */
  ink: number;
  /** All the ink spent so far, less any returned. */
  spent = 0;
  private last: Pt | null = null;
  private readonly walls: { poly: Pt[]; box: Box }[];
  private readonly discs: { x: number; y: number; r: number }[] = [];

  constructor(private readonly level: Level, private readonly rules: InkRules = INK_RULES.normal) {
    this.ink = rules.tank;
    const pad = INK_WIDTH, own = [
      ...nestParts(level.nest),
      rectPoly(level.nest.x, level.nest.y - NEST_H / 2 - 4, NEST_W - 16, NEST_H + 8),
      ...level.hazards.map((h) => h.poly),
      ...level.pools.filter((b) => b.liquid === 'lava').map((b) => rectPoly((b.x1 + b.x2) / 2, (b.y + b.bottom) / 2, b.x2 - b.x1, b.bottom - b.y)),
      ...level.movers.flatMap((m) => Array.from({ length: 13 }, (_, i) => slideAt(m, (i / 24) * m.period - (m.phase / (Math.PI * 2)) * m.period)).map((p) => rectPoly(p.x, p.y, m.w + pad, m.h + pad))),
      ...level.doors.map((d) => rectPoly(d.x, d.y, d.w + pad, d.h)),
      ...level.crates.map((c) => rectPoly(c.x, c.y, c.w, c.h)), ...level.crumbles.map((c) => rectPoly(c.x, c.y, c.w, c.h)), ...level.springs.map((s) => rectPoly(s.x, s.y - 10, s.w + 10, 24)),
      ...level.traps.flatMap((t) => (t.t === 'ram' ? [rectPoly(t.x + t.dx / 2, t.y + t.dy / 2, t.w + Math.abs(t.dx) + pad, t.h + Math.abs(t.dy) + (t.deadly ? -8 : pad))] : [])),
    ];
    this.walls = [...pieces(level), ...own.map((poly) => ({ poly, box: boxOf(poly) }))];
    // Ink will not hold where something swings or saws: the dotted rails on screen mark these places.
    for (const t of level.traps) {
      const at = t.t === 'saw' ? (k: number) => slideAt(t, k * t.period) : t.t === 'pendulum' ? (k: number) => pendulumAt(t, k * t.period) : null;
      if (at) for (let i = 0; i < 24; i++) this.discs.push({ ...at(i / 24), r: (t as { r: number }).r + 4 });
    }
  }

  blocked(p: Pt, egg?: Pt): boolean {
    if (p.x < 2 || p.y < -300 || p.x > this.level.w - 2 || p.y > this.level.h + 40) return true;
    if (egg && dist(p, egg) < EGG_R + INK_WIDTH / 2 + 2) return true;
    return this.discs.some((d) => dist(p, d) < d.r) || this.walls.some((w) => inBox(p, w.box) && pointInPoly(p, w.poly));
  }

  begin(p: Pt, egg?: Pt): void {
    this.last = p;
    this.current = !this.blocked(p, egg) && this.ink > MIN_STROKE ? [p] : null;
  }

  /** Follows the pointer in small steps, lifting the pencil at anything solid. Returns the ink laid down. */
  move(p: Pt, egg?: Pt): number {
    if (!this.last) return 0;
    const from = this.last, before = this.ink, n = Math.min(400, Math.max(1, Math.ceil(dist(from, p) / 2)));
    for (let i = 1; i <= n; i++) {
      const q = { x: lerp(from.x, p.x, i / n), y: lerp(from.y, p.y, i / n) };
      if (this.blocked(q, egg)) { this.commit(this.last); this.last = q; continue; }
      if (!this.current) {
        if (this.ink > MIN_STROKE) this.current = [q];
      } else {
        const d = dist(this.current[this.current.length - 1], q);
        if (d >= SPACING) {
          if (this.ink < d) { this.commit(); this.last = null; return before - this.ink; }
          this.current.push(q);
          this.ink -= d; this.spent += d;
        }
      }
      this.last = q;
    }
    return before - this.ink;
  }

  end(): void { this.commit(this.last); this.last = null; }

  /** Gives up on the stroke in hand and takes its ink back. */
  cancel(): void {
    if (this.current) this.refund(pathLength(this.current));
    this.current = null; this.last = null;
  }

  /** Ink trickles back while the pencil is off the page. */
  refill(seconds: number): void { if (!this.current && this.ink < this.rules.tank) this.ink = Math.min(this.rules.tank, this.ink + this.rules.trickle * seconds); }
  topUp(amount: number): void { this.ink = Math.min(this.rules.tank, this.ink + amount); }
  get share(): number { return this.ink / this.rules.tank; }

  get canUndo(): boolean { return this.strokes.length > 0; }
  undo(): void { const s = this.strokes.at(-1); if (s) this.remove(s); }

  /** Removes the stroke nearest the pointer. `under` says which point of a line that has fallen is at `p` now. */
  eraseAt(p: Pt, under: (stroke: Pt[], p: Pt) => Pt = (_s, q) => q, reach = 26): boolean {
    let best: Pt[] | null = null, bestDist = reach;
    for (const s of this.strokes) { const d = distToPath(under(s, p), s); if (d < bestDist) { best = s; bestDist = d; } }
    if (best) this.remove(best);
    return !!best;
  }

  anchored(): boolean[] { return findAnchored(this.level, this.strokes); }

  private remove(stroke: Pt[]): void { this.strokes = this.strokes.filter((s) => s !== stroke); this.refund(pathLength(stroke)); }
  private refund(n: number): void { this.spent = Math.max(0, this.spent - n); this.topUp(n); }

  private commit(end: Pt | null = null): void {
    const raw = this.current;
    this.current = null;
    if (!raw) return;
    const tail = raw[raw.length - 1];
    // Keep the last few pixels, so that a line drawn up to a wall reaches it.
    if (end && dist(tail, end) > 0.5 && dist(tail, end) <= ANCHOR_GAP && !this.blocked(end)) raw.push(end);
    if (pathLength(raw) < MIN_STROKE) { this.refund(pathLength(raw)); return; }
    this.strokes = [...this.strokes, simplify(smooth(raw), 0.6)];
  }
}

/** Draws a line through control points the way a finger would, through the same rules as the player. */
export function drawCurve(d: Drawing, ctrl: Pt[], egg?: Pt): void {
  const path = curveThrough(ctrl, 6);
  d.begin(path[0], egg);
  for (const p of path.slice(1)) d.move(p, egg);
  d.end();
}
