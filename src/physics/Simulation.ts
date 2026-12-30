import Matter from 'matter-js';
import type { Basin, Faller, Key, Level, Mover, Swing, Tnt } from '../levels/types';
import { clamp, dist, distToPath, distToPoly, pointInPoly, rectPoly, simplify, type Pt } from '../utils/geometry';
import {
  BOMB_R, BREAK_SPEED, CRACK_SPEED, EGG_BOTTOM, EGG_HALF_W, EGG_TOP, FIELD_H, FIELD_W, GRAVITY, INK, INK_WIDTH,
  MATERIALS, MAX_SPEED, NEST_H, NEST_W, SETTLE_TIME, STEP_HZ, STEP_MS, STUCK_TIME, TIME_LIMIT,
  TNT_DEADLY, TNT_FUSE, TNT_REACH, TNT_SIZE,
  type Material, type MaterialName,
} from './constants';
import { findAnchored } from './ink';
import { geyserPower, moverAt, swingAt } from './motion';

const { Bodies, Body, Composite, Constraint, Engine, Events, Vertices } = Matter;

export type LossReason = 'broken' | 'spikes' | 'thorns' | 'water' | 'lava' | 'blast' | 'locked' | 'lost' | 'stuck' | 'cracked';
/** Things the renderer should show or sound. */
export type Happening = { kind: 'key'; key: Key } | { kind: 'boom'; x: number; y: number } | { kind: 'splash' | 'erupt' | 'splat'; x: number; y: number };
export type SurfaceName = MaterialName | 'ink' | 'nest' | 'faller' | 'boulder' | 'swing' | 'tnt' | 'bomb';
export interface Impact { x: number; y: number; nx: number; ny: number; speed: number; harm: number; surface: SurfaceName }

const NEST: Material = { friction: 0.9, restitution: 0, hardness: 0.25, sticky: false };
const SURFACES: Record<SurfaceName, Material> = {
  ...MATERIALS,
  ink: INK,
  nest: NEST,
  faller: { friction: 0.5, restitution: 0.1, hardness: 1.5, sticky: false },
  tnt: { friction: 0.5, restitution: 0.1, hardness: 0.8, sticky: false },
  bomb: { friction: 0.5, restitution: 0, hardness: 0, sticky: false },
  // Big rocks crush at a touch that a small one would get away with.
  boulder: { friction: 0.5, restitution: 0.05, hardness: 4, sticky: false },
  swing: { friction: 0.3, restitution: 0.1, hardness: 0.7, sticky: false },
};

export const EGG_SHAPE: Pt[] = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  return { x: Math.cos(a) * EGG_HALF_W, y: Math.sin(a) * (Math.sin(a) > 0 ? EGG_BOTTOM : EGG_TOP) };
});
/** Matter centres bodies on their centroid; the artwork is centred on the shape's origin. */
export const EGG_CENTROID: Pt = Vertices.centre(EGG_SHAPE as Matter.Vector[]);

/** The nest's solid pieces: a floor and two leaning sides. */
export function nestParts(n: Pt): Pt[][] {
  const w = NEST_W / 2;
  return [
    [{ x: n.x - w + 12, y: n.y - 12 }, { x: n.x + w - 12, y: n.y - 12 }, { x: n.x + w - 16, y: n.y }, { x: n.x - w + 16, y: n.y }],
    [{ x: n.x - w, y: n.y - NEST_H }, { x: n.x - w + 10, y: n.y - NEST_H }, { x: n.x - w + 32, y: n.y - 10 }, { x: n.x - w + 14, y: n.y }],
    [{ x: n.x + w, y: n.y - NEST_H }, { x: n.x + w - 14, y: n.y }, { x: n.x + w - 32, y: n.y - 10 }, { x: n.x + w - 10, y: n.y - NEST_H }],
  ];
}

/**
 * One attempt at a level: fixed time step, no rendering and no randomness, so the
 * same drawing always gives the same journey, in the browser or in a test.
 */
