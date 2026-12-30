import Matter from 'matter-js';
import type { Door, Level, Mover } from '../levels/types';
import { Boulders, makeTrap, Ram, type LossReason, type Noise, type Trap } from '../traps';
import type { TrapWorld } from '../traps/base';
import { boxOf, clamp, dist, distToPoly, inBox, rectPoly, simplify, type Box, type Pt } from '../utils/geometry';
import { deepClone, share } from './clone';
import {
  BREAK_SPEED, COIN_REACH, CRACK_SPEED, DRIVE, DT, EGG_R, GEM_REACH, GRAVITY, INK_WIDTH, MAX_SPEED, NEST_W,
  SETTLE_TIME, STEP_HZ, STEP_MS, SURFACES, type SurfaceName,
} from './constants';
import { findAnchored, Shields } from './ink';
import { cycle, slideAt } from './motion';

const { Bodies, Body, Composite, Engine, Vertices } = Matter;

export type { LossReason } from '../traps';
/** Things the renderer should show or sound. */
export type Happening =
  | { kind: 'noise'; what: Noise; x: number; y: number }
  | { kind: 'coin' | 'gem' | 'bottle' | 'key' | 'checkpoint' | 'hop' | 'spring' | 'splash' | 'crumble' | 'crate' | 'plate' | 'door'; x: number; y: number };
export interface Impact { x: number; y: number; nx: number; ny: number; speed: number; harm: number; surface: SurfaceName }
export interface Controls { move: -1 | 0 | 1; hop: boolean }

/** The nest's solid pieces: a floor with a low rim that the egg can roll over from either side. */
export function nestParts(n: Pt): Pt[][] {
  const w = NEST_W / 2;
  return [
    [{ x: n.x - w + 22, y: n.y - 8 }, { x: n.x + w - 22, y: n.y - 8 }, { x: n.x + w - 22, y: n.y + 2 }, { x: n.x - w + 22, y: n.y + 2 }],
    [{ x: n.x - w - 22, y: n.y + 2 }, { x: n.x - w + 8, y: n.y - 20 }, { x: n.x - w + 24, y: n.y - 8 }, { x: n.x - w + 24, y: n.y + 2 }],
    [{ x: n.x + w - 24, y: n.y - 8 }, { x: n.x + w - 8, y: n.y - 20 }, { x: n.x + w + 22, y: n.y + 2 }, { x: n.x + w - 24, y: n.y + 2 }],
  ];
}

/** Matter gives velocities per 1/60 s. */
const vel = (b: Matter.Body): Pt => { const v = Body.getVelocity(b); return { x: v.x * 60, y: v.y * 60 }; };
const setVel = (b: Matter.Body, x: number, y: number) => Body.setVelocity(b, { x: x / 60, y: y / 60 });
const towards = (from: number, to: number, by: number) => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));

const fixedBodies = new WeakMap<Level, Matter.Body[]>();

/**
 * One attempt at a level: fixed time step, no rendering and no randomness, so the same
 * input always gives the same journey, in the browser or in a test.
 */
export class Simulation {
  readonly egg: Matter.Body;
  readonly traps: Trap[];
  readonly movers: { def: Mover; body: Matter.Body }[];
  readonly doors: { def: Door; body: Matter.Body; open: number; until: number }[];
  readonly crumbles: { body: Matter.Body; touched: number; gone: boolean }[];
  readonly crates: { body: Matter.Body; gone: boolean }[];
  readonly plates: { down: boolean }[];
  readonly keys: boolean[];
  readonly coins: boolean[];
  readonly gems: boolean[];
  readonly bottles: boolean[];
  /** Number of the last checkpoint reached, or -1. */
  checkpoint = -1;

