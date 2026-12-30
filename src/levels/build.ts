import { EGG_R, type MaterialName } from '../physics/constants';
import { rad, rectPoly, type Pt } from '../utils/geometry';
import { GENERATED } from './generated';
import type { BeamDef, BouldersDef, ChomperDef, CritterDef, CritterKind, Door, DropDef, LauncherDef, Level, Mood, PendulumDef, PopperDef, RamDef, SawDef, Solid, Theme, Zone } from './types';

export type P = [number, number];
const pt = ([x, y]: P): Pt => ({ x, y });
type More<T> = Partial<Omit<T, 't'>>;

export interface Setting { theme: Theme; mood?: Mood; w: number; h: number; top?: MaterialName }

const blank = (id: string, name: string, tip: string, s: Setting): Level => ({
  id, name, tip, theme: s.theme, mood: s.mood ?? 'noon', w: s.w, h: s.h, egg: { x: 0, y: 0 }, nest: { x: 0, y: 0 },
  solids: [], hazards: [], movers: [], pools: [], zones: [], springs: [], crumbles: [], crates: [], plates: [], doors: [], keys: [], traps: [],
  coins: [], gems: [], bottles: [], checkpoints: [], signs: [], route: [], lines: [],
});

const TOP: Partial<Record<Theme, MaterialName>> = { snow: 'snow', desert: 'sand', space: 'moon', sky: 'grass', factory: 'metal', cave: 'rock' };

/**
 * A pencil for level designers. Every method adds one thing and returns the map. `via`, `gem` and `line`
 * are recorded in the order they are written, which must be the order in which the egg meets them.
 */
export class LevelMap {
  readonly level: Level;
  private readonly top: MaterialName;
  constructor(id: string, name: string, tip: string, s: Setting) { this.level = blank(id, name, tip, s); this.top = s.top ?? TOP[s.theme] ?? 'grass'; }

  // ---------------------------------------------------------------- ground
  private solid(kind: Solid['kind'], mat: MaterialName, outline: Pt[], parts: Pt[][]): this { this.level.solids.push({ kind, mat, outline, parts }); return this; }

  /** Land under a surface line, down to `bottom` (the foot of the map by default). Points run left to right; repeat an x for a cliff. */
  land(line: P[], mat = this.top, bottom = this.level.h + 300): this {
    const t = line.map(pt), parts: Pt[][] = [];
    for (let i = 1; i < t.length; i++) if (t[i].x - t[i - 1].x > 0.5) parts.push([t[i - 1], t[i], { x: t[i].x, y: bottom }, { x: t[i - 1].x, y: bottom }]);
    return this.solid('ground', mat, [...t, { x: t[t.length - 1].x, y: bottom }, { x: t[0].x, y: bottom }], parts);
  }
  /** A floating island under a surface line, `deep` px thick in the middle. */
  isle(line: P[], deep = 90, mat = this.top): this {
    const t = line.map(pt), a = t[0].x, w = t[t.length - 1].x - a, low = (p: Pt) => { const u = (p.x - a) / w; return { x: p.x, y: p.y + deep * (0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.7) }; };
    const fine: Pt[] = [];
    t.forEach((p, i) => { const q = t[i + 1]; if (!q) { fine.push(p); return; } const n = Math.max(1, Math.round((q.x - p.x) / 90)); for (let k = 0; k < n; k++) fine.push({ x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n }); });
    const parts = t.slice(1).map((q, i) => { const p = t[i], inner = fine.filter((f) => f.x > p.x + 1 && f.x < q.x - 1).map(low); return hull([p, q, low(q), ...inner.reverse(), low(p)]); });
    return this.solid('isle', mat, [...t, ...fine.map(low).reverse()], parts);
  }
  flat(x1: number, x2: number, y: number, deep = 90, mat = this.top): this { return this.isle([[x1, y], [x2, y]], deep, mat); }
  /** Rock hanging from the top of the map. Points run left to right along its underside. */
  roof(line: P[], mat: MaterialName = 'rock', top = -400): this {
    const l = line.map(pt), parts: Pt[][] = [];
    for (let i = 1; i < l.length; i++) if (l[i].x - l[i - 1].x > 0.5) parts.push([{ x: l[i - 1].x, y: top }, { x: l[i].x, y: top }, l[i], l[i - 1]]);
    return this.solid('roof', mat, [{ x: l[0].x, y: top }, { x: l[l.length - 1].x, y: top }, ...l.reverse()], parts);
  }
  /** A box from corner to corner. */
  box(x1: number, y1: number, x2: number, y2: number, mat: MaterialName = 'wood'): this { const p = rectPoly((x1 + x2) / 2, (y1 + y2) / 2, x2 - x1, y2 - y1); return this.solid('block', mat, p, [p]); }
  plank(x: number, y: number, w: number, degrees = 0, mat: MaterialName = 'wood', h = 22): this { const p = rectPoly(x, y, w, h, rad(degrees)); return this.solid('block', mat, p, [p]); }
  /** A wooden peg: something for ink to hold on to in mid-air. */
  peg(x: number, y: number, r = 12): this { const p = Array.from({ length: 12 }, (_, i) => ({ x: x + Math.cos((i / 6) * Math.PI) * r, y: y + Math.sin((i / 6) * Math.PI) * r })); return this.solid('peg', 'wood', p, [p]); }