export class Simulation {
  readonly egg: Matter.Body;
  readonly movers: { def: Mover; body: Matter.Body }[] = [];
  readonly swings: { def: Swing; body: Matter.Body }[] = [];
  readonly fallers: { def: Faller; body: Matter.Body; dropped: boolean }[] = [];
  readonly seesaws: Matter.Body[] = [];
  readonly basins: { def: Basin; y: number }[];
  readonly keys: { def: Key; taken: boolean }[];
  readonly tnt: { def: Tnt; body: Matter.Body; litAt: number | null; gone: boolean }[] = [];
  /** Numbers of the level's solids that have been blown up. */
  readonly blown = new Set<number>();
  bombs: Matter.Body[] = [];
  happenings: Happening[] = [];
  /** `origin` is where the body's centre was when the stroke was drawn. */
  readonly loose: { index: number; body: Matter.Body; origin: Pt }[] = [];

  time = 0;
  status: 'running' | 'won' | 'lost' = 'running';
  reason: LossReason | null = null;
  /** 0 is a perfect shell, 1 is a broken one. */
  damage = 0;
  /** Filled as the egg hits things; the renderer empties it. */
  impacts: Impact[] = [];

  private engine = Engine.create({ positionIterations: 10, velocityIterations: 8 });
  private settled = 0;
  private restPoint: Pt;
  private restTime = 0;
  private lastHit = -1;
  private bounce: Pt | null = null;
  private readonly strokes: Pt[][] = [];
  private readonly bricks: { index: number; body: Matter.Body }[] = [];
  private wet: Matter.Body | null = null;
  private shots: number[];
  private afloat = 0;
  private wasWet = false;

  constructor(readonly level: Level, strokes: Pt[][], private readonly noDamage = false) {
    this.engine.gravity.y = 1;
    this.engine.gravity.scale = GRAVITY / 1e6;

    level.solids.forEach((s, index) => {
      for (const part of s.parts) {
        const body = this.fixed(part, s.mat);
        this.add(body);
        if (s.mat === 'brick') this.bricks.push({ index, body });
      }
    });
    this.basins = level.basins.map((def) => ({ def, y: def.y }));
    this.keys = level.keys.map((def) => ({ def, taken: false }));
    this.shots = level.volcanoes.map(() => 0);
    for (const def of level.tnt) {
      const body = Bodies.rectangle(def.x, def.y, TNT_SIZE, TNT_SIZE, { ...this.options('tnt'), isStatic: true });
      this.add(body);
      this.tnt.push({ def, body, litAt: null, gone: false });
    }
    for (const part of nestParts(level.nest)) this.add(this.fixed(part, 'nest'));

    this.addInk(strokes);

    for (const def of level.movers) {
      const p = moverAt(def, 0);
      const body = this.fixed(rectPoly(p.x, p.y, def.w, def.h, def.angle), def.mat);
      this.add(body);
      this.movers.push({ def, body });
    }
    for (const def of level.swings) {
      const p = swingAt(def, 0);
      const body = Bodies.circle(p.x, p.y, def.r, { ...this.options('swing'), isStatic: true });
      this.add(body);
      this.swings.push({ def, body });
    }
    for (const def of level.fallers) {
      const big = def.r >= 40 && def.kind === 'rock';
      const opts = { ...this.options(big ? 'boulder' : 'faller'), density: 0.0015, frictionAir: 0.002 };
      const body = def.kind === 'rock'
        ? Bodies.polygon(def.x, def.y, big ? 24 : 9, def.r, opts)
        : Bodies.rectangle(def.x, def.y, def.r * 2, 20, opts);
      this.fallers.push({ def, body, dropped: false });
    }
    for (const s of level.seesaws) {
      const body = Bodies.rectangle(s.x, s.y, s.w, 16, { ...this.options('wood'), density: 0.0006, angle: s.angle });
      this.add(body);
      Composite.add(this.engine.world, Constraint.create({ pointA: { x: s.x, y: s.y }, bodyB: body, length: 0, stiffness: 1 }));
      this.seesaws.push(body);
    }

    this.egg = Bodies.fromVertices(level.egg.x, level.egg.y, [EGG_SHAPE as Matter.Vector[]], {
      label: 'egg', density: 0.001, friction: 0.5, frictionStatic: 0.6, frictionAir: 0.002, restitution: 0.1, slop: 0.03,
    });
    this.add(this.egg);
    this.restPoint = { ...level.egg };

    Events.on(this.engine, 'collisionStart', (e) => this.onCollisions(e.pairs));
  }

