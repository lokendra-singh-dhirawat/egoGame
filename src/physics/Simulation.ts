import Matter from 'matter-js';
import type { Faller, Level, Mover, Swing } from '../levels/types';
import { clamp, dist, distToPoly, pointInPoly, rectPoly, simplify, type Pt } from '../utils/geometry';
import {
  BREAK_SPEED, CRACK_SPEED, EGG_BOTTOM, EGG_HALF_W, EGG_TOP, FIELD_H, FIELD_W, GRAVITY, INK, INK_WIDTH,
  MATERIALS, MAX_SPEED, NEST_H, NEST_W, SETTLE_TIME, STEP_HZ, STEP_MS, STUCK_TIME, TIME_LIMIT,
  type Material, type MaterialName,
} from './constants';
import { findAnchored } from './ink';
import { moverAt, swingAt } from './motion';

const { Bodies, Body, Composite, Constraint, Engine, Events, Vertices } = Matter;

export type LossReason = 'broken' | 'spikes' | 'thorns' | 'water' | 'lost' | 'stuck' | 'cracked';
export type SurfaceName = MaterialName | 'ink' | 'nest' | 'faller' | 'boulder' | 'swing';
export interface Impact { x: number; y: number; nx: number; ny: number; speed: number; harm: number; surface: SurfaceName }

const NEST: Material = { friction: 0.9, restitution: 0, hardness: 0.25, sticky: false };
const SURFACES: Record<SurfaceName, Material> = {
  ...MATERIALS,
  ink: INK,
  nest: NEST,
  faller: { friction: 0.5, restitution: 0.1, hardness: 1.5, sticky: false },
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

  constructor(readonly level: Level, strokes: Pt[][], private readonly noDamage = false) {
    this.engine.gravity.y = 1;
    this.engine.gravity.scale = GRAVITY / 1e6;

    for (const s of level.solids) for (const part of s.parts) this.add(this.fixed(part, s.mat));
    for (const part of nestParts(level.nest)) this.add(this.fixed(part, 'nest'));

    const held = findAnchored(level, strokes);
    strokes.forEach((stroke, i) => {
      const body = this.strokeBody(stroke, held[i]);
      if (!body) return;
      this.add(body);
      if (!held[i]) this.loose.push({ index: i, body, origin: { ...body.position } });
    });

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

    Engine.update(this.engine, STEP_MS);
    if (this.bounce) { Body.setVelocity(this.egg, this.bounce); this.bounce = null; }
    for (const b of [this.egg, ...this.fallers.map((f) => f.body), ...this.loose.map((l) => l.body)]) this.limitSpeed(b);
    if (this.status === 'running') this.judge();
  }

  private judge(): void {
    const p = this.egg.position, { nest, hazards } = this.level;

    for (const h of hazards) {
      if (this.egg.vertices.some((v) => pointInPoly(v, h.poly))) return this.lose(h.kind);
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
    if (this.settled >= SETTLE_TIME) { this.status = 'won'; return; }

    if (dist(p, this.restPoint) > 6) { this.restPoint = { ...p }; this.restTime = 0; }
    else this.restTime += STEP_MS / 1000;
    if ((this.restTime > STUCK_TIME && !inNest) || this.time > TIME_LIMIT) this.lose('stuck');
  }

  private lose(reason: LossReason): void {
    this.status = 'lost';
    this.reason = reason;
  }

  private onCollisions(pairs: Matter.Pair[]): void {
    let worst: Impact | null = null;
    for (const pair of pairs) {
      const a = pair.bodyA.parent, b = pair.bodyB.parent;
      if (a !== this.egg && b !== this.egg) continue;
      const other = a === this.egg ? b : a;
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
