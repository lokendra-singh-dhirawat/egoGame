import type { TrapDef } from '../levels/types';
import type { Trap } from './base';
import { Critter } from './critters';
import { Boulders, Chomper, Dropper, Pendulum, Popper, Ram, Saw } from './machines';
import { Beam, Launcher } from './shooters';

/** Brings a trap's description to life. */
export function makeTrap(def: TrapDef): Trap {
  switch (def.t) {
    case 'launcher': return new Launcher(def);
    case 'beam': return new Beam(def);
    case 'popper': return new Popper(def);
    case 'chomper': return new Chomper(def);
    case 'pendulum': return new Pendulum(def);
    case 'saw': return new Saw(def);
    case 'ram': return new Ram(def);
    case 'drop': return new Dropper(def);
    case 'boulders': return new Boulders(def);
    case 'critter': return new Critter(def);
  }
}
export { Beam, Boulders, Chomper, Critter, Dropper, Launcher, Pendulum, Popper, Ram, Saw };
export type { LossReason, Noise, Trap } from './base';
