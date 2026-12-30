import type { MaterialName } from '../physics/constants';
import type { Pt } from '../utils/geometry';

export type Theme = 'farm' | 'forest' | 'snow' | 'desert' | 'space' | 'volcano';

/** Fixed scenery. `parts` are the convex pieces used by physics, `outline` is what is painted. */
export interface Solid { mat: MaterialName; outline: Pt[]; parts: Pt[][]; kind: 'ground' | 'block' | 'peg' | 'mushroom' }
export interface Hazard { kind: 'spikes' | 'thorns' | 'water' | 'lava'; poly: Pt[] }
/** Slides between (x, y) and (x + dx, y + dy). */
export interface Mover { x: number; y: number; w: number; h: number; angle: number; dx: number; dy: number; period: number; phase: number; mat: MaterialName; deadly?: boolean }
export interface Swing { x: number; y: number; len: number; r: number; amp: number; period: number; phase: number; kind: 'sack' | 'burr' }
export interface Faller { x: number; y: number; r: number; at: number; kind: 'rock' | 'branch' }
export interface Wind { x: number; y: number; w: number; h: number; ax: number; ay: number }
export interface Seesaw { x: number; y: number; w: number; angle: number }

/** A tank of water, which floats the egg, or lava, which cooks it. `y` is the surface at the start. */
export interface Basin {
  x1: number; x2: number; y: number; bottom: number;
  liquid: 'water' | 'lava';
  /** Speed of the current in px/s; positive is to the right. */
  flow: number;
  /** Climbs to `to` once key number `key` is taken, or from the start if there is no key. */
  rise?: { to: number; speed: number; key?: number };
}
/** A jet from (x, y) up to `h` high, on and off in turn. */
export interface Geyser { x: number; y: number; w: number; h: number; on: number; off: number; delay: number }
/** `lights` is the TNT it sets off. A `label` makes it an answer to the level's question. */
export interface Key { x: number; y: number; label?: string; wrong?: boolean; lights?: number }
/** Goes off after a fuse, lit at time `at`, by a key, or by a touch. */
export interface Tnt { x: number; y: number; at?: number }
/** Throws lava bombs from (x, y), taking each velocity in turn. */
export interface Volcano { x: number; y: number; first: number; every: number; shots: [number, number][] }

export interface Level {
  id: string;
  name: string;
  tip: string;
  theme: Theme;
  egg: Pt;
  /** Middle of the nest's underside. */
  nest: Pt;
  solids: Solid[];
  hazards: Hazard[];
  movers: Mover[];
  swings: Swing[];
  fallers: Faller[];
  winds: Wind[];
  seesaws: Seesaw[];
  basins: Basin[];
  geysers: Geyser[];
  keys: Key[];
  tnt: Tnt[];
  volcanoes: Volcano[];
  question?: { text: string; x: number; y: number };
  /** Control points of a known winning drawing. Used for hints, par and tests. */
  solution: Pt[][];
  /** When to draw each line of the solution, in seconds; 0 is before the start. All 0 if missing. */
  solutionAt?: number[];
}
