import type { Level } from '../levels/types';
import { Simulation } from '../physics/Simulation';
import { DRIVE } from '../physics/constants';
import type { Pt } from '../utils/geometry';
import { Drawing, drawCurve } from './Drawing';
import { BEAT, press, type Tape } from './replay';

/** `there`: has touched the current route point, and only has to land safely. */
interface Node { sim: Simulation; keys: Keys | null; beat: number; score: number; there: boolean }
interface Keys { key: string; before: Keys | null }
export interface Solved { ok: boolean; tape: Tape; tried: number; stage: number; best: Pt; why: Record<string, number>; problem?: string }

/**
 * Finds a way through a level with nothing but the player's own buttons, going from one route point to
 * the next and drawing the level's known lines when they fall due. Every danger is made `margin` px
 * larger than it is, so that the way found leaves room for error. Unless told otherwise, each line must come out `whole`.
 */
export function solve(level: Level, { margin = 4, effort = 9000, whole = true } = {}): Solved {
  const why: Record<string, number> = {}, ink: Tape['ink'][number][] = [];
  const pen = new Drawing(level, { tank: Infinity, trickle: 0 });
  const first = new Simulation(level);
  first.margin = margin;
  let front: Node[] = [{ sim: first, keys: null, beat: 0, score: 0, there: false }], tried = 0;
  const tapeOf = (n: Node): Tape => { const out: string[] = []; for (let k = n.keys; k; k = k.before) out.push(k.key); return { keys: out.reverse().join(''), ink, seconds: Math.round(n.sim.time * 10) / 10 }; };

  // Let the egg settle and traps show themselves.
  for (let stage = 0; stage < level.route.length; stage++) {
    const goal = level.route[stage], last = stage === level.route.length - 1;
    const due = level.lines.map((l, i) => ({ l, i })).filter(({ l }) => l.after === stage);
    if (due.length) {
      // One drawing has to serve, so carry on from the best arrival only.
      front = front.slice(0, 1);
      for (const { l, i } of due) {
        const n = pen.strokes.length;
        drawCurve(pen, l.pts, front[0].sim.egg.position);
        ink.push([front[0].beat, i]);
        if (whole ? pen.strokes.length !== n + 1 : pen.strokes.length === n) return { ok: false, tape: tapeOf(front[0]), tried, stage, best: { ...front[0].sim.egg.position }, why, problem: `line ${i} came out in ${pen.strokes.length - n} pieces` };
      }
      front[0].sim.setInk(pen.strokes);
      const loose = front[0].sim.loose.length;
      if (loose) return { ok: false, tape: tapeOf(front[0]), tried, stage, best: { ...front[0].sim.egg.position }, why, problem: `line due at stage ${stage} is loose` };
    }
    const open: Node[] = [], seen = new Set<string>(), reached: Node[] = [], t0 = Math.min(...front.map((f) => f.sim.time));
    let nearest = Infinity, best: Node = front[0];
    const add = (n: Node) => {
      const p = n.sim.egg.position, d = Math.hypot(p.x - goal.x, p.y - goal.y);
      if (d < nearest) { nearest = d; best = n; }
      n.score = (n.there ? -0.5 : d / DRIVE.top) + (n.sim.time - t0) * 0.45;
      let lo = 0, hi = open.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (open[m].score > n.score) lo = m + 1; else hi = m; }
      open.splice(lo, 0, n);
    };
    front.forEach((n) => add({ ...n, there: false }));
    let spent = 0;
    while (open.length && spent < effort && reached.length < (last ? 1 : 6)) {
      const node = open.pop()!;
      const { sim } = node, canHop = sim.grounded || sim.afloat;
      for (const key of canHop ? 'r.lRL^' : 'r.l') {
        const s = sim.clone(), c = press(key);
        let there = node.there;
        spent++; tried++;
        for (let i = 0; i < BEAT && s.status === 'running'; i++) {
          s.controls = { move: c.move, hop: c.hop && i < BEAT / 2 };
          s.step();
          const p = s.egg.position;
          if (!last && Math.hypot(p.x - goal.x, p.y - goal.y) < goal.reach) there = true;
        }
        s.happenings.length = 0; s.impacts.length = 0;
        const next: Node = { sim: s, keys: { key, before: node.keys }, beat: node.beat + 1, score: 0, there };
        if (s.status === 'won') { if (last) { reached.push(next); break; } continue; }
        if (s.status === 'lost') { why[s.reason!] = (why[s.reason!] ?? 0) + 1; continue; }
        if (s.damage > 0) { why.damage = (why.damage ?? 0) + 1; continue; }
        const p = s.egg.position, v = s.velocity;
        const id = `${there},${Math.round(p.x / 34)},${Math.round(p.y / 34)},${Math.round(v.x / 160)},${Math.round(v.y / 200)},${Math.floor(s.time / 0.8)}`;
        if (seen.has(id)) continue;
        seen.add(id);
        if (there && (s.grounded || s.afloat)) reached.push(next); else add(next);
      }
    }
    if (!reached.length) return { ok: false, tape: tapeOf(best), tried, stage, best: { ...best.sim.egg.position }, why };
    front = reached;
  }
  const tape = tapeOf(front[0]);
  return { ok: true, tape, tried, stage: level.route.length, best: { ...front[0].sim.egg.position }, why };
}
