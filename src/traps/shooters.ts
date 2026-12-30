import type { BeamDef, LauncherDef } from '../levels/types';
import { DT } from '../physics/constants';
import { cycle, slideAt } from '../physics/motion';
import { distToSegment, rad, type Pt } from '../utils/geometry';
import { AWAKE, gapTo, Trap, type LossReason, type TrapWorld } from './base';

export interface Shot { x: number; y: number; vx: number; vy: number; age: number; stuck: number }
const NOTICE = 0.6;
const SIZE = { arrow: 4, seed: 9, lava: 13 };
const REASON: Record<LauncherDef['shot'], LossReason> = { arrow: 'arrow', seed: 'thorns', lava: 'lava' };

export class Launcher extends Trap<LauncherDef> {
  shots: Shot[] = [];
  /** Rises from 0 to 1 just before it fires. */
  warn = 0;
  at: Pt;
  private next: number;
  private seen = -1;

  constructor(def: LauncherDef) { super(def); this.at = { x: def.x, y: def.y }; this.next = def.first; }
  reset(): void { this.shots = []; this.seen = -1; this.warn = 0; }

  update(w: TrapWorld): void {
    const d = this.def;
    this.at = slideAt({ ...d, phase: 0 }, w.time);
    this.fly(w);
    this.warn = 0;
    const far = gapTo(w, this.at.x, this.at.y);
    if (d.near) {
      if (this.seen < 0 && far < d.near && w.time > this.next) { this.seen = w.time; w.noise('warn', this.at.x, this.at.y); }
      if (this.seen < 0) return;
      this.warn = Math.min(1, (w.time - this.seen) / NOTICE);
      if (this.warn >= 1) { this.fire(w); this.seen = -1; this.next = w.time + d.every; }
      return;
    }
    if (w.time >= this.next) { if (far < AWAKE) this.fire(w); this.next += d.every; }
    this.warn = Math.max(0, 1 - (this.next - w.time) / NOTICE);
  }

  private fire(w: TrapWorld): void {
    const d = this.def;
    for (let i = 0; i < d.volley; i++) {
      const a = rad(d.angle + (i - (d.volley - 1) / 2) * d.spread), vx = Math.cos(a) * d.speed, vy = Math.sin(a) * d.speed;
      // Later arrows of a volley start further back, hidden inside the launcher.
      this.shots.push({ x: this.at.x, y: this.at.y, vx, vy, age: -i * d.gap, stuck: 0 });
    }
    w.noise(d.shot === 'arrow' ? 'arrow' : d.shot === 'seed' ? 'seed' : 'flame', this.at.x, this.at.y);
  }

  private fly(w: TrapWorld): void {
    if (!this.shots.length) return;
    const d = this.def, size = SIZE[d.shot];
    for (const s of this.shots) {
      s.age += DT;
      if (s.stuck) { s.stuck += DT; continue; }
      if (s.age < 0) continue;
      s.vy += d.gravity * DT;
      const to = { x: s.x + s.vx * DT, y: s.y + s.vy * DT };
      if (distToSegment(w.egg, s, to) < w.reach + size) { w.kill(REASON[d.shot]); s.stuck = 9; continue; }
      // The first moments are spent leaving the wall it is mounted on.
      const hit = s.age > 0.07 ? w.shields.cast(s, to) : null;
      if (hit && hit.t <= 1) { s.x += (to.x - s.x) * hit.t; s.y += (to.y - s.y) * hit.t; s.stuck = DT; w.noise(hit.ink ? 'block' : d.shot === 'arrow' ? 'clank' : 'burst', s.x, s.y); continue; }
      s.x = to.x; s.y = to.y;
    }
    this.shots = this.shots.filter((s) => s.age < 6 && s.stuck < (d.shot === 'arrow' ? 1.2 : 0.02));
  }
}

export class Beam extends Trap<BeamDef> {
  on = false;
  warn = 0;
  /** Where the beam ends, given whatever is in its way. */
  end: Pt;
  dir = 0;
  private measured = -1;

  constructor(def: BeamDef) { super(def); this.end = { x: def.x, y: def.y }; }

  update(w: TrapWorld): void {
    const d = this.def, was = this.on, c = cycle(d.on, d.off, d.delay, w.time);
    this.on = c.on; this.warn = c.warn;
    const far = gapTo(w, d.x, d.y);
    if (far > AWAKE + d.len) return;
    if (this.on && !was && far < 1200) w.noise(d.style === 'laser' ? 'laser' : 'zap', d.x, d.y);
    if (d.spin || this.measured !== w.shields.version) {
      this.measured = w.shields.version;
      this.dir = rad(d.angle + d.spin * w.time);
      const cos = Math.cos(this.dir), sin = Math.sin(this.dir), to = { x: d.x + cos * d.len, y: d.y + sin * d.len };
      const from = { x: d.x + cos * 16, y: d.y + sin * 16 }, t = Math.min(1, w.shields.cast(from, to).t);
      this.end = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    }
    if (this.on && distToSegment(w.egg, d, this.end) < w.reach + (d.style === 'laser' ? 3 : 10)) w.kill(d.style === 'laser' ? 'laser' : 'shock');
  }
}