  /** Set by the player before each step. */
  controls: Controls = { move: 0, hop: false };
  time = 0;
  status: 'running' | 'won' | 'lost' = 'running';
  reason: LossReason | null = null;
  /** 0 is a perfect shell, 1 is a broken one. */
  damage = 0;
  deaths = 0;
  grounded = false;
  afloat = false;
  /** Seconds spent in poison gas; the egg faints at 1. */
  fumes = 0;
  /** What the egg is standing on. */
  footing: SurfaceName | null = null;
  /** Filled as things happen; the renderer empties them. */
  impacts: Impact[] = [];
  happenings: Happening[] = [];
  /** Extra reach given to every danger. The level checker uses it, so that its routes leave room to spare. */
  margin = 0;

  private engine = Engine.create({ positionIterations: 8, velocityIterations: 6 });
  private readonly shields: Shields;
  private ink: { path: Pt[]; body: Matter.Body; held: boolean; origin: Pt }[] = [];
  private wet: Matter.Body | null = null;
  private wetPath: Pt[] | null = null;
  /** Points away from whatever the egg rests on. */
  normal: Pt = { x: 0, y: -1 };
  private support: Matter.Body | null = null;
  private airTime = 0;
  private touch = 1;
  private hopHeld = false;
  private wedged = 0;
  private settled = 0;
  private lastHit = -1;
  private readonly hazardBoxes: Box[];

  constructor(readonly level: Level, private readonly noDamage = false) {
    share(level);
    this.engine.gravity.y = 1;
    this.engine.gravity.scale = GRAVITY / 1e6;
    this.shields = new Shields(level);
    this.hazardBoxes = share(level.hazards.map((h) => boxOf(h.poly, EGG_R + 8)));

    let fixed = fixedBodies.get(level);
    if (!fixed) {
      fixed = [
        ...level.solids.flatMap((s) => s.parts.map((p) => this.fixed(p, s.mat))),
        ...nestParts(level.nest).map((p) => this.fixed(p, 'nest')),
        ...level.springs.map((s) => this.fixed(rectPoly(s.x, s.y - 7, s.w, 14), 'spring')),
        // Invisible walls at both ends of the map.
        this.fixed(rectPoly(-30, level.h / 2, 60, level.h * 3), 'ice'), this.fixed(rectPoly(level.w + 30, level.h / 2, 60, level.h * 3), 'ice'),
      ];
      fixedBodies.set(level, share(fixed));
    }
    this.add(...fixed);

    this.movers = level.movers.map((def) => ({ def, body: this.slab(slideAt(def, 0), def.w, def.h, def.mat) }));
    this.doors = level.doors.map((def) => ({ def, body: this.slab(def, def.w, def.h, 'door'), open: 0, until: -1 }));
    this.crumbles = level.crumbles.map((c) => ({ body: this.slab(c, c.w, c.h, 'crumble'), touched: -1, gone: false }));
    this.crates = level.crates.map((c) => ({ body: this.slab(c, c.w, c.h, 'crate'), gone: false }));
    this.plates = level.plates.map(() => ({ down: false }));
    this.keys = level.keys.map(() => false);
    this.coins = level.coins.map(() => false);
    this.gems = level.gems.map(() => false);
    this.bottles = level.bottles.map(() => false);
    this.traps = level.traps.map(makeTrap);
    this.rams = this.traps.flatMap((trap) => (trap instanceof Ram ? [{ trap, body: this.slab(trap.at, trap.def.w, trap.def.h, 'machine') }] : []));
    this.add(...[...this.movers, ...this.doors, ...this.crumbles, ...this.crates, ...this.rams].map((x) => x.body));

    // Friction is left to `drive`, which knows about grip, slopes and moving platforms.
    this.egg = Bodies.circle(level.egg.x, level.egg.y, EGG_R, { label: 'egg', density: 0.001, friction: 0, frictionStatic: 0, frictionAir: 0.0008, restitution: 0, slop: 0.03 });
    this.add(this.egg);
  }
  private readonly rams: { trap: Ram; body: Matter.Body }[];

  /** An independent copy that carries on from this moment. */
  clone(): Simulation { return deepClone(this); }

  // ---------------------------------------------------------------- ink

  /** Loose lines, with where their bodies were when drawn. */
  get loose(): { path: Pt[]; body: Matter.Body; origin: Pt }[] { return this.ink.filter((l) => !l.held); }