  /** A nest stays locked until every key has been found, wrong answers aside. */
  get locked(): boolean { return this.keys.some((k) => !k.taken && !k.def.wrong); }

  /** Adds finished lines, before the start or while the egg is moving. */
  addInk(strokes: Pt[][]): void {
    this.setWet(null);
    const from = this.strokes.length;
    this.strokes.push(...strokes);
    const held = findAnchored(this.level, this.strokes);
    for (let i = from; i < this.strokes.length; i++) {
      const body = this.strokeBody(this.strokes[i], held[i]);
      if (!body) continue;
      this.add(body);
      if (!held[i]) this.loose.push({ index: i, body, origin: { ...body.position } });
    }
  }

  /** The line still under the player's finger. It already bears weight, provided it is glued to something. */
  setWet(path: Pt[] | null): void {
    if (this.wet) { Composite.remove(this.engine.world, this.wet); this.wet = null; }
    if (!path || path.length < 2 || !findAnchored(this.level, [...this.strokes, path])[this.strokes.length]) return;
    this.wet = this.strokeBody(path, true);
    if (this.wet) this.add(this.wet);
  }

  /** Egg speed in px/s. */
  get speed(): number {
    return dist(this.egg.position, this.prev(this.egg)) * STEP_HZ;
  }

  step(): void {
    if (this.status !== 'running') return;
    this.time += STEP_MS / 1000;

    for (const { def, body } of this.movers) this.place(body, moverAt(def, this.time));
    for (const { def, body } of this.swings) this.place(body, swingAt(def, this.time));
    for (const f of this.fallers) {
      if (!f.dropped && this.time >= f.def.at) { f.dropped = true; this.add(f.body); }
    }
    this.blow(this.egg);
    for (const l of this.loose) this.blow(l.body);
    this.runWater();
    this.runVolcanoes();
    this.runTnt();
    if (this.status !== 'running') return;

    Engine.update(this.engine, STEP_MS);
    if (this.bounce) { Body.setVelocity(this.egg, this.bounce); this.bounce = null; }
    for (const b of [this.egg, ...this.fallers.map((f) => f.body), ...this.loose.map((l) => l.body)]) this.limitSpeed(b);
    if (this.status === 'running') this.judge();
  }

  private judge(): void {
    const p = this.egg.position, { nest, hazards } = this.level;

    for (const h of hazards) {
      if (h.kind !== 'water' && this.egg.vertices.some((v) => pointInPoly(v, h.poly))) return this.lose(h.kind);
    }
    if (this.basins.some((b) => b.def.liquid === 'lava' && this.sunk(b.def, b.y, p.y + EGG_BOTTOM, p.x) > 4)) return this.lose('lava');
    if (this.bombs.some((b) => dist(p, b.position) < BOMB_R + EGG_HALF_W + 2)) return this.lose('lava');
    // Water holds him up, but a pond with no way out is the end of the trip.
    if (this.afloat > 1.4) return this.lose('water');
    for (const k of this.keys) {
      if (k.taken || dist(p, k.def) > 50) continue;
      k.taken = true;
      this.happenings.push({ kind: 'key', key: k.def });
      if (k.def.lights !== undefined) this.light(this.tnt[k.def.lights]);
    }
    for (const { def, body } of this.movers) {
      if (def.deadly && distToPoly(p, body.vertices) < EGG_HALF_W + 3) return this.lose('spikes');
    }
    for (const { def, body } of this.swings) {
      if (def.kind === 'burr' && dist(p, body.position) < def.r + EGG_HALF_W + 3) return this.lose('thorns');
    }
    if (p.x < -50 || p.x > FIELD_W + 50 || p.y > FIELD_H + 60 || p.y < -400) return this.lose('lost');

    const inNest = Math.abs(p.x - nest.x) < NEST_W / 2 - 14 && p.y > nest.y - 58 && p.y < nest.y;
    if (inNest) {
      // Straw takes the energy out of the egg.
      Body.setVelocity(this.egg, { x: this.egg.velocity.x * 0.98, y: this.egg.velocity.y });
      Body.setAngularVelocity(this.egg, this.egg.angularVelocity * 0.95);
    }
    this.settled = inNest && this.speed < 60 ? this.settled + STEP_MS / 1000 : 0;
    if (this.settled >= SETTLE_TIME) {
      if (this.locked) return this.lose('locked');
      this.status = 'won';
      return;
    }

    if (dist(p, this.restPoint) > 6) { this.restPoint = { ...p }; this.restTime = 0; }
    else this.restTime += STEP_MS / 1000;
    if ((this.restTime > STUCK_TIME && !inNest) || this.time > TIME_LIMIT) this.lose('stuck');
  }

