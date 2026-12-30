import { describe, expect, it } from 'vitest';
import { inkPlan, LEVELS, WORLDS } from '../src/levels';
import { outcome } from '../src/levels/daily';
import { Drawing, drawSolution } from '../src/systems/Drawing';
import { seededRandom } from '../src/utils/random';

it('has three worlds of ten levels, each with its own id and layout', () => {
  expect(WORLDS.map((w) => w.levels.length)).toEqual([10, 10, 10]);
  expect(new Set(LEVELS.map((l) => l.id)).size).toBe(30);
  expect(new Set(LEVELS.map((l) => JSON.stringify([l.egg, l.nest, l.solids]))).size).toBe(30);
});

describe.each(LEVELS.map((l) => [l.id, l] as const))('%s', (id, level) => {
  it('cannot be won without drawing', () => expect(outcome(level, []).status).toBe('lost'));

  it('can be won unharmed with the hint drawing, within the tightest ink limit', () => {
    const plan = inkPlan(level), d = drawSolution(level, level.solution, plan.tight);
    expect(d.strokes.length).toBe(level.solution.length);
    if (id !== 'forest-2') expect(d.anchored().every(Boolean)).toBe(true);
    expect(d.used).toBeLessThanOrEqual(plan.three);
    expect(plan.three).toBeLessThan(plan.two);
    expect(plan.two).toBeLessThan(plan.budget);
    const sim = outcome(level, d.strokes);
    expect([sim.status, sim.damage]).toEqual(['won', 0]);
  });

  it('forgives a shaky hand', () => {
    const rnd = seededRandom(11), wobble = (v: number) => v + (rnd() - 0.5) * 8;
    let wins = 0;
    for (let i = 0; i < 20; i++) {
      const shaky = level.solution.map((s) => s.map((p) => ({ x: wobble(p.x), y: wobble(p.y) })));
      if (outcome(level, drawSolution(level, shaky).strokes).status === 'won') wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(12);
  });

  it('plays out the same way every time', () => {
    const { strokes } = drawSolution(level), a = outcome(level, strokes), b = outcome(level, strokes);
    expect([b.time, b.egg.position.x, b.egg.position.y]).toEqual([a.time, a.egg.position.x, a.egg.position.y]);
  });

  it('keeps ink away from the egg', () => expect(new Drawing(level, 100).blocked(level.egg)).toBe(true));
});