  /** The point of a line, as it was drawn, that is now at `p`. The same point, unless the line has fallen. */
  asDrawn(path: Pt[], p: Pt): Pt {
    const l = this.ink.find((i) => i.path === path);
    if (!l || l.held) return p;
    const x = p.x - l.body.position.x, y = p.y - l.body.position.y, c = Math.cos(l.body.angle), s = Math.sin(l.body.angle);
    return { x: l.origin.x + x * c + y * s, y: l.origin.y - x * s + y * c };
  }

  /** Brings the world's lines into step with the player's drawing. */
  setInk(strokes: Pt[][]): void {
    this.setWet(null);
    const held = findAnchored(this.level, strokes), old = this.ink;
    this.ink = strokes.map((path, i) => {
      const had = old.find((l) => l.path === path);
      // A line that has already come loose stays where it fell.
      if (had && (!had.held || held[i])) return had;
      if (had) Composite.remove(this.engine.world, had.body);
      share(path);
      const body = this.strokeBody(path, held[i]);
      if (held[i]) share(body);
      this.add(body);
      return { path, body, held: held[i], origin: { ...body.position } };
    });
    for (const l of old) if (!strokes.includes(l.path)) Composite.remove(this.engine.world, l.body);
    this.shields.setLines(this.ink.filter((l) => l.held).map((l) => l.path));
  }

  /** The line still under the player's finger. It already bears weight, provided it is glued to something. */
  setWet(path: Pt[] | null): void {
    if (this.wet) { Composite.remove(this.engine.world, this.wet); this.wet = null; }
    const good = path && path.length > 1 && findAnchored(this.level, [...this.ink.filter((l) => l.held).map((l) => l.path), path]).at(-1);
    if (!good) { if (this.wetPath) { this.wetPath = null; this.shields.setLines(this.ink.filter((l) => l.held).map((l) => l.path)); } return; }
    this.wetPath = path.slice();
    this.add(this.wet = this.strokeBody(this.wetPath, true));
    this.shields.setLines([...this.ink.filter((l) => l.held).map((l) => l.path), this.wetPath]);
  }

  // ---------------------------------------------------------------- a step

  get velocity(): Pt { return vel(this.egg); }
  get speed(): number { const v = this.velocity; return Math.hypot(v.x, v.y); }

  step(): void {
    if (this.status !== 'running') return;
    this.time += DT;
    const { egg, level } = this, p = egg.position;

    for (const { def, body } of this.movers) this.place(body, slideAt(def, this.time));
    this.runDoors();
    this.runTraps();
    if (this.status !== 'running') return;
    this.runZones();
    this.float();
    this.drive();

    const before = vel(egg), rolling = new Map(this.traps.flatMap((t) => (t instanceof Boulders ? t.live.map((b) => [b.body, vel(b.body)] as const) : [])));
    Engine.update(this.engine, STEP_MS);
    this.feelContacts(before, rolling);
    for (const b of [egg, ...this.loose.map((l) => l.body)]) this.limitSpeed(b);
    if (this.status !== 'running') return;

    this.runFragile();
    this.runSprings();
    this.collect();
    const r = EGG_R - 7 + this.margin;
    level.hazards.forEach((h, i) => { if (this.status === 'running' && inBox(p, this.hazardBoxes[i]) && distToPoly(p, h.poly) < r) this.lose(h.kind); });
    if (p.y > level.h + 90) this.lose('lost');
    if (this.status === 'running') this.judgeNest();
  }

  /** Picks the egg up after a loss and puts it back at the last checkpoint. Drawn lines and finds are kept. */
  respawn(): void {
    const c = this.level.checkpoints[this.checkpoint], at = c ? { x: c.x, y: c.y - EGG_R - 2 } : this.level.egg;
    this.status = 'running'; this.reason = null; this.damage = 0; this.fumes = 0; this.wedged = this.settled = 0; this.deaths++;
    Body.setPosition(this.egg, { ...at }); Body.setVelocity(this.egg, { x: 0, y: 0 }); Body.setAngularVelocity(this.egg, 0); Body.setAngle(this.egg, 0);
    this.grounded = false; this.support = null; this.touch = 1;
    for (const t of this.traps) t.reset();
    this.swapBoulders();
    for (const c2 of this.crumbles) if (c2.gone) { this.add(c2.body); c2.gone = false; c2.touched = -1; } else c2.touched = -1;
  }

