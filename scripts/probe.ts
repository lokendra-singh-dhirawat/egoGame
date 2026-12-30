/**
 * Level authoring aid: finds a way through each level and records it.
 * `tsx scripts/probe.ts [ids] [--save] [--bare] [--shaky] [--effort=9000]`. --bare also tries to win
 * without drawing, and --shaky with lines drawn by an unsteady hand.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS } from '../src/levels';
import { GENERATED } from '../src/levels/generated';
import type { Level } from '../src/levels/types';
import { playTape, type Tape } from '../src/systems/replay';
import { solve } from '../src/systems/solver';
import type { Pt } from '../src/utils/geometry';

const args = process.argv.slice(2), has = (f: string) => args.includes(f), TAPES = 'tests/tapes.json';
const effort = Number(args.find((a) => a.startsWith('--effort='))?.split('=')[1] ?? 9000);

/** Coins in groups of five along a winning run, so that every one can be reached and together they show the way. */
function trail(level: Level, tape: Tape): number[] {
  const out: number[] = [], laid = new Set(GENERATED[level.id]?.trail ?? []), own = level.coins.filter((c) => !(laid.has(c.x) && laid.has(c.y)));
  let last = { ...level.egg }, run = 0;
  playTape(level, tape, { each: ({ egg }) => {
    const p = egg.position, d = Math.hypot(p.x - last.x, p.y - last.y);
    if (d < (run % 5 ? 58 : 190)) return;
    last = { x: Math.round(p.x), y: Math.round(p.y - 6) }; run++;
    if ([...own, ...level.gems].some((c) => Math.hypot(c.x - last.x, c.y - last.y) < 56) || Math.hypot(level.nest.x - last.x, level.nest.y - last.y) < 130) return;
    for (let i = 0; i < out.length; i += 2) if (Math.hypot(out[i] - last.x, out[i + 1] - last.y) < 50) return;
    out.push(last.x, last.y);
  } });
  return out;
}

/**
 * The level's lines as an unsteady hand would draw them: a wobble of 6 px either way every 60 px or so, and ends that
 * run on for 16 px and dip a little, as people do to be sure of touching the ground.
 */
function shaken(level: Level): Level {
  const bend = (k: number) => Math.sin(k * 12.9898 + level.w) * 6;
  let k = 0;
  const past = (a: Pt, b: Pt): Pt => { const d = Math.hypot(b.x - a.x, b.y - a.y); return { x: b.x + ((b.x - a.x) / d) * 16 + bend(k++), y: b.y + ((b.y - a.y) / d) * 16 + 6 + bend(k++) }; };
  return { ...level, lines: level.lines.map((l) => {
    const mid = l.pts.slice(0, -1).flatMap((a, i) => {
      const b = l.pts[i + 1], n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 60));
      return Array.from({ length: n }, (_, j) => ({ x: a.x + ((b.x - a.x) * j) / n + bend(k++), y: a.y + ((b.y - a.y) * j) / n + bend(k++) })).slice(i ? 0 : 1);
    });
    return { ...l, pts: [past(l.pts[1], l.pts[0]), ...mid, past(l.pts.at(-2)!, l.pts.at(-1)!)] };
  }) };
}

if (isMainThread) {
  const ids = args.filter((a) => !a.startsWith('--')), wanted = LEVELS.filter((l) => !ids.length || ids.some((i) => l.id === i || l.id.startsWith(`${i}-`))).map((l) => l.id);
  const tapes: Record<string, Tape> = existsSync(TAPES) ? JSON.parse(readFileSync(TAPES, 'utf8')) : {}, lines: Record<string, string> = {};
  // A few workers share the queue, each taking the next level as it finishes one.
  await Promise.all(Array.from({ length: Math.min(7, wanted.length) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'probe', argv: args });
    const next = () => { const id = wanted.shift(); if (id) w.postMessage(id); else { void w.terminate(); done(); } };
    w.on('message', (r: { id: string; line: string; tape?: Tape }) => { lines[r.id] = r.line; if (r.tape) tapes[r.id] = r.tape; next(); }).on('error', fail);
    next();
  })));
  for (const l of LEVELS) if (lines[l.id]) console.log(lines[l.id]);
  if (has('--save')) {
    const sorted = Object.fromEntries(LEVELS.filter((l) => tapes[l.id]).map((l) => [l.id, tapes[l.id]]));
    writeFileSync(TAPES, `${JSON.stringify(sorted, null, 1)}\n`);
    const out = Object.entries(sorted).map(([id, t]) => `  '${id}': { par: ${Math.round(t.seconds)}, trail: [${trail(LEVELS.find((l) => l.id === id)!, t)}] },`);
    writeFileSync('src/levels/generated.ts', `/** Written by scripts/probe.ts --save: how long a careful run takes, and coins laid along the way it went (x, y, x, y...). */\nexport const GENERATED: Record<string, { par: number; trail: number[] }> = {\n${out.join('\n')}\n};\n`);
  }
} else if (workerData === 'probe') parentPort!.on('message', (id: string) => {
  const level = LEVELS.find((l) => l.id === id)!, t = performance.now(), r = solve(level, { effort });
  let line = `${level.id.padEnd(11)} ${level.name.padEnd(22)}`;
  if (r.ok) {
    const { sim, drawing, dry } = playTape(level, r.tape), again = playTape(level, r.tape, { draw: false }).sim;
    line += `${sim.status} ${sim.time.toFixed(0)}s gems ${sim.gems.filter(Boolean).length}/${sim.gems.length} coins ${sim.coins.filter(Boolean).length}/${sim.coins.length} ink ${drawing.spent.toFixed(0)}${dry ? ` DRY ${dry}` : ''}${again.status === 'won' ? ' NO-DRAW-WIN' : ''}`;
    if (has('--bare')) { const bare = solve({ ...level, lines: [], route: level.route.filter((p) => !level.gems.some((g) => g.x === p.x && g.y === p.y)) }, { effort: 2500, margin: 0 }); line += bare.ok ? ' BARE-WIN' : ` bare stops at ${bare.stage}`; }
    if (has('--shaky')) { const s = solve(shaken(level), { effort, whole: false }); line += s.ok ? ' shaky ok' : ` SHAKY FAILS at ${s.stage} ${JSON.stringify(level.route[s.stage])} best ${s.best.x.toFixed(0)},${s.best.y.toFixed(0)} ${s.problem ?? ''} ${JSON.stringify(s.why)}`; }
  } else line += `FAIL stage ${r.stage}/${level.route.length} -> ${JSON.stringify(level.route[r.stage])} best ${r.best.x.toFixed(0)},${r.best.y.toFixed(0)} t ${r.tape.seconds} ${r.problem ?? ''}`;
  parentPort!.postMessage({ id, line: `${line} [${r.tried} in ${((performance.now() - t) / 1000).toFixed(1)}s] ${JSON.stringify(r.why)}`, tape: r.ok ? r.tape : undefined });
});
