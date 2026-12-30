import type { MaterialName } from '../physics/constants';
import type { Pt } from '../utils/geometry';

export type Theme = 'farm' | 'garden' | 'falls' | 'forest' | 'haunted' | 'cave' | 'desert' | 'volcano' | 'factory' | 'snow' | 'sky' | 'space';
export type Mood = 'dawn' | 'noon' | 'dusk' | 'night';

/** Fixed scenery. `parts` are the convex pieces used by physics, `outline` is what is painted. */
export interface Solid { mat: MaterialName; outline: Pt[]; parts: Pt[][]; kind: 'ground' | 'isle' | 'roof' | 'block' | 'peg' }
export interface Hazard { kind: 'spikes' | 'thorns'; poly: Pt[] }
/** Slides between (x, y) and (x + dx, y + dy), easing at both ends. */
export interface Mover { x: number; y: number; w: number; h: number; dx: number; dy: number; period: number; phase: number; mat: MaterialName }
/** Water carries the egg along at `flow` px/s; lava cooks it. */
export interface Pool { x1: number; x2: number; y: number; bottom: number; liquid: 'water' | 'lava'; flow: number }
/** Pushes the egg until it is moving at `cap` px/s. Blows for `on` seconds in every `on + off`; always, if `off` is 0. */
export interface Zone { x: number; y: number; w: number; h: number; ax: number; ay: number; cap: number; on: number; off: number; delay: number; look: 'wind' | 'sand' | 'fall' | 'geyser' | 'poison' }
/** Throws the egg off at a fixed speed. `vx` null keeps its sideways speed. */
export interface Spring { x: number; y: number; w: number; vx: number | null; vy: number }
export interface Slab { x: number; y: number; w: number; h: number }
/** Slides by `dy` when opened: by a plate or key with the same number, or by the clock. */
export interface Door extends Slab { dy: number; by: 'plate' | 'key' | 'clock'; link: number; hold: number; on: number; off: number; delay: number }

// ---------------------------------------------------------------- traps

/** Shoots every `every` seconds or, given `near`, when the egg comes that close. `angle` in degrees: 0 right, 90 down. */
export interface LauncherDef { t: 'launcher'; x: number; y: number; angle: number; shot: 'arrow' | 'seed' | 'lava'; every: number; first: number; volley: number; gap: number; spread: number; speed: number; gravity: number; near: number; dx: number; dy: number; period: number }
/** A straight beam, on and off in turn; always on if `off` is 0. `spin` is in degrees per second. Drawn lines block it. */
export interface BeamDef { t: 'beam'; x: number; y: number; angle: number; len: number; on: number; off: number; delay: number; spin: number; style: 'laser' | 'lightning' }
/** Pops out by `h` along `angle` (-90 is up) for `up` seconds in every `up + down`. */
export interface PopperDef { t: 'popper'; x: number; y: number; angle: number; w: number; h: number; up: number; down: number; delay: number; style: 'thorn' | 'spike' | 'fire' }
/** A carnivorous plant: gapes for `open` seconds (deadly), then sleeps for `shut` (harmless). `flip` hangs it from above. */
export interface ChomperDef { t: 'chomper'; x: number; y: number; h: number; r: number; open: number; shut: number; delay: number; flip: boolean }
export interface PendulumDef { t: 'pendulum'; x: number; y: number; len: number; r: number; amp: number; period: number; phase: number; style: 'hammer' | 'vine' | 'mace' | 'log' }
export interface SawDef { t: 'saw'; x: number; y: number; dx: number; dy: number; period: number; phase: number; r: number; style: 'blade' | 'gear' }
/** A machine that slams by (dx, dy) and returns. `deadly` ones crush whatever is in front of them; the rest shove. */
export interface RamDef { t: 'ram'; x: number; y: number; w: number; h: number; dx: number; dy: number; rest: number; out: number; hold: number; back: number; delay: number; deadly: boolean; style: 'press' | 'ice' | 'stone' | 'piston' }
/** Hangs until the egg is within `range` sideways and below, trembles, then drops. */
export interface DropDef { t: 'drop'; x: number; y: number; r: number; range: number; again: number; kind: 'rock' | 'icicle' | 'nut' }
export interface BouldersDef { t: 'boulders'; x: number; y: number; r: number; every: number; first: number; life: number; vx: number; look: 'rock' | 'snow' | 'log' }
export type CritterKind = 'bee' | 'wasp' | 'beetle' | 'swarm' | 'fly' | 'bat' | 'snake' | 'frog' | 'hawk' | 'grumblin' | 'ghost';
/**
 * patrol: to and fro along (dx, dy). chase: patrols, but goes for the egg inside `range`. swoop: dives from a perch.
 * hop: leaps to and fro, `dy` high. strike: lunges by dx when the egg is inside `range`. pace: runs along the ground at the egg.
 */
export interface CritterDef { t: 'critter'; kind: CritterKind; brain: 'patrol' | 'chase' | 'swoop' | 'hop' | 'strike' | 'pace'; x: number; y: number; dx: number; dy: number; period: number; phase: number; range: number; speed: number; r: number }
export type TrapDef = LauncherDef | BeamDef | PopperDef | ChomperDef | PendulumDef | SawDef | RamDef | DropDef | BouldersDef | CritterDef;

export interface Level {
  id: string;
  name: string;
  tip: string;
  theme: Theme;
  mood: Mood;
  w: number;
  h: number;
  egg: Pt;
  /** Middle of the nest's underside. */
  nest: Pt;
  solids: Solid[];
  hazards: Hazard[];
  movers: Mover[];
  pools: Pool[];
  zones: Zone[];
  springs: Spring[];
  crumbles: Slab[];
  crates: Slab[];
  plates: { x: number; y: number; link: number }[];
  doors: Door[];
  keys: { x: number; y: number; link: number }[];
  traps: TrapDef[];
  coins: Pt[];
  gems: Pt[];
  bottles: Pt[];
  /** Foot of each flagpole. */
  checkpoints: Pt[];
  signs: { x: number; y: number; text: string }[];
  /** The way through, gems included, ending at the nest. Drives the progress bar and the level checker. */
  route: { x: number; y: number; reach: number }[];
  /** Lines of a drawing that works, each with the number of route points passed before it is wanted. Used for hints and tests. */
  lines: { after: number; pts: Pt[] }[];
}