  private lose(reason: LossReason): void {
    if (this.status !== 'running') return;
    this.status = 'lost';
    this.reason = reason;
  }

  // ---------------------------------------------------------------- the egg under the player's control

  private drive(): void {
    const { move, hop } = this.controls, v = vel(this.egg), ground = this.grounded && this.support;
    if (ground) {
      const m = SURFACES[this.footing!], base = vel(this.support!), n = this.normal, t = { x: -n.y, y: n.x };
      const along = (v.x - base.x) * t.x + (v.y - base.y) * t.y, top = DRIVE.top * m.pace;
      let want = along;
      if (!move) want = towards(along, 0, DRIVE.coast * m.grip * DT);
      else if (along * move < 0) want = towards(along, 0, DRIVE.turn * m.grip * DT);
      else if (Math.abs(along) < top) want = towards(along, move * top, DRIVE.push * m.grip * DT);
      else if (m.pace < 1) want = towards(along, move * top, DRIVE.turn * DT);
      const push = (want - along) / DT;
      this.push(this.egg, t.x * push, t.y * push);
      // Gravity's pull along the slope is held off while the brakes can manage it.
      if (!move && Math.abs(want) < 1) { const slide = GRAVITY * t.y; this.push(this.egg, t.x * -clamp(slide, -DRIVE.coast * m.grip, DRIVE.coast * m.grip), t.y * -clamp(slide, -DRIVE.coast * m.grip, DRIVE.coast * m.grip)); }
      // Torque: the shell turns with the ground passing under it, and slips where there is little grip.
      const spin = along / EGG_R / STEP_HZ, now = Body.getAngularVelocity(this.egg) / 2;
      Body.setAngularVelocity(this.egg, (now + (spin - now) * clamp(m.grip * 0.35, 0.05, 0.35)) * 2);
    } else if (move) {
      const top = DRIVE.top * (this.afloat ? 0.6 : 1);
      if (v.x * move < top) this.push(this.egg, move * (this.afloat ? DRIVE.swim : DRIVE.air), 0);
    }

    this.airTime = this.grounded ? 0 : this.airTime + DT;
    this.wedged = !this.grounded && !this.afloat && Math.abs(v.x) < 12 && Math.abs(v.y) < 12 ? this.wedged + DT : 0;
    if (hop && !this.hopHeld && (this.airTime < DRIVE.coyote || this.afloat || this.wedged > 0.4)) {
      const lift = DRIVE.hop * (this.footing === 'mud' && this.grounded ? 0.6 : this.afloat && !this.grounded ? 0.85 : 1), base = this.support && this.grounded ? vel(this.support).y : 0;
      setVel(this.egg, v.x, Math.min(v.y, base) * (this.grounded ? 0 : 0.3) + Math.min(0, base) - lift);
      this.airTime = this.touch = 1; this.grounded = false; this.support = null;
      this.tell('hop', this.egg.position);
      this.hopHeld = true;
    }
    if (!hop) this.hopHeld = false;
  }

