import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEVELS, WORLDS } from '../src/levels';
import { EGG_R } from '../src/physics/constants';
import { Simulation } from '../src/physics/Simulation';
import { playTape, type Tape } from '../src/systems/replay';
import { timeLimit } from '../src/systems/scoring';
import { boxOf, distToPoly, pointInPoly } from '../src/utils/geometry';

const tapes: Record<string, Tape> = JSON.parse(readFileSync('tests/tapes.json', 'utf8'));

it('keeps the four worlds of ten, in order, under the ids that saved games use', () => {
  expect(WORLDS.map((w) => w.theme)).toEqual(['farm', 'volcano', 'forest', 'snow']);
  expect(LEVELS.map((l) => l.id)).toEqual(['farm', 'volcano', 'forest', 'snow'].flatMap((w) => Array.from({ length: 10 }, (_, i) => `${w}-${i + 1}`)));
});
it('gives every level its own name, map and look', () => {
  expect(new Set(LEVELS.map((l) => l.name)).size).toBe(40);
  expect(new Set(LEVELS.map((l) => JSON.stringify(l.solids.map((s) => s.outline)))).size).toBe(40);
  for (let i = 1; i < 40; i++) expect(`${LEVELS[i].theme} ${LEVELS[i].mood}`).not.toBe(`${LEVELS[i - 1].theme} ${LEVELS[i - 1].mood}`);
});

describe.each(LEVELS.map((l) => [l.id, l] as const))('%s', (id, level) => {
  const tape = tapes[id];
  it('is a large map with three gems, a flag and something to draw', () => {
    expect(level.w * level.h).toBeGreaterThan(5 * 900 * 800); expect(level.gems).toHaveLength(3); expect(level.checkpoints.length).toBeGreaterThan(0); expect(level.lines.length).toBeGreaterThan(0);
  });
  it('has every find in the open and the egg, flags and nest on firm ground', () => {
    for (const p of [level.egg, ...level.coins, ...level.gems, ...level.bottles, ...level.keys]) { expect(level.solids.some((s) => s.parts.some((q) => pointInPoly(p, q)))).toBe(false); expect(p.x > 0 && p.x < level.w && p.y < level.h).toBe(true); }
    for (const p of [{ x: level.egg.x, y: level.egg.y + EGG_R }, ...level.checkpoints, level.nest]) expect(Math.min(...level.solids.filter((s) => { const b = boxOf(s.outline, 10); return p.x > b.x1 && p.x < b.x2; }).flatMap((s) => s.parts.map((q) => distToPoly(p, q))))).toBeLessThan(4);
  });
  it('can be won with the buttons and the pencil, with all three gems, inside the time and the ink', () => {
    const { sim, dry } = playTape(level, tape);
    expect(sim.status).toBe('won'); expect(sim.gems).toEqual([true, true, true]); expect(dry).toBe(0); expect(sim.deaths).toBe(0); expect(sim.time).toBeLessThan(timeLimit(level));
  });
  it('has a plate close by, on the same stretch, for every gate that shuts again', () => {
    for (const d of level.doors.filter((o) => o.by === 'plate')) expect(level.plates.some((p) => p.link === d.link && Math.abs(p.x - d.x) < 450 && Math.abs(p.y - (d.y + d.h / 2)) < 150)).toBe(true);
  });
  it('is lost by the same run without the drawing', () => expect(playTape(level, tape, { draw: false }).sim.status).not.toBe('won'));
  it('never brings the egg back into danger: the start and every flag are safe to wait at', () => {
    [-1, ...level.checkpoints.keys()].forEach((flag) => {
      for (const wait of [0, 1.3, 2.9, 4.7]) {
        const s = new Simulation(level); s.checkpoint = flag; s.margin = 0;
        s.time = wait; s.respawn();
        for (let i = 0; i < 6 * 120 && s.status === 'running'; i++) s.step();
        expect(`flag ${flag} after ${wait} s: ${s.status} ${s.reason ?? ''}`).toBe(`flag ${flag} after ${wait} s: running `);
      }
    });
  });
  it('plays out the same way every time', () => { const [a, b] = [playTape(level, tape).sim, playTape(level, tape).sim]; expect(a.time).toBe(b.time); expect(a.egg.position).toEqual(b.egg.position); });
});