  private lose(reason: LossReason): void {
    this.status = 'lost';
    this.reason = reason;
  }

  private light(t: Simulation['tnt'][number]): void { t.litAt ??= this.time; }

  /** Depth of `bottom` below a surface, or 0 when it is outside the tank. */
  private sunk(b: { x1: number; x2: number; bottom: number }, surface: number, bottom: number, x: number): number {
    return x > b.x1 && x < b.x2 && bottom < b.bottom + 60 ? Math.max(0, bottom - surface) : 0;
  }

  private push(body: Matter.Body, ax: number, ay: number): void {
    body.force.x += (body.mass * ax) / 1e6;
    body.force.y += (body.mass * ay) / 1e6;
  }

  /** Tanks fill, whatever is in them floats and drifts, and geysers blow. */
  private runWater(): void {
    const dt = STEP_MS / 1000;
    let wet = false, pond = false;
    for (const b of this.basins) {
      const r = b.def.rise;
      if (r && (r.key === undefined || this.keys[r.key].taken)) b.y = Math.max(r.to, b.y - r.speed * dt);
    }
    const pools = [
      ...this.basins.filter((b) => b.def.liquid === 'water').map((b) => ({ x1: b.def.x1, x2: b.def.x2, bottom: b.def.bottom, y: b.y, flow: b.def.flow, pond: false })),
      ...this.level.hazards.filter((h) => h.kind === 'water').map((h) => ({ x1: h.poly[0].x, x2: h.poly[1].x, bottom: h.poly[2].y, y: h.poly[0].y, flow: 0, pond: true })),
    ];
    const float = (body: Matter.Body, low: number, tall: number, rests: number) => {
      for (const p of pools) {
        const k = clamp(this.sunk(p, p.y, body.position.y + low, body.position.x) / tall, 0, 1);
        if (!k) continue;
        const v = Body.getVelocity(body), drag = 6 * Math.sqrt(k);
        this.push(body, (p.flow - v.x * 60) * drag, -Math.min(2.6, k / rests) * GRAVITY - v.y * 60 * drag);
        if (body === this.egg) { wet = true; pond ||= p.pond; }
      }
    };
    float(this.egg, EGG_BOTTOM, EGG_TOP + EGG_BOTTOM, 0.25);
    for (const l of this.loose) float(l.body, 6, 12, 0.6);
    if (wet && !this.wasWet) this.happenings.push({ kind: 'splash', x: this.egg.position.x, y: this.egg.position.y + EGG_BOTTOM });
    this.wasWet = wet;
    this.afloat = pond ? this.afloat + dt : 0;

    for (const g of this.level.geysers) {
      const power = geyserPower(g, this.time), p = this.egg.position, top = g.y - g.h;
      if (!power || Math.abs(p.x - g.x) > g.w / 2 + 6 || p.y > g.y || p.y < top - 40) continue;
      const v = Body.getVelocity(this.egg);
      // Weaker with height, so the egg comes to rest bobbing on top of the jet.
      this.push(this.egg, (g.x - p.x) * 8 - v.x * 60 * 3, -power * GRAVITY * (0.9 + (1.7 * (p.y - top)) / g.h) - v.y * 60 * 1.8);
    }
  }

