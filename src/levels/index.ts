import { pathLength } from '../utils/geometry';
import { drawSolution } from '../systems/Drawing';
import { farm } from './farm';
import { forest } from './forest';
import { snow } from './snow';
import { volcano } from './volcano';
import type { Level, Theme } from './types';

export interface World { theme: Theme; name: string; levels: Level[] }

export const WORLDS: World[] = [
  { theme: 'farm', name: 'Green Farm', levels: farm },
  { theme: 'volcano', name: 'Volcano Island', levels: volcano },
  { theme: 'forest', name: 'Mystery Forest', levels: forest },
  { theme: 'snow', name: 'Frozen Mountains', levels: snow },
];
export const LEVELS: Level[] = WORLDS.flatMap((w) => w.levels);

export interface InkPlan { par: number; three: number; two: number; budget: number; tight: number }

/** Star and ink limits, all taken from the length of the level's known solution. */
export function inkPlan(level: Level): InkPlan {
  const par = drawSolution(level).strokes.reduce((n, s) => n + pathLength(s), 0);
  const round = (n: number) => Math.ceil(n / 10) * 10;
  return {
    par,
    three: round(par * 1.25 + 20),
    two: round(par * 1.75 + 40),
    budget: round(par * 2.5 + 120),
    tight: round(par * 1.35 + 30),
  };
}
