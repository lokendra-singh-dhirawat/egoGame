import Matter from 'matter-js';
import type { BouldersDef, ChomperDef, DropDef, PendulumDef, PopperDef, RamDef, SawDef } from '../levels/types';
import { DT, EGG_R, GRAVITY } from '../physics/constants';
import { cycle, pendulumAngle, pendulumAt, ramAt, slideAt } from '../physics/motion';
import { distToSegment, rad, type Pt } from '../utils/geometry';
import { AWAKE, gapTo, Trap, type LossReason, type TrapWorld } from './base';

const POP_REASON: Record<PopperDef['style'], LossReason> = { thorn: 'thorns', spike: 'spikes', fire: 'burnt' };

/** Spikes, thorny shoots and flames that come and go. */
export class Popper extends Trap<PopperDef> {
  /** How far out it is, from 0 to 1. */
  k = 0;
  warn = 0;
  update(w: TrapWorld): void {
    const d = this.def, c = cycle(d.up, d.down, d.delay, w.time, 0.7), near = gapTo(w, d.x, d.y);
    if (c.on && this.k === 0 && near < 900) w.noise(d.style === 'fire' ? 'flame' : d.style === 'thorn' ? 'rustle' : 'clank', d.x, d.y);
    this.k = Math.max(0, Math.min(1, this.k + (c.on ? DT / 0.14 : -DT / 0.22)));
    this.warn = c.warn;
    if (this.k < 0.25 || near > d.h + 200) return;
    const a = rad(d.angle), tip = { x: d.x + Math.cos(a) * (d.h * this.k - d.w / 2), y: d.y + Math.sin(a) * (d.h * this.k - d.w / 2) };
    if (distToSegment(w.egg, d, tip) < w.reach + d.w / 2 - 4) w.kill(POP_REASON[d.style]);
  }
}

export class Chomper extends Trap<ChomperDef> {
  state: 'asleep' | 'waking' | 'open' = 'asleep';
  /** How wide the jaws are, from 0 to 1. */
  gape = 0;
  get head(): Pt { return { x: this.def.x, y: this.def.y + (this.def.flip ? this.def.h : -this.def.h) }; }
  update(w: TrapWorld): void {
    const d = this.def, c = cycle(d.open, d.shut, d.delay, w.time, 0.7), was = this.state;
    this.state = c.on ? 'open' : c.warn > 0 ? 'waking' : 'asleep';
    this.gape = Math.max(0, Math.min(1, this.gape + (c.on ? DT / 0.12 : -DT / 0.1)));
    const h = this.head, near = gapTo(w, h.x, h.y);
    if (was !== this.state && near < 700) { if (this.state === 'waking') w.noise('rustle', h.x, h.y); if (was === 'open') w.noise('chomp', h.x, h.y); }
    if (c.on && (near < w.reach + d.r || distToSegment(w.egg, d, h) < w.reach + 6)) w.kill('bitten');
  }
}

export class Pendulum extends Trap<PendulumDef> {
  at: Pt;
  angle = 0;
  constructor(def: PendulumDef) { super(def); this.at = pendulumAt(def, 0); }
  update(w: TrapWorld): void {
    this.at = pendulumAt(this.def, w.time);
    this.angle = pendulumAngle(this.def, w.time);
    if (gapTo(w, this.at.x, this.at.y) < w.reach + this.def.r) w.kill(this.def.style === 'vine' ? 'thorns' : 'smashed');
  }
}

export class Saw extends Trap<SawDef> {
  at: Pt;
  constructor(def: SawDef) { super(def); this.at = slideAt(def, 0); }
  update(w: TrapWorld): void {
    this.at = slideAt(this.def, w.time);
    if (gapTo(w, this.at.x, this.at.y) < w.reach + this.def.r) w.kill('sawn');
  }
}