  private runVolcanoes(): void {
    this.level.volcanoes.forEach((v, i) => {
      if (this.time < v.first + this.shots[i] * v.every) return;
      const [vx, vy] = v.shots[this.shots[i]++ % v.shots.length];
      const bomb = Bodies.circle(v.x, v.y - BOMB_R - 4, BOMB_R, { ...this.options('bomb'), density: 0.0004, frictionAir: 0, isSensor: false });
      Body.setVelocity(bomb, { x: vx / 60, y: vy / 60 });
      this.add(bomb);
      this.bombs.push(bomb);
      this.happenings.push({ kind: 'erupt', x: v.x, y: v.y });
    });
    this.bombs = this.bombs.filter((b) => {
      if (!b.plugin.splat && b.position.y < FIELD_H + 100) return true;
      Composite.remove(this.engine.world, b);
      if (b.plugin.splat) this.happenings.push({ kind: 'splat', x: b.position.x, y: b.position.y });
      return false;
    });
  }

  private runTnt(): void {
    for (const t of this.tnt) {
      if (t.gone) continue;
      if (t.def.at !== undefined && this.time >= t.def.at) this.light(t);
      if (t.litAt === null || this.time < t.litAt + TNT_FUSE) continue;
      t.gone = true;
      Composite.remove(this.engine.world, t.body);
      this.happenings.push({ kind: 'boom', x: t.def.x, y: t.def.y });
      for (const b of this.bricks) {
        if (this.blown.has(b.index) || distToPoly(t.def, b.body.vertices) > TNT_REACH * 0.6) continue;
        Composite.remove(this.engine.world, b.body);
        this.blown.add(b.index);
      }
      for (const other of this.tnt) if (!other.gone && dist(other.def, t.def) < TNT_REACH) this.light(other);
      for (const body of [this.egg, ...this.loose.map((l) => l.body)]) {
        const d = dist(body.position, t.def);
        if (d > TNT_REACH) continue;
        if (body === this.egg) {
          if (this.shielded(t.def, body.position)) continue;
          if (d < TNT_DEADLY) { this.lose('blast'); return; }
        }
        // Blasts throw upwards a little more than outwards.
        const dx = (body.position.x - t.def.x) / d, dy = (body.position.y - t.def.y) / d - 0.7, n = Math.hypot(dx, dy) || 1, kick = 950 * (1 - (0.6 * d) / TNT_REACH);
        Body.setVelocity(body, { x: ((dx / n) * kick) / 60, y: ((dy / n) * kick) / 60 });
      }
    }
  }

  /** Whether a drawn line stands between a blast and the egg. */
  private shielded(from: Pt, to: Pt): boolean {
    const loose = new Set(this.loose.map((l) => l.index)), n = Math.ceil(dist(from, to) / 5);
    return this.strokes.some((s, i) => !loose.has(i) && Array.from({ length: n }, (_, k) => ({ x: from.x + ((to.x - from.x) * k) / n, y: from.y + ((to.y - from.y) * k) / n })).some((p) => distToPath(p, s) < 6));
  }

