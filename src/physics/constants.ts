export const FIELD_W = 900;
export const FIELD_H = 800;

export const STEP_HZ = 120;
export const STEP_MS = 1000 / STEP_HZ;
/** px / s^2 */
export const GRAVITY = 1100;
/** px / s. At 120 Hz this is 9 px a step: less than a line's thickness, so nothing can tunnel. */
export const MAX_SPEED = 1080;

export const INK_WIDTH = 12;
/** Ink this close to a sticky surface is glued to it. */
export const ANCHOR_GAP = INK_WIDTH / 2 + 4;

export const EGG_HALF_W = 22;
export const EGG_TOP = 28;
export const EGG_BOTTOM = 23;

/** Impact speed (px/s, after the surface's softness) below which the shell is unharmed. */
export const CRACK_SPEED = 430;
/** Impact speed that breaks a fresh egg outright. */
export const BREAK_SPEED = 720;

/** Blast reach in px. Closer than TNT_DEADLY and the egg is gone; further out it is thrown. */
export const TNT_REACH = 190;
export const TNT_DEADLY = 52;
export const TNT_SIZE = 44;
export const TNT_FUSE = 0.9;
export const BOMB_R = 13;

export const NEST_W = 124;
export const NEST_H = 40;
export const SETTLE_TIME = 0.5;
export const STUCK_TIME = 3.5;
export const TIME_LIMIT = 30;

export interface Material {
  friction: number;
  restitution: number;
  /** Multiplies impact speed when judging shell damage. */
  hardness: number;
  /** Whether ink sticks to it. */
  sticky: boolean;
}

export const MATERIALS = {
  grass: { friction: 0.6, restitution: 0.1, hardness: 0.85, sticky: true },
  wood: { friction: 0.5, restitution: 0.15, hardness: 1, sticky: true },
  rock: { friction: 0.6, restitution: 0.15, hardness: 1.25, sticky: true },
  hay: { friction: 0.9, restitution: 0, hardness: 0.3, sticky: true },
  moss: { friction: 0.25, restitution: 0.05, hardness: 0.8, sticky: false },
  mushroom: { friction: 0.5, restitution: 0.8, hardness: 0.15, sticky: false },
  ice: { friction: 0.01, restitution: 0.05, hardness: 0.9, sticky: false },
  snow: { friction: 1, restitution: 0, hardness: 0.45, sticky: true },
  brick: { friction: 0.5, restitution: 0.1, hardness: 1, sticky: false },
  sand: { friction: 0.9, restitution: 0, hardness: 0.5, sticky: true },
  moon: { friction: 0.6, restitution: 0.1, hardness: 0.8, sticky: true },
} satisfies Record<string, Material>;

export type MaterialName = keyof typeof MATERIALS;
export const INK: Material = { friction: 0.4, restitution: 0.1, hardness: 0.75, sticky: true };
