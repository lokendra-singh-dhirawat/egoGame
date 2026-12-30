export const STEP_HZ = 120;
export const STEP_MS = 1000 / STEP_HZ;
export const DT = 1 / STEP_HZ;
/** px / s^2 */
export const GRAVITY = 1100;
/** px / s. At 120 Hz this is 9 px a step: less than a line's thickness, so nothing can tunnel. */
export const MAX_SPEED = 1080;

/** The egg rolls on a circle of this radius; the artwork sways around it, so it looks egg-shaped but never snags. */
export const EGG_R = 24;
/** Shape of the painted shell. */
export const EGG_HALF_W = 22;
export const EGG_TOP = 28;
export const EGG_BOTTOM = 23;

export const DRIVE = {
  /** Top rolling speed under the player's own power, px/s. Hills can take the egg faster. */
  top: 340,
  push: 1050,
  /** Extra push when reversing, so that changes of mind feel crisp. */
  turn: 1500,
  /** Slow-down with no button held. Holds the egg still on slopes up to about 20 degrees. */
  coast: 380,
  air: 520,
  swim: 460,
  hop: 430,
  /** Seconds after leaving an edge in which a hop still works. */
  coyote: 0.1,
} as const;

export const INK_WIDTH = 12;
/** Ink this close to a sticky surface is glued to it. */
export const ANCHOR_GAP = INK_WIDTH / 2 + 4;
export const INK_TANK = 900;
/** Ink that trickles back each second, so that nobody is ever stranded with an empty pencil. */
export const INK_TRICKLE = 38;
export const INK_BOTTLE = 400;

/** Impact speed (px/s, after the surface's softness) below which the shell is unharmed. */
export const CRACK_SPEED = 620;
/** Impact speed that breaks a fresh egg outright. */
export const BREAK_SPEED = 980;

export const NEST_W = 124;
export const NEST_H = 40;
export const SETTLE_TIME = 0.35;
export const COIN_REACH = 44;
export const GEM_REACH = 50;

export interface Material {
  restitution: number;
  /** Multiplies impact speed when judging shell damage. */
  hardness: number;
  /** Whether ink sticks to it. */
  sticky: boolean;
  /** How well the egg can push and brake: 1 is firm ground, 0 is frictionless. */
  grip: number;
  /** Share of the top speed that can be reached. */
  pace: number;
}
const m = (restitution: number, hardness: number, sticky = true, grip = 1, pace = 1): Material => ({ restitution, hardness, sticky, grip, pace });

export const MATERIALS = {
  grass: m(0.08, 0.8), wood: m(0.1, 0.9), rock: m(0.08, 0.9), hay: m(0, 0.3), moss: m(0.05, 0.75, false, 0.7),
  ice: m(0.03, 0.85, false, 0.13, 1.15), snow: m(0, 0.5), brick: m(0.08, 1), metal: m(0.08, 0.9), sand: m(0, 0.55, true, 0.85, 0.9),
  moon: m(0.1, 0.8), cloud: m(0.05, 0.25), mud: m(0, 0.4, true, 1, 0.38),
} satisfies Record<string, Material>;
export type MaterialName = keyof typeof MATERIALS;

export const SURFACES = {
  ...MATERIALS,
  ink: m(0.06, 0.7), nest: m(0, 0.2, false), crumble: m(0.05, 0.8, false), crate: m(0.05, 0.8, false), spring: m(0, 0.1, false),
  machine: m(0.05, 0.9, false), boulder: m(0.1, 1), door: m(0.05, 0.9, false),
} satisfies Record<string, Material>;
export type SurfaceName = keyof typeof SURFACES;
