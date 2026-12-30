import type { MaterialName } from '../physics/constants';
import type { Pt } from '../utils/geometry';

export type Theme = 'farm' | 'forest' | 'snow' | 'desert' | 'space';

/** Fixed scenery. `parts` are the convex pieces used by physics, `outline` is what is painted. */
export interface Solid { mat: MaterialName; outline: Pt[]; parts: Pt[][]; kind: 'ground' | 'block' | 'peg' | 'mushroom' }
export interface Hazard { kind: 'spikes' | 'thorns' | 'water'; poly: Pt[] }
/** Slides between (x, y) and (x + dx, y + dy). */
export interface Mover { x: number; y: number; w: number; h: number; angle: number; dx: number; dy: number; period: number; phase: number; mat: MaterialName; deadly?: boolean }
export interface Swing { x: number; y: number; len: number; r: number; amp: number; period: number; phase: number; kind: 'sack' | 'burr' }
export interface Faller { x: number; y: number; r: number; at: number; kind: 'rock' | 'branch' }
export interface Wind { x: number; y: number; w: number; h: number; ax: number; ay: number }
export interface Seesaw { x: number; y: number; w: number; angle: number }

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
  /** Control points of a known winning drawing. Used for hints, par and tests. */
  solution: Pt[][];
}
