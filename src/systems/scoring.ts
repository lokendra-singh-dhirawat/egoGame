import type { Level } from '../levels/types';
import { GENERATED } from '../levels/generated';
import { dist } from '../utils/geometry';

/** What the three stars are for. Each is earned once and kept, so they need not all come from one run. */
export const HOME = 1, GEMS = 2, SWIFT = 4;
export const starsOf = (goals: number): number => [HOME, GEMS, SWIFT].filter((g) => goals & g).length;

/** Seconds allowed for the third star: well over what a careful run takes. */
export function timeLimit(level: Level): number {
  const road = [level.egg, ...level.route].reduce((n, p, i, all) => (i ? n + dist(all[i - 1], p) : 0), 0);
  return Math.ceil((GENERATED[level.id]?.par ?? road / 230) * 1.6 + 5);
}

export interface Run { seconds: number; gems: number; coins: number; ink: number; damage: number; deaths: number }

export function goalsOf(level: Level, run: Run): number {
  return HOME | (run.gems >= level.gems.length ? GEMS : 0) | (run.seconds <= timeLimit(level) ? SWIFT : 0);
}

/** Up to about 3,000 points: 1,000 for getting home, the rest for finds, speed, thrift and a clean shell. */
export function scoreFor(level: Level, run: Run): number {
  const share = (got: number, all: number) => (all ? got / all : 1), limit = timeLimit(level);
  return 1000 + Math.round(500 * share(run.coins, level.coins.length)) + 200 * run.gems
    + Math.round(400 * Math.max(0, Math.min(1, (limit * 1.3 - run.seconds) / (limit * 0.7)))) + Math.round(250 * Math.max(0, 1 - run.ink / 2000))
    + (run.deaths ? 0 : Math.round(250 * (1 - run.damage)));
}