  // ---------------------------------------------------------------- journey
  start(x: number, ground: number): this { this.level.egg = { x, y: ground - EGG_R - 1 }; return this; }
  nest(x: number, ground: number): this { this.level.nest = { x, y: ground }; this.level.route.push({ x, y: ground - 34, reach: 40 }); return this; }
  check(x: number, ground: number): this { this.level.checkpoints.push({ x, y: ground }); return this.via(x, ground - EGG_R, 46); }
  via(x: number, y: number, reach = 60): this { this.level.route.push({ x, y, reach }); return this; }
  gem(x: number, y: number): this { this.level.gems.push({ x, y }); return this.via(x, y, 46); }
  line(...pts: P[]): this { this.level.lines.push({ after: this.level.route.length, pts: pts.map(pt) }); return this; }
  /** A line from the edge of one cliff to the edge of another, level with both. */
  bridge(x1: number, y1: number, x2: number, y2: number, ...between: P[]): this { const s = Math.sign(x2 - x1); return this.line([x1 + 7 * s, y1 + 6], ...between, [x2 - 7 * s, y2 + 6]); }
  bottle(x: number, y: number): this { this.level.bottles.push({ x, y }); return this; }
  coin(...at: P[]): this { this.level.coins.push(...at.map(pt)); return this; }
  row(x: number, y: number, n: number, dx = 48, dy = 0): this { for (let i = 0; i < n; i++) this.level.coins.push({ x: x + i * dx, y: y + i * dy }); return this; }
  arc(x: number, y: number, n = 5, w = 200, h = 70): this { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0.5; this.level.coins.push({ x: x - w / 2 + u * w, y: y - Math.sin(Math.PI * u) * h }); } return this; }
  sign(x: number, y: number, text: string): this { this.level.signs.push({ x, y, text }); return this; }

  // ---------------------------------------------------------------- moving parts and forces
  mover(x: number, y: number, w: number, dx: number, dy: number, period: number, phase = 0, mat: MaterialName = 'wood'): this { this.level.movers.push({ x, y, w, h: 24, dx, dy, period, phase, mat }); return this; }
  water(x1: number, x2: number, y: number, bottom: number, flow = 0): this { this.level.pools.push({ x1, x2, y, bottom, liquid: 'water', flow }); return this; }
  lava(x1: number, x2: number, y: number, bottom = this.level.h + 300): this { this.level.pools.push({ x1, x2, y, bottom, liquid: 'lava', flow: 0 }); return this; }
  zone(look: Zone['look'], x: number, y: number, w: number, h: number, ax: number, ay: number, more: Partial<Zone> = {}): this { this.level.zones.push({ look, x, y, w, h, ax, ay, cap: 420, on: 1, off: 0, delay: 0, ...more }); return this; }
  /** A jet that lifts the egg to about `y1`, standing on `y2`. */
  geyser(x: number, y1: number, y2: number, on = 1, off = 0, delay = 0): this { return this.zone('geyser', x - 60, y1, 120, y2 - y1, 0, -3400, { cap: 400, on, off, delay }); }
  poison(x: number, y: number, w: number, h: number, on = 2, off = 2, delay = 0): this { return this.zone('poison', x, y, w, h, 0, 0, { on, off, delay }); }
  spring(x: number, ground: number, vy = 900, vx: number | null = null, w = 84): this { this.level.springs.push({ x, y: ground, w, vx, vy }); return this; }
  /** Floor slabs that fall away shortly after being stepped on. */
  crumble(x: number, y: number, n = 1, w = 90): this { for (let i = 0; i < n; i++) this.level.crumbles.push({ x: x + i * w, y: y + 12, w: Math.abs(w) - 4, h: 24 }); return this; }
  crate(x: number, ground: number, size = 64): this { this.level.crates.push({ x, y: ground - size / 2, w: size, h: size }); return this; }
  plate(x: number, ground: number, link: number): this { this.level.plates.push({ x, y: ground, link }); return this; }
  key(x: number, y: number, link: number): this { this.level.keys.push({ x, y, link }); return this.via(x, y, 46); }
  /** A gate standing on `ground`, `h` tall, that slides up out of the way. */
  door(x: number, ground: number, h: number, by: Door['by'], link: number, more: Partial<Door> = {}): this { this.level.doors.push({ x, y: ground - h / 2, w: 34, h, dy: -h + 8, by, link, hold: 4, on: 2, off: 2, delay: 0, ...more }); return this; }

  // ---------------------------------------------------------------- traps
  spikes(x1: number, x2: number, ground: number, h = 24): this { this.level.hazards.push({ kind: 'spikes', poly: rectPoly((x1 + x2) / 2, ground - h / 2, x2 - x1, h) }); return this; }
  thorns(x: number, y: number, r = 30): this { this.level.hazards.push({ kind: 'thorns', poly: Array.from({ length: 14 }, (_, i) => ({ x: x + Math.cos((i / 7) * Math.PI) * r, y: y + Math.sin((i / 7) * Math.PI) * r })) }); return this; }
  shooter(x: number, y: number, angle: number, every: number, more: More<LauncherDef> = {}): this { this.level.traps.push({ t: 'launcher', x, y, angle, every, shot: 'arrow', first: 1, volley: 1, gap: 0.14, spread: 0, speed: 460, gravity: 0, near: 0, dx: 0, dy: 0, period: 0, ...more }); return this; }
  /** A seed-spitting flower. */
  spitter(x: number, y: number, angle: number, every: number, more: More<LauncherDef> = {}): this { return this.shooter(x, y, angle, every, { shot: 'seed', speed: 430, gravity: 420, ...more }); }
  laser(x: number, y: number, angle: number, len: number, on = 1.3, off = 1.5, delay = 0, more: More<BeamDef> = {}): this { this.level.traps.push({ t: 'beam', x, y, angle, len, on, off, delay, spin: 0, style: 'laser', ...more }); return this; }
  lightning(x: number, y1: number, y2: number, off = 2.2, delay = 0): this { return this.laser(x, y1, 90, y2 - y1, 0.35, off, delay, { style: 'lightning' }); }
  popper(style: PopperDef['style'], x: number, ground: number, h: number, up = 1.1, down = 1.5, delay = 0, more: More<PopperDef> = {}): this { this.level.traps.push({ t: 'popper', style, x, y: ground, angle: -90, w: 40, h, up, down, delay, ...more }); return this; }
  chomper(x: number, ground: number, open = 1.3, shut = 1.7, delay = 0, more: More<ChomperDef> = {}): this { this.level.traps.push({ t: 'chomper', x, y: ground, h: 64, r: 36, open, shut, delay, flip: false, ...more }); return this; }
  pendulum(style: PendulumDef['style'], x: number, y: number, len: number, amp = 0.9, period = 2.8, phase = 0, r = 34): this { this.level.traps.push({ t: 'pendulum', style, x, y, len, r, amp, period, phase }); return this; }
  saw(x: number, y: number, dx: number, dy: number, period: number, phase = 0, r = 36, style: SawDef['style'] = 'blade'): this { this.level.traps.push({ t: 'saw', x, y, dx, dy, period, phase, r, style }); return this; }
  /** A crusher whose face slams down onto `ground` from `drop` above it. */
  press(x: number, ground: number, drop: number, w = 90, delay = 0, more: More<RamDef> = {}): this { const h = more.h ?? 110; this.level.traps.push({ t: 'ram', x, y: ground - drop - h / 2, w, h, dx: 0, dy: drop - 4, rest: 1.5, out: 0.16, hold: 0.35, back: 0.9, delay, deadly: true, style: 'press', ...more }); return this; }
  piston(x: number, y: number, dx: number, delay = 0, more: More<RamDef> = {}): this { this.level.traps.push({ t: 'ram', x, y, w: 80, h: 60, dx, dy: 0, rest: 1.6, out: 0.22, hold: 0.3, back: 1, delay, deadly: false, style: 'piston', ...more }); return this; }
  /** A block that shoots up out of the floor and sinks back: a wall one moment, a lift the next. */
  lifter(x: number, ground: number, up: number, delay = 0, w = 90): this { return this.piston(x, ground + 34, 0, delay, { w, h: 64, dy: -up, out: 0.5, hold: 0.6, back: 1.1 }); }
  drop(kind: DropDef['kind'], x: number, y: number, r = 24, range = 70): this { this.level.traps.push({ t: 'drop', kind, x, y, r, range, again: 3 }); return this; }
  boulders(x: number, y: number, every: number, more: More<BouldersDef> = {}): this { this.level.traps.push({ t: 'boulders', x, y, r: 32, every, first: 0.5, life: 7, vx: 0, look: 'rock', ...more }); return this; }
  critter(kind: CritterKind, brain: CritterDef['brain'], x: number, y: number, more: More<CritterDef> = {}): this { this.level.traps.push({ t: 'critter', kind, brain, x, y, dx: 0, dy: 0, period: 4, phase: 0, range: 260, speed: 190, r: 20, ...more }); return this; }
  /** Flies or crawls to and fro. */
  patrol(kind: CritterKind, x: number, y: number, dx: number, dy: number, period: number, phase = 0): this { return this.critter(kind, 'patrol', x, y, { dx, dy, period, phase }); }
  hunter(kind: CritterKind, x: number, y: number, range = 260, speed = 190, dx = 60): this { return this.critter(kind, 'chase', x, y, { dx, range, speed, period: 3 }); }
  bat(x: number, y: number, range = 150): this { return this.critter('bat', 'swoop', x, y, { range, speed: 520 }); }
  frog(x: number, ground: number, dx: number, dy = 130, period = 3.4, phase = 0): this { return this.critter('frog', 'hop', x, ground - 20, { dx, dy, period, phase }); }
  /** A snake in a burrow at (x, y) that lunges by dx. */
  snake(x: number, ground: number, dx: number, range = 230): this { return this.critter('snake', 'strike', x, ground - 24, { dx, range, r: 18 }); }
  chaser(x: number, ground: number, dx: number, speed = 215): this { return this.critter('grumblin', 'pace', x, ground - 26, { dx, speed, r: 24 }); }
}

/** Convex hull, clockwise on screen. */
function hull(pts: Pt[]): Pt[] {
  const s = [...pts].sort((a, b) => a.x - b.x || a.y - b.y), cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Pt[]) => { const out: Pt[] = []; for (const p of list) { while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop(); out.push(p); } return out.slice(0, -1); };
  return [...half(s), ...half([...s].reverse())];
}

export type Plan = [name: string, tip: string, setting: Setting, draw: (m: LevelMap) => void];
/** Turns a world's plans into levels, keeping the ids that saved games know them by. */
export const build = (world: string, plans: Plan[]): Level[] => plans.map(([name, tip, setting, draw], i) => { const m = new LevelMap(`${world}-${i + 1}`, name, tip, setting); draw(m); const t = GENERATED[m.level.id]?.trail ?? []; for (let k = 0; k < t.length; k += 2) m.coin([t[k], t[k + 1]]); return m.level; });
