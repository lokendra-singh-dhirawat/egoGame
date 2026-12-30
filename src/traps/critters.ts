import type { CritterDef, CritterKind } from '../levels/types';
import { DT } from '../physics/constants';
import type { Pt } from '../utils/geometry';
import { AWAKE, gapTo, Trap, type LossReason, type Noise, type TrapWorld } from './base';

const VOICE: Record<CritterKind, Noise> = { bee: 'buzz', wasp: 'buzz', swarm: 'buzz', fly: 'buzz', beetle: 'rustle', bat: 'squeak', snake: 'hiss', frog: 'croak', hawk: 'squeak', grumblin: 'growl', ghost: 'growl' };
const STINGS = new Set<CritterKind>(['bee', 'wasp', 'swarm', 'fly']);
const TAU = Math.PI * 2;

/** Every creature: one body, with a choice of brains. */
export class Critter extends Trap<CritterDef> {
  at: Pt;
  /** -1 faces left, 1 faces right. */
  facing: 1 | -1 = 1;
  mood: 'calm' | 'alert' | 'attack' = 'calm';
  /** How far through a hop, lunge or dive it is, from 0 to 1. */
  k = 0;
  private clock = 0;
  private walk: number;
  private way = 1;
  private vx = 0;
  private vy = 0;
  private aim: Pt | null = null;

  constructor(def: CritterDef) { super(def); this.at = { x: def.x, y: def.y }; this.walk = def.phase; }

  reset(): void {
    this.at = this.def.brain === 'patrol' || this.def.brain === 'hop' ? this.at : { x: this.def.x, y: this.def.y };
    this.mood = 'calm'; this.k = 0; this.clock = 0; this.vx = this.vy = 0; this.aim = null;
  }

  update(w: TrapWorld): void {
    const { at, def: d } = this, x = at.x;
    if (gapTo(w, d.x + d.dx / 2, d.y + d.dy / 2) > AWAKE + Math.abs(d.dx) + Math.abs(d.dy)) return;
    this[d.brain](w);
    if (Math.abs(this.at.x - x) > 0.05 && d.brain !== 'strike') this.facing = this.at.x > x ? 1 : -1;
    if (gapTo(w, this.at.x, this.at.y) < w.reach + d.r) w.kill(this.reason);
  }

  private get reason(): LossReason { return STINGS.has(this.def.kind) ? 'stung' : 'bitten'; }
  private get home(): Pt { const d = this.def, k = 0.5 - 0.5 * Math.cos(TAU * this.walk); return { x: d.x + d.dx * k, y: d.y + d.dy * k }; }
  private alert(w: TrapWorld): void { this.mood = 'alert'; this.clock = 0; w.noise(VOICE[this.def.kind], this.at.x, this.at.y); }

  /** Moves along its beat, turning back at a drawn line. */
  private stroll(w: TrapWorld): Pt {
    const before = this.walk;
    if (this.def.period) this.walk += (this.way * DT) / this.def.period;
    if (w.shields.inkAt(this.home, this.def.r * 0.7) && !w.shields.inkAt(this.at, this.def.r * 0.7)) { this.walk = before; this.way = -this.way; }
    return this.home;
  }

  private patrol(w: TrapWorld): void { this.at = this.stroll(w); }

  private chase(w: TrapWorld): void {
    const d = this.def, home = this.stroll(w), far = Math.hypot(w.egg.x - home.x, w.egg.y - home.y);
    this.clock += DT;
    if (this.mood === 'calm' && far < d.range && !w.haven) this.alert(w);
    if (this.mood === 'alert' && this.clock > 0.45) this.mood = 'attack';
    if (this.mood !== 'calm' && (far > d.range * 1.35 || w.haven)) this.mood = 'calm';
    if (this.mood === 'alert') return;
    const goal = this.mood === 'attack' ? w.egg : home, dx = goal.x - this.at.x, dy = goal.y - this.at.y, gap = Math.hypot(dx, dy) || 1;
    const top = this.mood === 'attack' ? d.speed : d.speed * 0.8, want = Math.min(top, gap * 4), k = Math.min(1, DT * 4);
    this.vx += ((dx / gap) * want - this.vx) * k; this.vy += ((dy / gap) * want - this.vy) * k;
    const to = { x: this.at.x + this.vx * DT, y: this.at.y + this.vy * DT };
    if ((w.shields.inkAt(to, d.r * 0.8) && !w.shields.inkAt(this.at, d.r * 0.6)) || w.shields.cast(this.at, to).t <= 1) { this.vx *= -0.6; this.vy *= -0.6; return; }
    this.at = to;
  }

