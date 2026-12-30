import { LevelMap } from '../src/levels/build';
import type { Level } from '../src/levels/types';
import { Simulation, type Controls } from '../src/physics/Simulation';

/** A flat stretch of rock 3,000 px long at y = 1000, for trying one thing at a time. */
export const flat = (add: (m: LevelMap) => LevelMap = (m) => m, x = 500): Level => add(new LevelMap('test', 'Test', '', { theme: 'farm', w: 3000, h: 1400 }).start(x, 1000).land([[0, 1000], [3000, 1000]]).nest(2800, 1000)).level;
/** Bare air with a nest far away. */
export const air = (add: (m: LevelMap) => LevelMap = (m) => m): Level => add(new LevelMap('test', 'Test', '', { theme: 'farm', w: 3000, h: 1400 }).start(500, 500).nest(2800, 1000)).level;
export const still: Controls = { move: 0, hop: false }, right: Controls = { move: 1, hop: false }, left: Controls = { move: -1, hop: false }, hop: Controls = { move: 0, hop: true };

export function run(sim: Simulation, seconds: number, controls: Controls = still, until: (s: Simulation) => boolean = () => false): Simulation {
  for (let i = 0; i < seconds * 120 && sim.status === 'running' && !until(sim); i++) { sim.controls = controls; sim.step(); }
  return sim;
}
