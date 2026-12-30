import type { Level } from '../levels/types';
import { INK_BOTTLE, DT } from '../physics/constants';
import { Simulation, type Controls } from '../physics/Simulation';
import { Drawing, drawCurve, INK_RULES, type InkRules } from './Drawing';

/**
 * A recorded playthrough: the buttons held, a letter for each beat of the clock, and which of the
 * level's known lines were drawn when. l r . are left, right and nothing; L R ^ add a hop.
 */
export interface Tape { keys: string; ink: [beat: number, line: number][]; seconds: number }
/** Physics steps in a beat: a fifth of a second, which is slower than anyone's thumbs. */
export const BEAT = 24;

export const press = (key: string): Controls => ({ move: 'lL'.includes(key) ? -1 : 'rR'.includes(key) ? 1 : 0, hop: 'LR^'.includes(key) });

/** Plays a recording from start to finish under the real rules, ink tank included. */
export function playTape(level: Level, tape: Tape, opts: { rules?: InkRules; draw?: boolean; noDamage?: boolean; each?: (s: Simulation) => void } = {}): { sim: Simulation; drawing: Drawing; dry: number } {
  const sim = new Simulation(level, opts.noDamage), drawing = new Drawing(level, opts.rules ?? INK_RULES.normal);
  let dry = 0;
  for (let beat = 0; beat < tape.keys.length + 10 && sim.status === 'running'; beat++) {
    if (opts.draw !== false) for (const [b, i] of tape.ink) if (b === beat) {
      const before = drawing.strokes.length;
      drawCurve(drawing, level.lines[i].pts, sim.egg.position);
      if (drawing.strokes.length !== before + 1 || drawing.ink < 12) dry++;
      sim.setInk(drawing.strokes);
    }
    const c = press(tape.keys[beat] ?? '.');
    for (let i = 0; i < BEAT && sim.status === 'running'; i++) {
      // A hop is a tap, not a hold.
      sim.controls = { move: c.move, hop: c.hop && i < BEAT / 2 };
      sim.step();
      drawing.refill(DT);
      for (const h of sim.happenings.splice(0)) { if (h.kind === 'bottle') drawing.topUp(INK_BOTTLE); if (h.kind === 'checkpoint') drawing.topUp(Infinity); }
      sim.impacts.length = 0;
      opts.each?.(sim);
    }
  }
  return { sim, drawing, dry };
}
