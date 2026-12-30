import type { Shields } from '../physics/ink';
import type { Pt } from '../utils/geometry';

export type LossReason = 'broken' | 'cracked' | 'spikes' | 'thorns' | 'arrow' | 'laser' | 'shock' | 'burnt' | 'lava' | 'poison' | 'stung' | 'bitten' | 'sawn' | 'smashed' | 'crushed' | 'rock' | 'lost';
export type Noise = 'arrow' | 'seed' | 'laser' | 'zap' | 'buzz' | 'hiss' | 'squeak' | 'croak' | 'growl' | 'chomp' | 'rustle' | 'slam' | 'rumble' | 'burst' | 'clank' | 'flame' | 'warn' | 'block';

/** What a trap may know about, and do to, the world. */
export interface TrapWorld {
  time: number;
  egg: Pt & { vx: number; vy: number };
  /** Reach of the egg for the purpose of getting hurt. */
  reach: number;
  shields: Shields;
  /** The egg is at the start or by its latest flag, where creatures leave it alone. */
  haven: boolean;
  kill(reason: LossReason): void;
  noise(what: Noise, x: number, y: number): void;
}

/** One trap at work. `update` runs once per physics step; the state it leaves behind is what gets drawn. */
export abstract class Trap<D = unknown> {
  constructor(readonly def: D) {}
  abstract update(w: TrapWorld): void;
  /** Back to how it was at the start; called when the egg returns to a checkpoint. */
  reset(): void {}
}

/** Distance from the egg to a point. */
export const gapTo = (w: TrapWorld, x: number, y: number) => Math.hypot(w.egg.x - x, w.egg.y - y);
/** Traps this far away stay asleep. */
export const AWAKE = 1700;
