import { nestParts, Simulation } from '../physics/Simulation';
import { ANCHOR_GAP, EGG_TOP, TNT_SIZE, FIELD_H, FIELD_W, INK_WIDTH, NEST_H, NEST_W } from '../physics/constants';
import { findAnchored } from '../physics/ink';
import { moverAt, swingAt } from '../physics/motion';
import type { Level } from '../levels/types';
import { curveThrough, dist, distToPath, lerp, pathLength, pointInPoly, rectPoly, simplify, smooth, type Pt } from '../utils/geometry';

const SPACING = 5;
const MIN_STROKE = 14;

/** Everything about the player's pencil: where ink can go, how much is left, undo and erase. */
export class Drawing {
  strokes: Pt[][] = [];
  /** The stroke under the player's finger. */
  current: Pt[] | null = null;
  private history: Pt[][][] = [];
  private last: Pt | null = null;
  private blockers: Pt[][];
  private discs: { x: number; y: number; r: number }[] = [];

  constructor(private readonly level: Level, readonly budget: number) {
    const pad = INK_WIDTH / 2;
    const sweep = (at: (t: number) => Pt, period: number, shape: (p: Pt) => Pt[]) =>
      Array.from({ length: 24 }, (_, i) => shape(at((i / 24) * period)));
    this.blockers = [
      ...level.solids.flatMap((s) => s.parts),
      ...nestParts(level.nest),
      rectPoly(level.nest.x, level.nest.y - NEST_H / 2 - 4, NEST_W - 16, NEST_H + 8),
      ...level.hazards.map((h) => h.poly),
      ...level.basins.filter((b) => b.liquid === 'lava').map((b) => [{ x: b.x1, y: b.y }, { x: b.x2, y: b.y }, { x: b.x2, y: b.bottom }, { x: b.x1, y: b.bottom }]),
      ...level.tnt.map((t) => rectPoly(t.x, t.y, TNT_SIZE + 8, TNT_SIZE + 8)),
      ...level.movers.flatMap((m) => sweep((t) => moverAt(m, t), m.period, (p) => rectPoly(p.x, p.y, m.w + pad * 2, m.h + pad * 2, m.angle))),
      ...level.seesaws.map((s) => rectPoly(s.x, s.y, s.w + 8, 26, s.angle)),
    ];
    this.discs.push({ x: level.egg.x, y: level.egg.y, r: EGG_TOP + pad + 2 });
    for (const f of level.fallers) this.discs.push({ x: f.x, y: f.y, r: f.r + pad });
    for (const s of level.swings) {
      for (let i = 0; i < 40; i++) this.discs.push({ ...swingAt(s, (i / 40) * s.period), r: s.r + pad });
    }
  }

  /** Keeps the pencil off the egg as it moves. */
  followEgg(p: Pt): void { this.discs[0] = { ...this.discs[0], x: p.x, y: p.y }; }

  get used(): number {
    return this.strokes.reduce((n, s) => n + pathLength(s), 0) + (this.current ? pathLength(this.current) : 0);
  }
  get remaining(): number { return Math.max(0, this.budget - this.used); }
  get canUndo(): boolean { return this.history.length > 0; }

  blocked(p: Pt): boolean {
    if (p.x < 4 || p.y < 4 || p.x > FIELD_W - 4 || p.y > FIELD_H - 4) return true;
    return this.discs.some((d) => dist(p, d) < d.r) || this.blockers.some((b) => pointInPoly(p, b));
  }

  begin(p: Pt): void {
    this.last = p;
    this.current = !this.blocked(p) && this.remaining > 1 ? [p] : null;
  }

  /** Follows the pointer in small steps, lifting the pencil at anything solid. Returns the ink laid down. */
  move(p: Pt): number {
    if (!this.last) return 0;
    const from = this.last, before = this.used;
    const n = Math.max(1, Math.ceil(dist(from, p) / 2));
    for (let i = 1; i <= n; i++) {
      const q = { x: lerp(from.x, p.x, i / n), y: lerp(from.y, p.y, i / n) };
      if (this.blocked(q)) { this.commit(this.last); this.last = q; continue; }
      if (!this.current) {
        if (this.remaining > 1) this.current = [q];
      } else {
        const tail = this.current[this.current.length - 1], d = dist(tail, q);
        if (d >= SPACING) {
          const left = this.remaining;
          if (left < d) {
            this.current.push({ x: lerp(tail.x, q.x, left / d), y: lerp(tail.y, q.y, left / d) });
            this.commit();
            this.last = null;
            return Math.max(0, this.used - before);
          }
          this.current.push(q);
        }
      }
      this.last = q;
    }
    return Math.max(0, this.used - before);
  }

  end(): void {
    this.commit(this.last);
    this.last = null;
  }

  cancel(): void {
    this.current = null;
    this.last = null;
  }

  undo(): void { this.strokes = this.history.pop() ?? this.strokes; }

  clear(): void {
    if (this.strokes.length) this.remember();
    this.strokes = [];
    this.cancel();
  }

  /** Removes the stroke nearest the pointer. */
  eraseAt(p: Pt, reach = 22): boolean {
    let best = -1, bestDist = reach;
    this.strokes.forEach((s, i) => { const d = distToPath(p, s); if (d < bestDist) { best = i; bestDist = d; } });
    if (best < 0) return false;
    this.remember();
    this.strokes = this.strokes.filter((_, i) => i !== best);
    return true;
  }

  anchored(): boolean[] { return findAnchored(this.level, this.strokes); }

  private remember(): void { this.history.push(this.strokes); }

  private commit(end: Pt | null = null): void {
    const raw = this.current;
    this.current = null;
    if (!raw) return;
    const tail = raw[raw.length - 1];
    // Keep the last few pixels, so that a line drawn up to a wall reaches it.
    if (end && dist(tail, end) > 0.5 && dist(tail, end) <= ANCHOR_GAP && !this.blocked(end)) raw.push(end);
    if (pathLength(raw) < MIN_STROKE) return;
    this.remember();
    this.strokes = [...this.strokes, simplify(smooth(raw), 0.6)];
  }
}

function drawStroke(d: Drawing, ctrl: Pt[]): void {
  const path = curveThrough(ctrl, 6);
  d.begin(path[0]);
  for (const p of path.slice(1)) d.move(p);
  d.end();
}

/** Draws control-point strokes the way a finger would, through the same rules as the player. */
export function drawSolution(level: Level, strokes: Pt[][] = level.solution, budget = Infinity): Drawing {
  const d = new Drawing(level, budget);
  for (const ctrl of strokes) drawStroke(d, ctrl);
  return d;
}

/** Plays a level to its end, drawing each line of the solution at its proper time. */
export function playThrough(level: Level, strokes: Pt[][] = level.solution, budget = Infinity, each?: (s: Simulation) => void): { sim: Simulation; drawing: Drawing } {
  const drawing = new Drawing(level, budget), at = (i: number) => level.solutionAt?.[i] ?? 0;
  strokes.forEach((s, i) => { if (!at(i)) drawStroke(drawing, s); });
  const sim = new Simulation(level, drawing.strokes), later = strokes.map((s, i) => ({ s, t: at(i) })).filter((l) => l.t > 0);
  while (sim.status === 'running') {
    sim.step();
    each?.(sim);
    while (later.length && sim.time >= later[0].t) {
      const before = drawing.strokes.length;
      drawing.followEgg(sim.egg.position);
      drawStroke(drawing, later.shift()!.s);
      sim.addInk(drawing.strokes.slice(before));
    }
  }
  return { sim, drawing };
}
