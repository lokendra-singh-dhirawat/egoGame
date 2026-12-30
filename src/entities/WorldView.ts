import type Phaser from 'phaser';
import type { Level, Pool, Zone } from '../levels/types';
import { cycle, slideAt } from '../physics/motion';
import type { Simulation } from '../physics/Simulation';
import { MOOD_TINT } from '../render/backdrop';
import { bake, ellipse, picture, type Ctx } from '../render/bake';
import { BOTTLE_PIC, COIN_PIC, GEM_PIC, KEY_PIC, LINKS, NEST_PIC, paintBottle, paintCoin, paintCrate, paintCrumble, paintDoor, paintGem, paintKey, paintNestBack, paintNestFront, paintPlatform, paintSign, paintSpring } from '../render/props';
import { hasScenery, paintScenery } from '../render/terrain';
import { DARK, label } from '../ui/widgets';
import { boxesMeet, type Box, type Pt } from '../utils/geometry';
import { drawHint, drawInk } from './InkView';
import { trapView } from './TrapViews';

type Pic = Phaser.GameObjects.Image;
const TILE = 640;
const link = (n: number) => LINKS[n % LINKS.length];
const hex = (s: string) => parseInt(s.slice(1), 16);
interface Tile { box: Box; name: string; pic: Pic | null; key: string }

/**
 * The level as the player sees it. Reads the simulation and never changes it. The ground is painted in
 * tiles as the camera comes near, so a huge map costs no more memory than a small one.
 */