  /** Dives through the spot where the egg was seen, then returns to its perch. */
  private swoop(w: TrapWorld): void {
    const d = this.def;
    this.clock += DT;
    if (this.mood === 'calm') {
      this.at = { x: d.x, y: d.y };
      if (this.clock > 1.4 && !w.haven && Math.abs(w.egg.x - d.x) < d.range && w.egg.y > d.y && w.egg.y < d.y + 700) { this.alert(w); this.aim = { x: w.egg.x + w.egg.vx * 0.3, y: w.egg.y }; }
    } else if (this.mood === 'alert') {
      if (this.clock > 0.5) { this.mood = 'attack'; this.k = 0; }
    } else {
      const aim = this.aim!, over = { x: aim.x * 2 - d.x, y: d.y };
      this.k += DT / (Math.max(1.1, (Math.hypot(aim.x - d.x, aim.y - d.y) * 2.6) / d.speed));
      const u = Math.min(1, this.k / 0.62), back = Math.max(0, (this.k - 0.62) / 0.38);
      const dive = { x: d.x + (over.x - d.x) * u, y: d.y + (aim.y - d.y) * Math.sin(Math.PI * u) };
      const to = back ? { x: over.x + (d.x - over.x) * back, y: d.y - Math.sin(Math.PI * back) * 30 } : dive;
      if (!back && w.shields.inkAt(to, d.r * 0.7)) { this.k = 0.62 + 0.38 * (1 - u); w.noise('block', to.x, to.y); }
      this.at = to;
      if (this.k >= 1) { this.mood = 'calm'; this.clock = 0; this.k = 0; }
    }
  }

  private hop(w: TrapWorld): void {
    const d = this.def, span = d.period / 2, was = this.k, u = (((w.time / span + d.phase) % 2) + 2) % 2;
    const there = u < 1, v = there ? u : u - 1, k = Math.max(0, (v - 0.55) / 0.45);
    this.k = k;
    this.mood = k > 0 ? 'attack' : v > 0.35 ? 'alert' : 'calm';
    if (was === 0 && k > 0 && gapTo(w, d.x, d.y) < 800) w.noise(VOICE[d.kind], d.x, d.y);
    this.at = { x: there ? d.x + d.dx * k : d.x + d.dx * (1 - k), y: d.y - d.dy * 4 * k * (1 - k) };
  }

  private strike(w: TrapWorld): void {
    const d = this.def, near = Math.hypot(w.egg.x - d.x, w.egg.y - d.y);
    this.clock += DT;
    this.facing = d.dx < 0 ? -1 : 1;
    if (this.mood === 'calm') { if (near < d.range && !w.haven && this.clock > 0.9) this.alert(w); }
    else if (this.mood === 'alert') { if (this.clock > 0.55) { this.mood = 'attack'; this.clock = 0; } }
    else if (this.clock > 0.75) { this.mood = 'calm'; this.clock = 0; }
    const t = this.mood === 'attack' ? this.clock : 1, k = t < 0.12 ? t / 0.12 : t < 0.35 ? 1 : Math.max(0, 1 - (t - 0.35) / 0.4);
    const to = { x: d.x + d.dx * k, y: d.y + d.dy * k };
    // A shield close enough to the burrow stops the lunge short.
    if (k > this.k && w.shields.inkAt(to, d.r * 0.6)) { this.mood = 'calm'; this.clock = 0; return; }
    this.k = k; this.at = to;
  }

  private pace(w: TrapWorld): void {
    const d = this.def, a = Math.min(d.x, d.x + d.dx), b = Math.max(d.x, d.x + d.dx);
    const sees = !w.haven && w.egg.x > a - 60 && w.egg.x < b + 60 && Math.abs(w.egg.y - d.y) < 130;
    this.clock += DT;
    if (this.mood === 'calm' && sees) this.alert(w);
    if (this.mood === 'alert' && this.clock > 0.5) this.mood = 'attack';
    if (!sees && this.mood !== 'calm') this.mood = 'calm';
    if (this.mood === 'alert') { this.vx = 0; return; }
    const goal = this.mood === 'attack' ? Math.max(a, Math.min(b, w.egg.x)) : d.x, gap = goal - this.at.x;
    const want = Math.sign(gap) * Math.min(this.mood === 'attack' ? d.speed : d.speed * 0.5, Math.abs(gap) * 5);
    this.vx += (want - this.vx) * Math.min(1, DT * 3.5);
    const to = { x: this.at.x + this.vx * DT, y: d.y };
    if (w.shields.inkAt(to, d.r * 0.8)) { this.vx = 0; return; }
    this.at = to;
  }
}
