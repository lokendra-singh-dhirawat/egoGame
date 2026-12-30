import { expect, it } from 'vitest';
import { dailyLevel, dayKey, outcome } from '../src/levels/daily';
import { drawSolution } from '../src/systems/Drawing';

it('has a winnable puzzle for every day of the next year', () => {
  for (let i = 0; i < 366; i++) {
    const level = dailyLevel(dayKey(new Date(2027, 0, 1 + i)));
    expect(outcome(level, drawSolution(level).strokes).status).toBe('won');
    expect(outcome(level, []).status).toBe('lost');
  }
});

it('gives the same puzzle all day and a new one the next', () => {
  expect(dailyLevel('2027-03-04')).toEqual(dailyLevel('2027-03-04'));
  expect(dailyLevel('2027-03-05')).not.toEqual(dailyLevel('2027-03-04'));
});