/** Presses, falling ice blocks, stone feet and pistons. The simulation gives each a solid body and moves it. */
export class Ram extends Trap<RamDef> {
  at: ReturnType<typeof ramAt>;
  constructor(def: RamDef) { super(def); this.at = ramAt(def, 0); }
  update(w: TrapWorld): void {
    const d = this.def, was = this.at, now = this.at = ramAt(d, w.time);
    if (was.striking && !now.striking && gapTo(w, now.x, now.y) < 900) w.noise(d.style === 'piston' ? 'clank' : 'slam', now.x, now.y);
    if (!d.deadly || !now.striking) return;
    const down = d.dy > 0, face = now.y + (down ? d.h / 2 : -d.h / 2);
    if (Math.abs(w.egg.x - now.x) < d.w / 2 + w.reach * 0.45 && (down ? w.egg.y > face - 4 && w.egg.y - EGG_R < face + 3 : w.egg.y < face + 4 && w.egg.y + EGG_R > face - 3)) w.kill('crushed');
  }
}

/** Rocks, icicles and nuts that hang overhead until someone walks underneath. */
export class Dropper extends Trap<DropDef> {
  at: Pt;
  state: 'hanging' | 'shaking' | 'falling' | 'gone' = 'hanging';
  private since = 0;
  private vy = 0;
  constructor(def: DropDef) { super(def); this.at = { x: def.x, y: def.y }; }
  reset(): void { this.at = { x: this.def.x, y: this.def.y }; this.state = 'hanging'; this.since = this.vy = 0; }
  update(w: TrapWorld): void {
    const d = this.def;
    this.since += DT;
    if (this.state === 'hanging') {
      if (Math.abs(w.egg.x - d.x) < d.range && w.egg.y > d.y && w.egg.y < d.y + 900) { this.state = 'shaking'; this.since = 0; w.noise('rumble', d.x, d.y); }
    } else if (this.state === 'shaking') {
      if (this.since > 0.45) { this.state = 'falling'; this.vy = 0; }
    } else if (this.state === 'gone') {
      if (this.since > d.again) this.reset();
      return;
    }
    if (this.state !== 'falling') return;
    this.vy = Math.min(900, this.vy + GRAVITY * DT);
    const to = { x: d.x, y: this.at.y + this.vy * DT };
    if (gapTo(w, d.x, to.y) < w.reach + d.r * 0.85) { w.kill('rock'); return; }
    const foot = (p: Pt) => ({ x: p.x, y: p.y + d.r * 0.8 });
    if ((this.at.y > d.y + d.r && w.shields.cast(foot(this.at), foot(to)).t <= 1) || w.shields.inkAt(to, d.r * 0.7) || to.y > d.y + 2400) { this.state = 'gone'; this.since = 0; w.noise('burst', d.x, to.y); }
    this.at = to;
  }
}

/** Sends boulders rolling down a slope. The bodies live in the physics world. */
export class Boulders extends Trap<BouldersDef> {
  live: { body: Matter.Body; age: number }[] = [];
  /** Bodies the simulation has yet to put into, or take out of, the world. */
  entering: Matter.Body[] = [];
  leaving: Matter.Body[] = [];
  warn = 0;
  private next: number;
  constructor(def: BouldersDef) { super(def); this.next = def.first; }
  reset(): void { this.leaving.push(...this.live.map((b) => b.body)); this.live = []; }
  update(w: TrapWorld): void {
    const d = this.def;
    this.warn = Math.max(0, 1 - (this.next - w.time) / 0.8);
    if (w.time >= this.next) {
      this.next += d.every;
      if (gapTo(w, d.x, d.y) < AWAKE) {
        const body = Matter.Bodies.circle(d.x, d.y, d.r, { label: 'boulder', density: 0.0008, friction: 0.05, frictionAir: 0.004, restitution: 0.12, slop: 0.05, collisionFilter: { category: 2, mask: 1, group: 0 } });
        Matter.Body.setVelocity(body, { x: d.vx / 60, y: 0 });
        this.live.push({ body, age: 0 }); this.entering.push(body);
        w.noise('rumble', d.x, d.y);
      }
    }
    this.live = this.live.filter((b) => {
      b.age += DT;
      if (gapTo(w, b.body.position.x, b.body.position.y) < w.reach + d.r) w.kill('rock');
      if (b.age < d.life) return true;
      this.leaving.push(b.body);
      w.noise('burst', b.body.position.x, b.body.position.y);
      return false;
    });
  }
}
