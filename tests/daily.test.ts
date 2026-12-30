import { describe, expect, it } from 'vitest';
import { chain, dailyLevel, dayKey, STRETCHES } from '../src/levels/daily';
import { playTape } from '../src/systems/replay';
import { solve } from '../src/systems/solver';
import { seededRandom } from '../src/utils/random';

/** Any chain of stretches can be crossed if each can, because all begin and end on safe, level ground. */
describe.each(Object.keys(STRETCHES))('the %s stretch', (name) => {
  it.each([1, 2, 3])('can be crossed, seed %i', (seed) => {
    const level = chain('daily-test', [name], seededRandom(seed * 7919), 'farm', 'noon'), r = solve(level, { effort: 5000 });
    expect(r.ok).toBe(true); expect(playTape(level, r.tape).sim.status).toBe('won');
  });
});
it('gives the same road all day and a new one the next', () => {
  expect(dailyLevel('2027-03-04')).toEqual(dailyLevel('2027-03-04')); expect(dailyLevel('2027-03-05')).not.toEqual(dailyLevel('2027-03-04'));
});
it('builds a complete road for every day of the next year', () => {
  for (let i = 0; i < 366; i++) { const l = dailyLevel(dayKey(new Date(2027, 0, 1 + i))); expect(l.gems).toHaveLength(3); expect(l.checkpoints.length).toBeGreaterThan(1); expect(l.lines.length).toBeGreaterThan(1); expect(l.nest.x).toBeLessThan(l.w); }
});