  /** Works out what the egg is resting on, and how hard it has just hit things. */
  private feelContacts(before: Pt, rolling: Map<Matter.Body, Pt>): void {
    const { egg } = this, fresh = new Set(this.engine.pairs.collisionStart as Matter.Pair[]);
    let best = -0.3, worst: Impact | null = null;
    // Contact flickers as the shell rolls, so the ground is remembered for a few steps.
    if ((this.touch += DT) > 0.05) { this.grounded = false; this.support = null; }
    for (const pair of this.engine.pairs.list as Matter.Pair[]) {
      if (!pair.isActive) continue;
      const a = pair.bodyA.parent, b = pair.bodyB.parent;
      if (a !== egg && b !== egg) continue;
      const other = a === egg ? b : a, s = pair.collision.supports[0] ?? egg.position;
      let n = { x: pair.collision.normal.x, y: pair.collision.normal.y };
      if (n.x * (egg.position.x - s.x) + n.y * (egg.position.y - s.y) < 0) n = { x: -n.x, y: -n.y };
      if (n.y < best) { best = n.y; this.normal = n; this.support = other; this.footing = other.label as SurfaceName; this.grounded = true; this.touch = 0; }
      for (const [list, body] of [[this.crumbles, other]] as const) for (const c of list) if (c.body === body && c.touched < 0 && n.y < -0.3) { c.touched = this.time; this.tell('crumble', body.position); }
      if (!fresh.has(pair)) continue;
      // Boulders bounce too, so what counts is how they came in.
      const o = rolling.get(other) ?? vel(other), speed = Math.abs((before.x - o.x) * n.x + (before.y - o.y) * n.y), surface = other.label as SurfaceName;
      if (surface === 'crate' && speed > 230) this.smash(other);
      const harm = speed * (SURFACES[surface]?.hardness ?? 1);
      if (!worst || harm > worst.harm) worst = { x: s.x, y: s.y, nx: n.x, ny: n.y, speed, harm, surface };
    }
    if (!worst || worst.speed < 40) return;
    this.impacts.push(worst);
    if (worst.harm < CRACK_SPEED || this.time - this.lastHit < 0.1) return;
    this.lastHit = this.time;
    this.damage = clamp(this.damage + 0.15 + (0.85 * (worst.harm - CRACK_SPEED)) / (BREAK_SPEED - CRACK_SPEED), 0, 1);
    if (this.damage >= 1) this.lose('broken');
    else if (this.noDamage) this.lose('cracked');
  }

  private smash(body: Matter.Body): void {
    const crate = this.crates.find((c) => c.body === body);
    if (!crate || crate.gone) return;
    crate.gone = true;
    Composite.remove(this.engine.world, body);
    this.tell('crate', body.position);
  }

  // ---------------------------------------------------------------- the world

  private runTraps(): void {
    const p = this.egg.position, v = vel(this.egg);
    const base = this.level.checkpoints[this.checkpoint] ?? { x: this.level.egg.x, y: this.level.egg.y + EGG_R };
    const w: TrapWorld = {
      haven: Math.abs(p.x - base.x) < 80 && Math.abs(p.y + EGG_R - base.y) < 60,
      time: this.time, egg: { x: p.x, y: p.y, vx: v.x, vy: v.y }, reach: EGG_R - 5 + this.margin, shields: this.shields,
      kill: (r) => this.lose(r), noise: (what, x, y) => this.happenings.push({ kind: 'noise', what, x, y }),
    };
    for (const t of this.traps) t.update(w);
    for (const { trap, body } of this.rams) this.place(body, trap.at);
    this.swapBoulders();
    for (const t of this.traps) if (t instanceof Boulders) for (const b of t.live) for (const c of this.crates) if (!c.gone && dist(b.body.position, c.body.position) < t.def.r + 40) this.smash(c.body);
  }

  private swapBoulders(): void {
    for (const t of this.traps) if (t instanceof Boulders) { this.add(...t.entering.splice(0)); for (const b of t.leaving.splice(0)) Composite.remove(this.engine.world, b); }
  }

  private runDoors(): void {
    const p = this.egg.position;
    this.level.plates.forEach((plate, i) => {
      const down = Math.abs(p.x - plate.x) < 46 && p.y > plate.y - 60 && p.y < plate.y + 10;
      if (down && !this.plates[i].down) this.tell('plate', plate);
      this.plates[i].down = down;
      if (down) for (const d of this.doors) if (d.def.by === 'plate' && d.def.link === plate.link) d.until = this.time + d.def.hold;
    });
    this.level.keys.forEach((k, i) => {
      if (this.keys[i] || dist(p, k) > GEM_REACH) return;
      this.keys[i] = true;
      this.tell('key', k);
      for (const d of this.doors) if (d.def.by === 'key' && d.def.link === k.link) d.until = Infinity;
    });
    for (const d of this.doors) {
      const open = d.def.by === 'clock' ? cycle(d.def.on, d.def.off, d.def.delay, this.time).on : this.time < d.until, was = d.open;
      d.open = clamp(d.open + (open ? DT : -DT) / 0.5, 0, 1);
      if (was === 0 && d.open > 0 && dist(p, d.def) < 1200) this.tell('door', d.def);
      this.place(d.body, { x: d.def.x, y: d.def.y + d.def.dy * d.open });
    }
  }