export class WorldView {
  readonly root: Phaser.GameObjects.Container;
  /** Everything that sits behind the nest's front wall goes in here, the egg included. */
  readonly stage: Phaser.GameObjects.Container;
  private readonly ground: Phaser.GameObjects.Container;
  private readonly far: Phaser.GameObjects.Graphics;
  private readonly near: Phaser.GameObjects.Graphics;
  private readonly things: Phaser.GameObjects.Graphics;
  private readonly trapInk: Phaser.GameObjects.Graphics;
  private readonly ink: Phaser.GameObjects.Graphics;
  private readonly pen: Phaser.GameObjects.Graphics;
  private readonly fx: Phaser.GameObjects.Container;
  private readonly loose = new Map<Pt[], Phaser.GameObjects.Graphics>();
  private readonly tiles: Tile[] = [];
  private readonly traps: { view: ReturnType<typeof trapView> }[] = [];
  private readonly coins: Pic[];
  private readonly gems: Pic[];
  private readonly bottles: Pic[];
  private readonly keys: Pic[];
  private readonly movers: Pic[];
  private readonly doors: Pic[];
  private readonly crumbles: Pic[];
  private readonly crates: Pic[];
  private readonly springs: { pic: Pic; tall: number; hit: number }[];
  private readonly trail: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly glow: Pic | null;
  private readonly tint: number;
  private readonly still: { pic: Phaser.GameObjects.Components.Visible; box: Box }[] = [];
  private t = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly level: Level, private readonly sharpness: number) {
    const g = () => scene.add.graphics(), pic = (x: number, y: number, name: string, w: number, h: number, paint: (c: Ctx) => void) => picture(scene, x, y, name, w, h, paint, 2);
    this.tint = MOOD_TINT[level.mood];
    this.far = g(); this.near = g(); this.things = g(); this.trapInk = g(); this.ink = g(); this.pen = g();
    this.ground = scene.add.container();
    this.fx = scene.add.container();

    for (let y = -400; y < level.h + 300; y += TILE) for (let x = 0; x < level.w; x += TILE) {
      const box = { x1: x, y1: y, x2: Math.min(level.w, x + TILE), y2: Math.min(level.h + 300, y + TILE) };
      if (hasScenery(level, box)) this.tiles.push({ box, name: `land-${level.id}-${x}-${y}`, pic: null, key: '' });
    }

    this.coins = level.coins.map((p) => pic(p.x, p.y, 'coin', COIN_PIC, COIN_PIC, paintCoin));
    this.gems = level.gems.map((p) => pic(p.x, p.y, 'gem', GEM_PIC, GEM_PIC, paintGem));
    this.bottles = level.bottles.map((p) => pic(p.x, p.y, 'bottle', BOTTLE_PIC, BOTTLE_PIC, paintBottle));
    this.keys = level.keys.map((k) => pic(k.x, k.y, `key-${k.link}`, KEY_PIC, KEY_PIC, (c) => paintKey(c, link(k.link))));
    this.movers = level.movers.map((m) => pic(m.x, m.y, `mover-${m.w}x${m.h}-${m.mat}`, m.w + 28, m.h + 28, (c) => paintPlatform(c, m.w, m.h, m.mat)));
    this.doors = level.doors.map((d) => pic(d.x, d.y, `door-${d.w}x${d.h}-${d.by}-${d.link}`, d.w + 6, d.h + 6, (c) => paintDoor(c, d.w, d.h, d.by === 'clock' ? '#ff8a5c' : link(d.link), d.by)));
    this.crumbles = level.crumbles.map((s) => pic(s.x, s.y, `crumble-${s.w}x${s.h}`, s.w + 6, s.h + 6, (c) => paintCrumble(c, s.w, s.h)));
    this.crates = level.crates.map((s) => pic(s.x, s.y, `crate-${s.w}`, s.w + 6, s.h + 6, (c) => paintCrate(c, s.w, s.h)));
    this.springs = level.springs.map((s) => { const p = pic(s.x, s.y + 6, `spring-${s.w}`, s.w + 20, 44, (c) => paintSpring(c, s.w)).setOrigin(0.5, 1); return { pic: p, tall: p.scaleY, hit: 9 }; });
    const signs = level.signs.map((s) => {
      const words = label(scene, 0, -78, s.text, 21, DARK), w = Math.ceil((words.width + 26) / 20) * 20;
      return scene.add.container(s.x, s.y, [pic(0, -50, `sign-${w}`, w + 10, 108, (c) => paintSign(c, w)), words.setY(-76)]);
    });
    level.signs.forEach((s, i) => this.still.push({ pic: signs[i], box: { x1: s.x - 260, y1: s.y - 120, x2: s.x + 260, y2: s.y } }));

    const nestY = level.nest.y + 20 - NEST_PIC / 2;
    const back = pic(level.nest.x, nestY, 'nest-back', NEST_PIC, NEST_PIC, paintNestBack), front = pic(level.nest.x, nestY, 'nest-front', NEST_PIC, NEST_PIC, paintNestFront);
    this.stage = scene.add.container();
    const dark = level.mood === 'night' || level.theme === 'cave' || level.theme === 'haunted';
    this.glow = dark ? pic(0, 0, 'egg-glow', 520, 520, (c) => { const r = c.createRadialGradient(260, 260, 20, 260, 260, 258); r.addColorStop(0, 'rgba(214,222,255,.34)'); r.addColorStop(0.5, 'rgba(200,210,255,.12)'); r.addColorStop(1, 'rgba(200,210,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 520, 520); }).setBlendMode('ADD') : null;

    const { key, res } = bake(scene, 'puff', 20, 20, (c) => ellipse(c, 10, 10, 9, 9, '#ffffff'));
    this.trail = scene.add.particles(0, 0, key, { speed: { min: 10, max: 60 }, angle: { min: 200, max: 340 }, lifespan: 420, scale: { start: 0.55 / res, end: 0 }, alpha: { start: 0.7, end: 0 }, emitting: false });

    this.under = scene.add.container();
    this.over = scene.add.container();
    this.root = scene.add.container(0, 0, [
      this.far, this.under, this.ground, ...(this.glow ? [this.glow] : []), ...signs, back, this.things, ...this.doors, ...this.crumbles, ...this.crates, ...this.movers, ...this.springs.map((s) => s.pic),
      ...this.coins, ...this.bottles, ...this.gems, ...this.keys, this.ink, this.pen, this.trapInk, this.over, this.trail, this.stage, this.near, front, this.fx,
    ]);
  }
  private readonly under: Phaser.GameObjects.Container;
  private readonly over: Phaser.GameObjects.Container;

  /** Ties the pictures of the traps to those of an attempt. */
  attach(sim: Simulation): void {
    this.under.removeAll(true); this.over.removeAll(true);
    this.traps.length = 0;
    for (const trap of sim.traps) {
      const view = trapView(this.scene, trap);
      this.under.add(view.behind); this.over.add(view.front);
      this.traps.push({ view });
    }
  }

  // ---------------------------------------------------------------- the ground

  /** Paints the tiles in view at once and one more nearby each frame, and forgets those far behind. */
  private lay(box: Box): void {
    const grown = (by: number): Box => ({ x1: box.x1 - by, y1: box.y1 - by, x2: box.x2 + by, y2: box.y2 + by }), soon = grown(700), gone = grown(1900);
    let spare = 1;
    for (const t of this.tiles) {
      if (t.pic) { if (!boxesMeet(t.box, gone)) this.drop(t); else t.pic.setVisible(boxesMeet(t.box, box)); continue; }
      const now = boxesMeet(t.box, box);
      if (now || (spare > 0 && boxesMeet(t.box, soon))) { if (!now) spare--; this.paint(t); }
    }
  }
  private paint(t: Tile): void {
    const { x1, y1, x2, y2 } = t.box, w = x2 - x1, h = y2 - y1;
    // A sliver of overlap hides the seams.
    const { key, res } = bake(this.scene, t.name, w + 2, h + 2, (c) => { c.translate(-x1, -y1); paintScenery(c, this.level, { x1, y1, x2: x2 + 2, y2: y2 + 2 }); }, 2, this.sharpness);
    t.key = key;
    t.pic = this.scene.add.image(x1, y1, key).setOrigin(0).setScale(1 / res).setTint(this.tint);
    this.ground.add(t.pic);
  }
  private drop(t: Tile): void { t.pic?.destroy(); t.pic = null; if (t.key && this.scene.textures.exists(t.key)) this.scene.textures.remove(t.key); t.key = ''; }
  destroy(): void { for (const t of this.tiles) this.drop(t); }

  // ---------------------------------------------------------------- one frame

  update(dt: number, sim: Simulation, box: Box): void {
    this.t += dt;
    const { t, level } = this, time = sim.time;
    const sees = (p: Pt, pad = 60) => p.x > box.x1 - pad && p.x < box.x2 + pad && p.y > box.y1 - pad && p.y < box.y2 + pad;
    this.lay(box);
    for (const s of this.still) s.pic.setVisible(boxesMeet(s.box, box));

    this.coins.forEach((c, i) => { const on = !sim.coins[i] && sees(level.coins[i]); c.setVisible(on); if (on) c.setScale(c.scaleY * Math.cos(t * 3 + i * 0.5) * 0.98 + 0.001, c.scaleY).setY(level.coins[i].y + Math.sin(t * 2.6 + i * 0.7) * 3); });
    const bob = (pics: Pic[], at: Pt[], got: boolean[]) => pics.forEach((p, i) => p.setVisible(!got[i] && sees(at[i])).setY(at[i].y + Math.sin(t * 2.2 + i) * 5).setRotation(Math.sin(t * 1.6 + i) * 0.12));
    bob(this.gems, level.gems, sim.gems); bob(this.bottles, level.bottles, sim.bottles); bob(this.keys, level.keys, sim.keys);
    level.movers.forEach((m, i) => { const p = slideAt(m, time); this.movers[i].setPosition(p.x, p.y).setVisible(sees(p, m.w)); });
    sim.doors.forEach((d, i) => this.doors[i].setPosition(d.body.position.x, d.body.position.y));
    sim.crumbles.forEach((c, i) => { const age = c.touched < 0 ? -1 : time - c.touched, p = level.crumbles[i], fall = Math.max(0, age - 0.6); this.crumbles[i].setPosition(p.x + (age >= 0 && age < 0.6 ? Math.sin(t * 70) * 2.5 : 0), p.y + fall * fall * 900).setAlpha(c.gone ? Math.max(0, 1 - fall * 1.6) : 1); });
    sim.crates.forEach((c, i) => this.crates[i].setVisible(!c.gone));
    for (const s of this.springs) { s.hit += dt; s.pic.setScale(s.pic.scaleX, s.tall * (1 + Math.exp(-s.hit * 7) * Math.cos(s.hit * 32) * 0.6)); }

    this.paintThings(sim, sees);
    this.far.clear(); this.near.clear(); this.trapInk.clear();
    for (const z of level.zones) if (boxesMeet({ x1: z.x - 60, y1: z.y - 90, x2: z.x + z.w + 60, y2: z.y + z.h }, box)) this.paintZone(z, time);
    for (const p of level.pools) if (boxesMeet({ x1: p.x1, y1: p.y - 20, x2: p.x2, y2: p.bottom }, box)) this.paintPool(p, box);
    for (const { view } of this.traps) {
      const on = boxesMeet(view.box, box);
      for (const p of [...view.behind, ...view.front]) p.setVisible(on);
      if (on) view.draw(this.trapInk, t);
    }
    for (const l of sim.loose) this.loose.get(l.path)?.setPosition(l.body.position.x, l.body.position.y).setRotation(l.body.angle);
    this.glow?.setPosition(sim.egg.position.x, sim.egg.position.y);
  }

  /** Flags and floor plates. */
  private paintThings(sim: Simulation, sees: (p: Pt, pad?: number) => boolean): void {
    const g = this.things.clear(), { t } = this;
    this.level.checkpoints.forEach((c, i) => {
      if (!sees(c, 150)) return;
      const up = i <= sim.checkpoint, top = c.y - (up ? 118 : 62), colour = up ? 0x5fd068 : 0xb9b3c9;
      g.fillStyle(0x6d5560).fillEllipse(c.x, c.y, 44, 12);
      g.lineStyle(9, 0x4a3a4a).lineBetween(c.x, c.y, c.x, c.y - 126).lineStyle(5, 0xf3ead8).lineBetween(c.x, c.y, c.x, c.y - 126).fillStyle(up ? 0xffd24a : 0x9a92ad).fillCircle(c.x, c.y - 130, 7);
      for (const [grow, col] of [[3, up ? 0x2b7a3c : 0x6f6885], [0, colour]]) {
        g.fillStyle(col).beginPath().moveTo(c.x + 3, top - grow);
        const wave = (k: number) => Math.sin(k * 5 - t * (up ? 7 : 2.5)) * 5 * k;
        for (let k = 0; k <= 1.01; k += 0.2) g.lineTo(c.x + 3 + k * (56 + grow), top - grow + wave(k));
        for (let k = 1; k >= -0.01; k -= 0.2) g.lineTo(c.x + 3 + k * (56 + grow), top + 36 + grow + wave(k));
        g.closePath().fillPath();
      }
      if (up) g.fillStyle(0xffffff).fillEllipse(c.x + 28, top + 19 + Math.sin(2.5 - t * 7) * 2, 13, 18);
    });
    this.level.plates.forEach((p, i) => { if (!sees(p)) return; const down = sim.plates[i].down; g.fillStyle(0x33283c).fillRoundedRect(p.x - 48, p.y - 5, 96, 9, 4).fillStyle(hex(link(p.link))).fillRoundedRect(p.x - 40, p.y - (down ? 6 : 13), 80, down ? 5 : 11, 4); });
  }

  // ---------------------------------------------------------------- water, wind and gas

  private paintPool(p: Pool, box: Box): void {
    const g = this.near, { t } = this, hot = p.liquid === 'lava', x1 = Math.max(p.x1, box.x1 - 20), x2 = Math.min(p.x2, box.x2 + 20), bottom = Math.min(p.bottom, box.y2 + 20), y = p.y;
    if (bottom <= y) return;
    const coats = hot ? [[0xffd15c, 1, -3, 1.1], [0xff7a2e, 1, 4, 1.5], [0xe04a26, 0.92, 20, 0.8]] : [[0xb9f0ff, 0.6, -3, 1.6], [0x3aa5de, 0.55, 3, 2.3]];
    const drift = Math.sign(p.flow) * 3;
    for (const [colour, alpha, lift, speed] of coats) {
      const top = (x: number) => Math.min(bottom, y + lift + Math.sin(x / 24 + t * (drift ? -drift * 1.4 : speed)) * 3);
      g.fillStyle(colour, alpha).beginPath().moveTo(x1, bottom).lineTo(x1, top(x1));
      for (let x = (Math.floor(x1 / 14) + 1) * 14; x < x2; x += 14) g.lineTo(x, top(x));
      g.lineTo(x2, top(x2)).lineTo(x2, bottom).closePath().fillPath();
    }
    const deep = Math.min(p.bottom - y, 240), gap = 52;
    for (let i = Math.floor(x1 / gap); i <= x2 / gap; i++) {
      const lane = (((i * 0.618) % 1) + 1) % 1;
      if (p.flow && !hot) { const x = i * gap + ((t * p.flow * 0.8) % gap), yy = y + 10 + lane * Math.min(deep - 16, 60); if (x > p.x1 + 4 && x + 30 < p.x2) g.lineStyle(3, 0xffffff, 0.45).lineBetween(x, yy, x + 30, yy); }
      else { const k = (t * 0.25 + lane * 3) % 1, x = i * gap + 20, by = y + deep - k * (deep - 8); if (x > p.x1 + 8 && x < p.x2 - 8 && by > y + 8) g.fillStyle(hot ? 0xffd98a : 0xffffff, (hot ? 0.75 : 0.4) * (1 - k * 0.5)).fillCircle(x, by, 2.5 + lane * (hot ? 5 : 3)); }
    }
    if (hot) g.fillStyle(0xff8a3c, 0.12 + Math.sin(t * 2) * 0.03).fillRect(x1, y - 46, x2 - x1, 46);
  }

  private paintZone(z: Zone, time: number): void {
    const { t } = this, now = cycle(z.on, z.off, z.delay, time), g = this.near;
    if (z.look === 'geyser') { this.paintGeyser(z, now.on, now.warn); return; }
    if (z.look === 'poison') {
      for (let i = 0; i < 5; i++) g.fillStyle(0x7ed957, 0.35 + now.warn * 0.5).fillCircle(z.x + z.w * ((i + 0.5) / 5), z.y + z.h - 4 - ((t * 0.8 + i * 0.37) % 1) * 26, 4 + now.warn * 4);
      if (!now.on) return;
      const n = Math.min(26, Math.round((z.w * z.h) / 3600)), soft = Math.min(1, now.left * 3, (z.off ? z.on - now.left : 9) * 3);
      for (let i = 0; i < n; i++) { const a = i * 2.4, x = z.x + z.w * (((i * 0.618) % 1) * 0.9 + 0.05) + Math.sin(t * 0.9 + a) * 12, y = z.y + z.h * (((i * 0.381) % 1) * 0.86 + 0.1) + Math.cos(t * 0.8 + a) * 9, r = 26 + (i % 4) * 9; g.fillStyle(i % 2 ? 0x9be84f : 0x5fb83a, 0.2 * soft).fillCircle(x, y, r).fillStyle(0xd8ff8a, 0.16 * soft).fillCircle(x - r * 0.25, y - r * 0.25, r * 0.5); }
      return;
    }
    if (z.look === 'fall') {
      this.far.fillStyle(0x8fdcf5, 0.55).fillRect(z.x, z.y, z.w, z.h);
      for (let i = 0; i < z.w / 11; i++) { const x = z.x + 6 + i * 11, len = 60 + (i % 5) * 26, k = (t * (1.1 + (i % 3) * 0.2) + i * 0.37) % 1, y = z.y + k * (z.h + len) - len; g.lineStyle(i % 3 ? 4 : 7, 0xffffff, 0.5).lineBetween(x, Math.max(z.y, y), x, Math.min(z.y + z.h, y + len)); }
      for (let i = 0; i < 7; i++) { const k = (t * 1.4 + i / 7) % 1; g.fillStyle(0xf2fdff, 0.65 * (1 - k)).fillCircle(z.x + (z.w * (i + 0.5)) / 7 + Math.sin(i * 3) * 20 * k, z.y + z.h - k * 34, 12 + k * 12); }
      return;
    }
    if (!now.on && now.warn <= 0) return;
    const across = Math.abs(z.ax) > Math.abs(z.ay), long = across ? z.w : z.h, wide = across ? z.h : z.w, sign = Math.sign(across ? z.ax : z.ay), sand = z.look === 'sand', force = now.on ? 1 : now.warn * 0.35;
    if (sand) this.far.fillStyle(0xf3c477, 0.24 * force).fillRoundedRect(z.x, z.y, z.w, z.h, 30); else this.far.fillStyle(0xffffff, 0.07 * force).fillRoundedRect(z.x, z.y, z.w, z.h, 30);
    for (let i = 0, n = Math.min(26, Math.round((long * wide) / 12000) + 6); i < n; i++) {
      const lane = ((i * 0.618) % 1) * (wide - 30) + 15, len = 60 + (i % 4) * 22, k = (t * (0.45 + (i % 3) * 0.12) * Math.max(0.35, 700 / long) + i * 0.37) % 1, d = k * (long - len), start = sign > 0 ? d : long - d;
      g.lineStyle(4, sand ? 0xffe2ad : 0xffffff, Math.sin(k * Math.PI) * 0.6 * force).beginPath();
      for (let j = 0; j <= 6; j++) { const u = start + sign * (len * j) / 6, v = lane + Math.sin(j * 0.9 + t * 3 + i) * 5, x = z.x + (across ? u : v), y = z.y + (across ? v : u); if (j) g.lineTo(x, y); else g.moveTo(x, y); }
      g.strokePath();
    }
  }

  private paintGeyser(z: Zone, on: boolean, warn: number): void {
    const g = this.near, { t } = this, x = z.x + z.w / 2, foot = z.y + z.h, half = z.w * 0.42;
    this.far.fillStyle(0x5c4a55).fillEllipse(x, foot + 2, z.w + 26, 22);
    for (let i = 0; i < 6; i++) { const k = (t * 1.3 + i / 6) % 1; g.fillStyle(0xffffff, (0.35 + warn * 0.5) * (1 - k)).fillCircle(x - half * 0.7 + (i * half * 1.4) / 5, foot - k * (26 + warn * 46), 4 + (i % 3) * 2 + warn * 4); }
    if (!on) return;
    const h = z.h + 26;
    for (const [w, colour, alpha] of [[1, 0x6fd0f0, 0.36], [0.72, 0xa8e8fb, 0.32], [0.36, 0xffffff, 0.26]]) {
      g.fillStyle(colour, alpha).beginPath().moveTo(x - half * w * 0.7, foot);
      for (let k = 0; k <= 12; k++) g.lineTo(x - half * w * (0.7 + k * 0.02) + Math.sin(k * 1.1 - t * 14) * 4, foot - (h * k) / 12);
      for (let k = 12; k >= 0; k--) g.lineTo(x + half * w * (0.7 + k * 0.02) + Math.sin(k * 1.3 - t * 14) * 4, foot - (h * k) / 12);
      g.closePath().fillPath();
    }
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2, k = (t * 1.8 + i * 0.27) % 1; g.fillStyle(0xe4f9ff, 0.85 * (1 - k)).fillCircle(x + a * (half + k * 34), foot - h - 12 + k * k * 74 - (1 - Math.abs(a)) * 12, 9 - k * 4); }
  }

  // ---------------------------------------------------------------- ink

  showInk(strokes: Pt[][], held: boolean[], sim: Simulation, hints: Pt[][]): void {
    this.ink.clear();
    for (const h of hints) drawHint(this.ink, h);
    const loose = new Map(sim.loose.map((l) => [l.path, l]));
    strokes.forEach((s, i) => { if (!loose.has(s)) drawInk(this.ink, s, held[i]); });
    for (const [path, g] of this.loose) if (!loose.has(path)) { g.destroy(); this.loose.delete(path); }
    for (const [path, l] of loose) if (!this.loose.has(path)) { const g = this.scene.add.graphics(); drawInk(g, path, false, l.origin); this.root.addAt(g, this.root.getIndex(this.pen)); this.loose.set(path, g); }
  }
  /** The line under the player's finger. */
  sketch(path: Pt[] | null): void { this.pen.clear(); if (path) drawInk(this.pen, path, true); }

  // ---------------------------------------------------------------- sparks

  bounce(x: number, y: number): void { this.level.springs.forEach((s, i) => { if (Math.abs(s.x - x) < 4 && Math.abs(s.y - 14 - y) < 4) this.springs[i].hit = 0; }); }
  dust(x: number, y: number, tint: number): void { this.trail.setParticleTint(tint); this.trail.emitParticleAt(x, y, 1); }
  puff(x: number, y: number, count: number, tint: number | number[], speed = 120): void {
    const { key, res } = bake(this.scene, 'puff', 20, 20, (c) => ellipse(c, 10, 10, 9, 9, '#ffffff'));
    const e = this.scene.add.particles(x, y, key, { speed: { min: speed * 0.2, max: speed }, lifespan: 460, scale: { start: 0.8 / res, end: 0 }, alpha: { start: 0.9, end: 0 }, tint, emitting: false, gravityY: -40 });
    this.fx.add(e); e.explode(Math.round(count));
    this.scene.time.delayedCall(700, () => e.destroy());
  }
  confetti(x: number, y: number): void {
    const { key, res } = bake(this.scene, 'paper', 12, 18, (c) => { c.fillStyle = '#fff'; c.fillRect(1, 1, 10, 16); });
    const e = this.scene.add.particles(x, y, key, { speed: { min: 260, max: 760 }, angle: { min: -140, max: -40 }, gravityY: 900, lifespan: 2300, rotate: { start: 0, end: 720 }, scale: { min: 0.6 / res, max: 1.1 / res }, tint: [0xff7f9f, 0xffd166, 0x7ee081, 0x6cc5ff, 0xb79bff], alpha: { start: 1, end: 0.4 }, emitting: false });
    this.fx.add(e); e.explode(70);
    this.scene.time.delayedCall(2600, () => e.destroy());
  }
  /** A word or number that floats up and fades. */
  shout(x: number, y: number, text: string, colour: string): void {
    const s = label(this.scene, x, y, text, 26, colour, { fontStyle: '800', stroke: DARK, strokeThickness: 6 });
    this.fx.add(s);
    this.scene.tweens.add({ targets: s, y: y - 52, alpha: { from: 1, to: 0 }, duration: 800, ease: 'Quad.out', onComplete: () => s.destroy() });
  }
  addFx(...o: Phaser.GameObjects.GameObject[]): void { this.fx.add(o); }
}
