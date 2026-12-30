/** Level authoring aid. `tsx scripts/probe.ts [ids]` reports; add --fix to search for a sturdier solution. */
import { LEVELS } from '../src/levels';
import type { Level } from '../src/levels/types';
import { Simulation } from '../src/physics/Simulation';
import { drawSolution } from '../src/systems/Drawing';
import { dist, pathLength, type Pt } from '../src/utils/geometry';
import { seededRandom } from '../src/utils/random';

const args = process.argv.slice(2);
const fix = args.includes('--fix'), trace = args.includes('--trace');
const ids = args.filter((a) => !a.startsWith('--'));
const seconds = Number(args.find((a) => a.startsWith('--seconds='))?.split('=')[1] ?? 35);

function run(level: Level, ctrl: Pt[][], log = false) {
  const strokes = drawSolution(level, ctrl).strokes;
  const sim = new Simulation(level, strokes);
  let near = Infinity, n = 0;
  const path: string[] = [];
  while (sim.status === 'running') {
    sim.step();
    near = Math.min(near, dist(sim.egg.position, { x: level.nest.x, y: level.nest.y - 34 }));
    if (log && n++ % 24 === 0) path.push(`${sim.time.toFixed(1)}:${sim.egg.position.x.toFixed(0)},${sim.egg.position.y.toFixed(0)}${sim.fallers.map((f) => `[${f.body.position.x.toFixed(0)},${f.body.position.y.toFixed(0)}]`).join('')}`);
  }
  if (log) {
    console.log('   ', path.join(' '));
    console.log('    hits', sim.impacts.filter((i) => i.harm > 250).map((i) => `${i.surface}@${i.x.toFixed(0)},${i.y.toFixed(0)}:${i.harm.toFixed(0)}`).join(' '));
  }
  return { sim, near, ink: strokes.reduce((a, s) => a + pathLength(s), 0), pieces: strokes.length };
}
const wobble = (ctrl: Pt[][], amount: number, rnd: () => number) =>
  ctrl.map((s) => s.map((p) => ({ x: p.x + (rnd() - 0.5) * 2 * amount, y: p.y + (rnd() - 0.5) * 2 * amount })));

/** Share of shaky-handed copies that still win without a scratch. */
function sturdiness(level: Level, ctrl: Pt[][], tries = 12, amount = Number(args.find((a) => a.startsWith('--jitter='))?.split('=')[1] ?? 5)) {
  const rnd = seededRandom(7);
  let good = 0;
  for (let i = 0; i < tries; i++) {
    const { sim } = run(level, wobble(ctrl, amount, rnd));
    if (sim.status === 'won' && sim.damage === 0) good++;
  }
  return good / tries;
}
function score(level: Level, ctrl: Pt[][]) {
  const r = run(level, ctrl);
  // Every stroke must land in one piece and be long enough to read as a hint.
  if (r.pieces !== ctrl.length || r.ink < 45 * ctrl.length) return -2000;
  // Hints teach better when they stay put; only the plank level is about loose ink.
  if (level.id !== 'forest-2' && r.sim.loose.length) return -1500;
  if (r.sim.status !== 'won') return -r.near - r.sim.damage * 150;
  if (r.sim.damage > 0) return 50 - r.sim.damage * 50;
  return 100 + 1000 * sturdiness(level, ctrl) - r.ink * 0.08;
}

for (const level of LEVELS) {
  if (ids.length && !ids.includes(level.id)) continue;
  let best = level.solution;
  if (fix) {
    const rnd = seededRandom(99);
    let top = score(level, best);
    for (const until = Date.now() + seconds * 1000; Date.now() < until;) {
      const amount = [6, 15, 35, 70][Math.floor(rnd() * 4)];
      let next = wobble(best, amount, rnd);
      if (rnd() < 0.5) { const k = Math.floor(rnd() * best.length); next = best.map((s, j) => (j === k ? next[j] : s)); }
      const sc = score(level, next);
      if (sc > top) { top = sc; best = next; }
    }
    best = best.map((s) => s.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })));
  }
  const idle = run(level, [], trace);
  const r = run(level, best, trace);
  const say = (s: Simulation) => `${s.status}${s.reason ? `(${s.reason})` : ''}`;
  console.log(`${level.id.padEnd(10)} idle ${say(idle.sim).padEnd(14)} solved ${say(r.sim).padEnd(14)} dmg ${r.sim.damage.toFixed(2)} t ${r.sim.time.toFixed(1)} ink ${r.ink.toFixed(0)} pieces ${r.pieces}/${best.length} near ${r.near.toFixed(0)} sturdy ${sturdiness(level, best, 30).toFixed(2)}`);
  if (fix) console.log(`  solution: ${JSON.stringify(best.map((s) => s.map((p) => [p.x, p.y])))}`);
}