  private runZones(): void {
    const p = this.egg.position, v = vel(this.egg);
    let gas = false;
    for (const z of this.level.zones) {
      if (!cycle(z.on, z.off, z.delay, this.time).on) continue;
      const within = (q: Pt) => q.x > z.x && q.x < z.x + z.w && q.y > z.y && q.y < z.y + z.h;
      if (z.look === 'poison') { if (within(p)) gas = true; continue; }
      const blow = (b: Matter.Body, u: Pt) => {
        // Eases off as things reach the speed of the wind.
        const k = (a: number, s: number) => (a ? a * clamp((z.cap - s * Math.sign(a)) / 120, 0, 1) : 0);
        this.push(b, k(z.ax, u.x), k(z.ay, u.y));
      };
      if (within(p)) blow(this.egg, v);
      for (const l of this.loose) if (within(l.body.position)) blow(l.body, vel(l.body));
    }
    this.fumes = clamp(this.fumes + (gas ? DT / 1.3 : -DT / 2), 0, 1);
    if (this.fumes >= 1) this.lose('poison');
  }

  /** Water holds things up and carries them along; lava ends the trip. */
  private float(): void {
    const was = this.afloat;
    this.afloat = false;
    const each = (body: Matter.Body, low: number, tall: number, rests: number) => {
      const p = body.position;
      for (const pool of this.level.pools) {
        const deep = p.y + low - pool.y;
        if (deep <= 0 || p.x < pool.x1 || p.x > pool.x2 || p.y > pool.bottom + 30) continue;
        if (pool.liquid === 'lava') { if (body === this.egg && deep > 6 - this.margin) this.lose('lava'); continue; }
        const v = vel(body), k = clamp(deep / tall, 0, 1), drag = 5 * Math.sqrt(k);
        this.push(body, (pool.flow - v.x * (body === this.egg && this.controls.move ? 0.35 : 1)) * drag * 0.6, -Math.min(2.4, k / rests) * GRAVITY - v.y * drag);
        if (body === this.egg) this.afloat = true;
      }
    };
    each(this.egg, EGG_R, EGG_R * 2, 0.5);
    for (const l of this.loose) each(l.body, 6, 12, 0.6);
    if (this.afloat && !was && vel(this.egg).y > 120) this.tell('splash', this.egg.position);
  }

  private runFragile(): void {
    for (const c of this.crumbles) {
      if (c.touched < 0) continue;
      const t = this.time - c.touched;
      if (!c.gone && t > 0.6) { c.gone = true; Composite.remove(this.engine.world, c.body); }
      else if (c.gone && t > 4 && distToPoly(this.egg.position, c.body.vertices) > EGG_R + 4) { c.gone = false; c.touched = -1; this.add(c.body); }
    }
  }

  private runSprings(): void {
    const p = this.egg.position;
    for (const s of this.level.springs) {
      if (Math.abs(p.x - s.x) > s.w / 2 + 8 || p.y > s.y || p.y < s.y - 14 - EGG_R - 5) continue;
      const v = vel(this.egg);
      if (v.y < -80) continue;
      setVel(this.egg, s.vx ?? v.x, -s.vy);
      this.grounded = false; this.support = null; this.airTime = this.touch = 1;
      this.tell('spring', { x: s.x, y: s.y - 14 });
    }
  }

