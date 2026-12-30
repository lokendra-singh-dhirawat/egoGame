import { farm } from './farm';
import { forest } from './forest';
import { snow } from './snow';
import type { Level, Theme } from './types';
import { volcano } from './volcano';

export interface World { theme: Theme; name: string; levels: Level[] }

/** World order and level ids are what saved games refer to, so neither may change. */
export const WORLDS: World[] = [
  { theme: 'farm', name: 'Green Farm', levels: farm },
  { theme: 'volcano', name: 'Volcano Island', levels: volcano },
  { theme: 'forest', name: 'Mystery Forest', levels: forest },
  { theme: 'snow', name: 'Frozen Mountains', levels: snow },
];
export const LEVELS: Level[] = WORLDS.flatMap((w) => w.levels);