  private onCollisions(pairs: Matter.Pair[]): void {
    let worst: Impact | null = null;
    for (const pair of pairs) {
      const a = pair.bodyA.parent, b = pair.bodyB.parent;
      for (const x of [a, b]) if (x.label === 'bomb') x.plugin.splat = true;
      if (a !== this.egg && b !== this.egg) continue;
      const other = a === this.egg ? b : a;
      const lit = this.tnt.find((t) => t.body === other);
      if (lit) this.light(lit);
      const n = pair.collision.normal;
      const ep = this.prev(this.egg), op = this.prev(other);
      const vx = this.egg.position.x - ep.x - (other.position.x - op.x);
      const vy = this.egg.position.y - ep.y - (other.position.y - op.y);
      const speed = Math.abs(vx * n.x + vy * n.y) * STEP_HZ;
      const surface = other.label as SurfaceName;
      const harm = speed * (SURFACES[surface]?.hardness ?? 1);
      if (!worst || harm > worst.harm) {
        const s = pair.collision.supports[0] ?? this.egg.position;
        worst = { x: s.x, y: s.y, nx: n.x, ny: n.y, speed, harm, surface };
      }
    }
    if (!worst || worst.speed < 25) return;
    this.impacts.push(worst);
    if (worst.surface === 'mushroom' && worst.speed > 150) this.spring(worst);
    if (worst.harm < CRACK_SPEED || this.time - this.lastHit < 0.08) return;
    this.lastHit = this.time;
    this.damage = clamp(this.damage + 0.1 + (0.9 * (worst.harm - CRACK_SPEED)) / (BREAK_SPEED - CRACK_SPEED), 0, 1);
    if (this.damage >= 1) this.lose('broken');
    else if (this.noDamage) this.lose('cracked');
  }

  /** Matter's solver soaks up most restitution at small time steps, so springy caps reflect the egg directly. */
  private spring(hit: Impact): void {
    const v = Body.getVelocity(this.egg);
    const side = v.x * hit.nx + v.y * hit.ny;
    const k = (1 + MATERIALS.mushroom.restitution) * side;
    this.bounce = { x: v.x - k * hit.nx, y: v.y - k * hit.ny };
  }

  private add(body: Matter.Body): void {
    Composite.add(this.engine.world, body);
  }

  private options(surface: SurfaceName): Matter.IChamferableBodyDefinition {
    const m = SURFACES[surface];
    return { label: surface, friction: m.friction, frictionStatic: m.friction < 0.1 ? 0.02 : 0.6, restitution: m.restitution, slop: 0.03 };
  }

  private fixed(poly: Pt[], surface: SurfaceName): Matter.Body {
    const c = Vertices.centre(poly as Matter.Vector[]);
    return Bodies.fromVertices(c.x, c.y, [poly as Matter.Vector[]], { ...this.options(surface), isStatic: true });
  }

  /** Converts a drawn path into one rigid body: a bar for each segment, a disc at each joint. */
  private strokeBody(stroke: Pt[], held: boolean): Matter.Body | null {
    const path = simplify(stroke, 0.8);
    const opts = { ...this.options('ink'), isStatic: held };
    const parts: Matter.Body[] = path.map((p) => Bodies.polygon(p.x, p.y, 12, INK_WIDTH / 2, opts));
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], len = dist(a, b);
      if (len < 0.5) continue;
      parts.push(Bodies.rectangle((a.x + b.x) / 2, (a.y + b.y) / 2, len, INK_WIDTH, { ...opts, angle: Math.atan2(b.y - a.y, b.x - a.x) }));
    }
    return parts.length ? Body.create({ ...opts, parts }) : null;
  }

  private place(body: Matter.Body, p: Pt): void {
    // The third argument carries the platform's velocity over to whatever rides on it.
    (Body.setPosition as (b: Matter.Body, p: Pt, updateVelocity?: boolean) => void)(body, p, true);
  }

  private blow(body: Matter.Body): void {
    for (const w of this.level.winds) {
      const p = body.position;
      if (p.x < w.x || p.x > w.x + w.w || p.y < w.y || p.y > w.y + w.h) continue;
      body.force.x += (body.mass * w.ax) / 1e6;
      body.force.y += (body.mass * w.ay) / 1e6;
    }
  }

  private limitSpeed(body: Matter.Body): void {
    const v = Body.getVelocity(body), limit = MAX_SPEED / 60;
    const s = Math.hypot(v.x, v.y);
    if (s > limit) Body.setVelocity(body, { x: (v.x * limit) / s, y: (v.y * limit) / s });
  }

  private prev(body: Matter.Body): Pt {
    return (body as unknown as { positionPrev: Pt }).positionPrev;
  }
}