  private collect(): void {
    const p = this.egg.position, { level } = this;
    const pick = (list: Pt[], got: boolean[], reach: number, kind: 'coin' | 'gem' | 'bottle') => {
      for (let i = 0; i < list.length; i++) if (!got[i] && Math.abs(list[i].x - p.x) < reach && dist(list[i], p) < reach) { got[i] = true; this.tell(kind, list[i]); }
    };
    pick(level.coins, this.coins, COIN_REACH, 'coin');
    pick(level.gems, this.gems, GEM_REACH, 'gem');
    pick(level.bottles, this.bottles, GEM_REACH, 'bottle');
    level.checkpoints.forEach((c, i) => {
      if (i > this.checkpoint && Math.abs(p.x - c.x) < 40 && p.y > c.y - 130 && p.y < c.y) { this.checkpoint = i; this.damage = this.noDamage ? this.damage : 0; this.tell('checkpoint', c); }
    });
  }

  private judgeNest(): void {
    const p = this.egg.position, { nest } = this.level;
    const inside = Math.abs(p.x - nest.x) < NEST_W / 2 - 16 && p.y > nest.y - 66 && p.y < nest.y;
    if (inside) { const v = vel(this.egg); setVel(this.egg, v.x * 0.9 + (nest.x - p.x) * 0.25, v.y); }
    this.settled = inside && this.speed < 110 ? this.settled + DT : 0;
    if (this.settled >= SETTLE_TIME) this.status = 'won';
  }

  // ---------------------------------------------------------------- odds and ends

  private tell(kind: Exclude<Happening['kind'], 'noise'>, p: Pt): void { this.happenings.push({ kind, x: p.x, y: p.y }); }
  private add(...bodies: Matter.Body[]): void { for (const b of bodies) Composite.add(this.engine.world, b); }
  private push(body: Matter.Body, ax: number, ay: number): void { body.force.x += (body.mass * ax) / 1e6; body.force.y += (body.mass * ay) / 1e6; }
  private place(body: Matter.Body, p: Pt): void {
    // Matter never updates this on static bodies, and would report half their real speed.
    (body as Matter.Body & { deltaTime: number }).deltaTime = STEP_MS;
    // The third argument carries the platform's velocity over to whatever rides on it.
    (Body.setPosition as (b: Matter.Body, p: Pt, updateVelocity?: boolean) => void)(body, { x: p.x, y: p.y }, true);
  }
  private options(surface: SurfaceName): Matter.IChamferableBodyDefinition { return { label: surface, friction: 0.5, restitution: SURFACES[surface].restitution, slop: 0.03 }; }
  private slab(p: Pt, w: number, h: number, surface: SurfaceName): Matter.Body { return Bodies.rectangle(p.x, p.y, w, h, { ...this.options(surface), isStatic: true }); }
  private fixed(poly: Pt[], surface: SurfaceName): Matter.Body {
    const c = Vertices.centre(poly as Matter.Vector[]);
    return Bodies.fromVertices(c.x, c.y, [poly.map((p) => ({ x: p.x, y: p.y })) as Matter.Vector[]], { ...this.options(surface), isStatic: true });
  }

  /** Converts a drawn path into one rigid body: a bar for each segment, a disc at each joint. */
  private strokeBody(stroke: Pt[], held: boolean): Matter.Body {
    const path = simplify(stroke, 0.8), opts = { ...this.options('ink'), isStatic: held };
    const parts: Matter.Body[] = path.map((p) => Bodies.polygon(p.x, p.y, 12, INK_WIDTH / 2, opts));
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], len = dist(a, b);
      if (len >= 0.5) parts.push(Bodies.rectangle((a.x + b.x) / 2, (a.y + b.y) / 2, len, INK_WIDTH, { ...opts, angle: Math.atan2(b.y - a.y, b.x - a.x) }));
    }
    return Body.create({ ...opts, parts });
  }

  private limitSpeed(body: Matter.Body): void {
    const v = vel(body), s = Math.hypot(v.x, v.y);
    if (s > MAX_SPEED) setVel(body, (v.x * MAX_SPEED) / s, (v.y * MAX_SPEED) / s);
  }
}
