import type Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { EGG_NAME, GAME_TITLE } from '../config';
import { addBackdrop } from '../entities/Backdrop';
import { EggView } from '../entities/EggView';
import { drawHint, drawInk } from '../entities/InkView';
import { inkPlan, LEVELS, WORLDS, type InkPlan } from '../levels';
import { dailyLevel } from '../levels/daily';
import type { Level } from '../levels/types';
import { BOMB_R, FIELD_H, FIELD_W, STEP_MS, TNT_REACH } from '../physics/constants';
import { geyserPower, moverAt, swingAngle, swingAt } from '../physics/motion';
import { EGG_CENTROID, Simulation, type LossReason } from '../physics/Simulation';
import { bake, ellipse, picture } from '../render/bake';
import { EGG_PIC, paintShellHalf } from '../render/egg';
import { KEY_PIC, NEST_PIC, paintBranch, paintBricks, paintKey, paintNestBack, paintNestFront, paintPlatform, paintRock, paintSack, paintTnt, TNT_PIC } from '../render/props';
import { paintBurr, paintScenery } from '../render/terrain';
import { Drawing, drawSolution } from '../systems/Drawing';
import { platform } from '../systems/platform';
import { mergeResult, persist, save, type Mode, type Result } from '../systems/save';
import { scoreFor, starsFor } from '../systems/scoring';
import { isUnlocked, skinById, SKINS } from '../systems/skins';
import { Dialog, toast } from '../ui/dialog';
import { InkMeter } from '../ui/InkMeter';
import { Button, DARK, iconImage, label, panel, star, title } from '../ui/widgets';
import { lerp, type Pt } from '../utils/geometry';
import { BaseScene } from './BaseScene';

export interface GameArgs { mode: Mode; levelId?: string; day?: string }

const TRIES = 3;
/** The world slows down while the pencil is on the page, so there is time to think. */
const SLOW = 0.35;
const LOSS: Record<LossReason, [string, string]> = {
  broken: ['Cracked it!', 'That landing was much too hard.'],
  cracked: ['Not perfect!', 'Perfect Save allows no cracks at all.'],
  spikes: ['Ouch!', 'Pointy things and eggs do not mix.'],
  thorns: ['Prickly!', 'Keep away from the brambles.'],
  water: ['Adrift!', 'He floats, but there is no way out of that pond.'],
  lava: ['Hard-boiled!', 'Lava is far too hot for an egg.'],
  locked: ['Locked!', 'This nest needs its key first.'],
  blast: ['Kaboom!', 'He was much too close to that TNT.'],
  lost: ['Bye-bye, egg!', 'He rolled right out of the picture.'],
  stuck: ['Stuck!', 'He needs a push in the right direction.'],
};

export class GameScene extends BaseScene<GameArgs> {
  private level!: Level;
  private plan!: InkPlan;
  private budget = 0;
  private drawing!: Drawing;
  private sim: Simulation | null = null;
  private phase: 'draw' | 'run' | 'over' = 'draw';
  private tool: 'pencil' | 'eraser' = 'pencil';
  private pointer: number | null = null;
  private dialog: Dialog | null = null;
  private paused = false;
  private lag = 0;
  private seconds = 0;
  private attempts = 0;
  private triesLeft = TRIES;
  private failures = 0;
  private linesBefore = 0;
  /** How many of the player's lines the simulation already has. */
  private inkInPlay = 0;
  private hintShown = false;
  private warnedLoose = false;
  private trail: Pt[] = [];
  private wetSize = 0;
  private shownDamage = 0;
  private screamed = false;
  /** What to show once a run has ended; kept so that a resize can show it again. */
  private ending: (() => void) | null = null;
  private terrainKey = '';

  private field!: Phaser.GameObjects.Container;
  private ink!: Phaser.GameObjects.Graphics;
  private pen!: Phaser.GameObjects.Graphics;
  private water!: Phaser.GameObjects.Graphics;
  private breeze!: Phaser.GameObjects.Graphics;
  private lavaBombs!: Phaser.GameObjects.Graphics;
  private keys: Phaser.GameObjects.Image[] = [];
  private tnt: Phaser.GameObjects.Image[] = [];
  private bricks: { index: number; pic: Phaser.GameObjects.Image }[] = [];
  private padlock: Phaser.GameObjects.Container | null = null;
  private linesLeftText: Phaser.GameObjects.Text | null = null;
  private ropes!: Phaser.GameObjects.Graphics;
  private looseInk: Phaser.GameObjects.Graphics[] = [];
  private movers: Phaser.GameObjects.Image[] = [];
  private swings: Phaser.GameObjects.Image[] = [];
  private fallers: Phaser.GameObjects.Image[] = [];
  private planks: Phaser.GameObjects.Image[] = [];
  private debris: Phaser.GameObjects.GameObject[] = [];
  private egg!: EggView;
  private meter!: InkMeter;
  private playButton!: Button;
  private tools!: { pencil: Button; eraser: Button; undo: Button; reset: Button };
  private hintButton!: Button;
  private triesText: Phaser.GameObjects.Text | null = null;
  private tip: Phaser.GameObjects.Container | null = null;

  constructor() { super('Game'); }

  /** How many lines the level waits for before the egg sets off by itself. */
  private get linesNeeded(): number {
    return Math.max(1, this.level.solution.filter((_, i) => !this.level.solutionAt?.[i]).length);
  }

  protected build(): void {
    const { mode, levelId, day } = this.args;
    this.level = mode === 'daily' ? dailyLevel(day!) : LEVELS.find((l) => l.id === levelId)!;
    this.plan = inkPlan(this.level);
    this.budget = mode === 'challenge' ? this.plan.tight : this.plan.budget;
    this.drawing = new Drawing(this.level, this.budget);
    Object.assign(this, { sim: null, phase: 'draw', tool: 'pencil', pointer: null, dialog: null, paused: false, seconds: 0, attempts: 0, triesLeft: TRIES, failures: 0, hintShown: false, warnedLoose: false, trail: [], ending: null });

    audio.playMusic(this.level.theme);
    this.layout();
    this.bindInput();
    platform.gameplayStart();
    this.events.once('shutdown', () => { platform.gameplayStop(); this.dropTerrain(); });
  }

  /** Rebuilds the picture for the new window; the level carries on where it was. */
  protected onResize(): void {
    this.dialog = null;
    this.children.removeAll(true);
    this.tweens.killAll();
    this.layout();
    if (this.paused) this.openPause();
    else if (this.ending) this.ending();
  }

  // ---------------------------------------------------------------- picture

  private layout(): void {
    const { view, level } = this;
    const top = view.portrait ? 150 : 0, spare = view.h - FIELD_H - (view.portrait ? 340 : 0);
    const ox = (view.w - FIELD_W) / 2, oy = top + spare / 2;

    addBackdrop(this, view, level.theme);
    this.dropTerrain();
    const name = `terrain-${level.id}-${Math.round(view.w)}x${Math.round(view.h)}`;
    const land = bake(this, name, view.w, view.h, (c) => { c.translate(ox, oy); paintScenery(c, level); }, 2);
    this.terrainKey = land.key;
    this.add.image(view.w / 2, view.h / 2, land.key).setScale(1 / land.res);

    const prop = (x: number, y: number, key: string, w: number, h: number, paint: Parameters<typeof picture>[6]) => picture(this, x, y, key, w, h, paint);
    const g = () => this.add.graphics();
    this.water = g(); this.breeze = g(); this.ropes = g(); this.ink = g(); this.pen = g();
    this.movers = level.movers.map((m) => prop(0, 0, `mover-${m.w}x${m.h}-${m.mat}-${!!m.deadly}`, m.w + 28, m.h + 28, (c) => paintPlatform(c, m.w, m.h, m.mat, !!m.deadly)).setRotation(m.angle));
    this.swings = level.swings.map((s) => prop(0, 0, `swing-${s.kind}-${s.r}`, s.r * 2 + 28, s.r * 2 + 28, (c) => (s.kind === 'burr' ? paintBurr(c, s.r + 14, s.r + 14, s.r) : paintSack(c, s.r))));
    this.fallers = level.fallers.map((f) => (f.kind === 'rock' ? prop(f.x, f.y, `rock-${f.r}`, f.r * 2 + 12, f.r * 2 + 12, (c) => paintRock(c, f.r)) : prop(f.x, f.y, `branch-${f.r}`, f.r * 2 + 16, 36, (c) => paintBranch(c, f.r * 2))));
    this.planks = level.seesaws.map((s) => prop(s.x, s.y, `plank-${s.w}`, s.w + 28, 44, (c) => paintPlatform(c, s.w, 16, 'wood', false)).setRotation(s.angle));
    const pins = level.seesaws.map((s) => prop(s.x, s.y, 'pin', 24, 24, (c) => { ellipse(c, 12, 12, 11, 11, '#6d3f26'); ellipse(c, 12, 11, 7, 7, '#ffd166'); }));
    const nestY = level.nest.y + 20 - NEST_PIC / 2;
    const back = prop(level.nest.x, nestY, 'nest-back', NEST_PIC, NEST_PIC, paintNestBack), front = prop(level.nest.x, nestY, 'nest-front', NEST_PIC, NEST_PIC, paintNestFront);
    this.lavaBombs = g();
    this.keys = level.keys.map((k) => prop(k.x, k.y, `key-${k.label ?? ''}`, KEY_PIC, KEY_PIC, (c) => paintKey(c, k.label)));
    this.tnt = level.tnt.map((t) => prop(t.x, t.y, 'tnt', TNT_PIC, TNT_PIC, paintTnt));
    this.bricks = level.solids.flatMap((s, index) => {
      if (s.mat !== 'brick') return [];
      const [a, , b] = s.outline, w = b.x - a.x, h = b.y - a.y;
      return [{ index, pic: prop((a.x + b.x) / 2, (a.y + b.y) / 2, `bricks-${w}x${h}`, w + 8, h + 8, (c) => paintBricks(c, w, h)) }];
    });
    this.egg = new EggView(this, level.egg.x, level.egg.y, skinById(save.skin), 1, EGG_CENTROID.y);
    this.field = this.add.container(ox, oy, [back, this.breeze, this.ink, this.pen, this.ropes, ...this.bricks.map((b) => b.pic), ...this.tnt, ...this.keys, ...this.movers, ...this.swings, ...this.planks, ...pins, this.egg.root, this.water, front, this.lavaBombs, ...this.fallers]);
    if (level.question) this.askQuestion(level.question);
    this.padlock = null;
    if (level.keys.length) {
      this.padlock = this.add.container(level.nest.x, level.nest.y - 92, [iconImage(this, 0, 2, 'lock', 46, 0x5c3413), iconImage(this, 0, 0, 'lock', 36, 0xffd24a)]);
      this.field.add(this.padlock);
    }
    this.looseInk = []; this.debris = [];
    if (this.sim) this.splitInk();

    this.buildHud(ox, oy);
    this.redrawInk();
    this.syncMoving();
    if (this.sim) { this.egg.idle = false; this.egg.crack(this.sim.damage); if (this.sim.status === 'lost' && !['stuck', 'water', 'locked'].includes(this.sim.reason!)) this.egg.setVisible(false); }
  }

  /** A wooden sign with the level's question. */
  private askQuestion(q: { text: string; x: number; y: number }): void {
    const text = label(this, 0, 0, q.text, 46, '#5c3413', { fontStyle: '800' }), w = Math.ceil((text.width + 70) / 20) * 20;
    this.field.add(this.add.container(q.x, q.y, [panel(this, 0, 0, w, 92, ['#f6d79c', '#dba766'], '#8a5a34'), text]).setAngle(-2));
  }

  private buildHud(ox: number, oy: number): void {
    const { view, level } = this, up = view.portrait, lx = ox - 70, rx = ox + FIELD_W + 70;
    const at = (i: number): [number, number] => (up ? [ox + 86 + i * 152, oy + FIELD_H + 92] : [rx, view.h / 2 - 290 + i * 116]);
    const size = up ? 112 : 100;
    const tool = (i: number, icon: ConstructorParameters<typeof Button>[3]['icon'], tone: 'blue' | 'violet' | 'pink', run: () => void) => new Button(this, ...at(i), { icon, tone, w: size, h: size }, run);
    this.tools = {
      pencil: tool(0, 'pencil', 'violet', () => this.pickTool('pencil')),
      eraser: tool(1, 'eraser', 'violet', () => this.pickTool('eraser')),
      undo: tool(2, 'undo', 'blue', () => { this.drawing.undo(); this.changed(); }),
      reset: tool(3, 'reset', 'pink', () => { this.drawing.clear(); audio.play('erase'); this.changed(); }),
    };
    this.playButton = up ? new Button(this, ox + 760, oy + FIELD_H + 88, { icon: 'play', tone: 'green', w: 232, h: 134 }, () => this.togglePlay())
      : new Button(this, rx, view.h / 2 + 208, { icon: 'play', tone: 'green', w: 128, h: 150 }, () => this.togglePlay());

    const pauseAt: [number, number] = up ? [ox + 70, oy - 76] : [lx, oy + 66];
    new Button(this, ...pauseAt, { icon: 'pause', tone: 'yellow', w: size - 4, h: size - 4 }, () => this.openPause());
    this.hintButton = new Button(this, ...(up ? [ox + FIELD_W - 70, oy - 76] as const : [lx, oy + FIELD_H - 66] as const), { icon: 'hint', tone: 'yellow', w: size - 4, h: size - 4 }, () => { this.hintShown = true; this.redrawInk(); });
    this.hintButton.root.setVisible(this.failures >= 2);

    const world = WORLDS.find((w) => w.levels.includes(level));
    const name = world ? `${WORLDS.indexOf(world) + 1}-${world.levels.indexOf(level) + 1}` : 'Daily';
    this.meter = up ? new InkMeter(this, view.w / 2, oy - 52, 560, false, this.plan, this.budget) : new InkMeter(this, lx, view.h / 2 + 34, 400, true, this.plan, this.budget);
    if (up) title(this, view.w / 2, oy - 106, `${name}  ${level.name}`, 40); else title(this, lx, oy + 152, name, 40);
    this.linesLeftText = title(this, this.playButton.root.x, this.playButton.root.y - (up ? 88 : 96), '', 26, '#ffe07a');
    this.triesText = this.args.mode === 'challenge' ? title(this, up ? view.w / 2 : lx, up ? oy - 12 : oy + 196, '', 26, '#ffe07a') : null;

    this.tip = null;
    if (this.phase === 'draw' && !this.drawing.strokes.length) {
      const text = label(this, 0, 0, up ? level.tip : `${level.name}: ${level.tip}`, 27, DARK, { wordWrap: { width: 700 } });
      // Kept clear of the egg when it starts in the middle of the top edge.
      const low = level.egg.y < 150 && level.egg.x > 80 && level.egg.x < 820;
      this.tip = this.add.container(view.w / 2, low ? oy + FIELD_H - 24 - text.height / 2 : oy + 14 + text.height / 2, [panel(this, 0, 0, Math.ceil((text.width + 70) / 20) * 20, Math.ceil(text.height / 10) * 10 + 26), text]);
    }
    this.refreshHud();
  }

  private refreshHud(): void {
    const drawing = this.phase === 'draw', any = this.drawing.strokes.length > 0, more = this.linesNeeded - this.drawing.strokes.length;
    this.linesLeftText?.setText(drawing && any && more > 0 ? `${more} more ${more === 1 ? 'line' : 'lines'}` : '');
    this.tools.pencil.setTone(this.tool === 'pencil' ? 'violet' : 'grey').setEnabled(this.phase !== 'over');
    this.tools.eraser.setTone(this.tool === 'eraser' ? 'violet' : 'grey').setEnabled(drawing);
    this.tools.undo.setEnabled(drawing && this.drawing.canUndo);
    this.tools.reset.setEnabled(drawing && any);
    this.playButton.setFace(drawing ? 'play' : 'stop').setTone(drawing ? 'green' : 'pink');
    this.meter.set(this.drawing.remaining / this.budget);
    this.triesText?.setText(`${this.triesLeft} ${this.triesLeft === 1 ? 'try' : 'tries'}`);
  }

  private redrawInk(): void {
    this.ink.clear();
    // Lines meant for later stay on show while the egg is moving.
    if (this.hintShown) this.level.solution.forEach((s, i) => { if (this.phase === 'draw' || this.level.solutionAt?.[i]) for (const line of drawSolution(this.level, [s]).strokes) drawHint(this.ink, line); });
    if (this.phase === 'draw') this.trail.forEach((p, i) => { if (i % 5 === 0) this.ink.fillStyle(0xffffff, 0.45).fillCircle(p.x, p.y, 3); });
    const held = this.drawing.anchored();
    this.drawing.strokes.forEach((s, i) => { if (held[i] || !this.sim) drawInk(this.ink, s, held[i]); });
  }

  private splitInk(): void {
    for (const l of this.sim!.loose.slice(this.looseInk.length)) {
      const g = this.add.graphics();
      drawInk(g, this.drawing.strokes[l.index], false, l.origin);
      this.field.addAt(g, 3);
      this.looseInk.push(g);
    }
  }

  // ---------------------------------------------------------------- input

  private bindInput(): void {
    const at = (p: Phaser.Input.Pointer): Pt => ({ x: p.x / this.view.zoom - this.field.x, y: p.y / this.view.zoom - this.field.y });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => {
      if (over.length || this.phase === 'over' || this.dialog || this.pointer !== null) return;
      audio.unlock();
      this.pointer = p.id;
      if (this.tool === 'eraser') { this.rub(at(p)); return; }
      this.hideTip();
      if (this.sim) this.drawing.followEgg(this.sim.egg.position);
      this.linesBefore = this.drawing.strokes.length;
      this.drawing.begin(at(p));
      this.sketch();
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id !== this.pointer) return;
      if (this.tool === 'eraser') { this.rub(at(p)); return; }
      const count = this.drawing.strokes.length, hadInk = this.drawing.remaining > 1;
      if (this.sim) this.drawing.followEgg(this.sim.egg.position);
      if (this.drawing.move(at(p)) > 0) audio.play('draw');
      if (this.drawing.strokes.length !== count) this.inkDried();
      if (hadInk && this.drawing.remaining <= 1) toast(this, this.view, 'Out of ink! Undo or erase to get some back.');
      this.sketch();
    });
    const lift = (p: Phaser.Input.Pointer) => {
      if (p.id !== this.pointer) return;
      this.pointer = null;
      if (this.tool !== 'pencil') return;
      this.drawing.end();
      this.inkDried();
      this.warnLoose();
      const drew = this.drawing.strokes.length > this.linesBefore;
      if (this.phase === 'draw' && drew && this.drawing.strokes.length >= this.linesNeeded) this.togglePlay();
    };
    this.input.on('pointerup', lift);
    this.input.on('pointerupoutside', lift);
    const keys: Record<string, () => void> = {
      SPACE: () => this.togglePlay(),
      Z: () => { if (this.phase === 'draw') { this.drawing.undo(); this.changed(); } },
      R: () => { if (this.phase === 'draw') { this.drawing.clear(); this.changed(); } },
      ESC: () => (this.paused ? this.closePause() : this.openPause()),
    };
    for (const [k, run] of Object.entries(keys)) this.input.keyboard?.on(`keydown-${k}`, () => { if (this.pointer === null && (!this.dialog || this.paused && k === 'ESC')) run(); });
  }

  /** A line is finished: show it and, if the egg is on its way, make it solid. */
  private inkDried(): void {
    if (this.sim && this.phase === 'run') { this.sim.addInk(this.drawing.strokes.slice(this.inkInPlay)); this.inkInPlay = this.drawing.strokes.length; this.splitInk(); }
    this.changed();
  }

  private sketch(): void {
    this.pen.clear();
    const cur = this.drawing.current;
    if (cur) { drawInk(this.pen, cur, true); const e = this.egg.root, tip = cur[cur.length - 1]; this.egg.lookAt(tip.x - e.x, tip.y - e.y); }
    this.meter.set(this.drawing.remaining / this.budget);
  }

  private rub(p: Pt): void { if (this.drawing.eraseAt(p)) { audio.play('erase'); this.changed(); } }

  private changed(): void { this.pen.clear(); this.redrawInk(); this.refreshHud(); }

  private pickTool(t: 'pencil' | 'eraser'): void { this.tool = t; this.refreshHud(); }

  private hideTip(): void {
    const t = this.tip;
    this.tip = null;
    if (t) this.tweens.add({ targets: t, alpha: 0, y: '-=20', duration: 180, onComplete: () => t.destroy() });
  }

  private warnLoose(): void {
    if (this.warnedLoose || this.level.id === 'forest-2' || this.drawing.anchored().every(Boolean)) return;
    this.warnedLoose = true;
    toast(this, this.view, 'Orange ink is loose, so it will fall!');
  }

  // ---------------------------------------------------------------- playing

  private togglePlay(): void {
    if (this.dialog || this.phase === 'over') return;
    if (this.phase === 'run') { this.backToDrawing(); return; }
    this.drawing.end();
    this.pointer = null;
    this.tool = 'pencil';
    this.hideTip();
    this.attempts++;
    this.triesLeft--;
    save.stats.launches++;
    this.sim = new Simulation(this.level, this.drawing.strokes, this.args.mode === 'perfect');
    this.inkInPlay = this.drawing.strokes.length;
    this.phase = 'run';
    this.lag = 0; this.shownDamage = 0; this.screamed = false;
    this.trail = [];
    this.egg.idle = false;
    this.egg.feel('brave');
    audio.play('launch');
    this.splitInk();
    this.changed();
  }

  private backToDrawing(): void {
    if (this.args.mode === 'challenge' && this.triesLeft <= 0) { this.triesLeft = TRIES; this.drawing.clear(); }
    this.sim = null;
    this.phase = 'draw';
    this.ending = null;
    this.pointer = null;
    this.drawing.cancel();
    this.drawing.followEgg(this.level.egg);
    for (const p of [...this.keys, ...this.tnt, ...this.bricks.map((b) => b.pic)]) p.setVisible(true).setTint(0xffffff);
    this.dialog?.close(); this.dialog = null;
    for (const o of [...this.looseInk, ...this.debris]) o.destroy();
    this.looseInk = []; this.debris = [];
    this.level.fallers.forEach((f, i) => this.fallers[i].setPosition(f.x, f.y).setRotation(0));
    this.level.seesaws.forEach((s, i) => this.planks[i].setRotation(s.angle));
    this.egg.root.destroy();
    this.egg = new EggView(this, this.level.egg.x, this.level.egg.y, skinById(save.skin), 1, EGG_CENTROID.y);
    this.field.addAt(this.egg.root, this.field.getIndex(this.water));
    this.hintButton.root.setVisible(this.failures >= 2);
    this.syncMoving();
    this.changed();
  }

  update(time: number, ms: number): void {
    const dt = Math.min(ms, 50) / 1000;
    if (!this.field?.active) return;
    this.meter.update(dt);
    this.paintAir(time / 1000);
    if (this.paused) return;
    if (this.phase !== 'over') this.seconds += dt;
    if (this.phase === 'run' && this.sim) this.advance(this.sim, this.drawing.current ? dt * SLOW : dt);
    this.egg.update(dt);
  }

  private advance(sim: Simulation, dt: number): void {
    // The line being drawn holds the egg up as it grows.
    const cur = this.drawing.current, size = cur?.length ?? 0;
    if (size !== this.wetSize) { this.wetSize = size; sim.setWet(cur); }
    this.lag += dt * 1000;
    while (this.lag >= STEP_MS && sim.status === 'running') {
      sim.step();
      this.lag -= STEP_MS;
      if (Math.round(sim.time * 120) % 5 === 0) this.trail.push({ ...sim.egg.position });
    }
    this.react(sim);
    const p = sim.egg.position, k = this.lag / STEP_MS, v = sim.egg.velocity;
    // Shown between two physics steps, so motion is smooth at any refresh rate.
    this.egg.place(p.x - v.x * 0.5 * (1 - k), p.y - v.y * 0.5 * (1 - k), sim.egg.angle);
    if (sim.speed > 420) this.egg.stretch(Math.atan2(v.y, v.x), Math.min(0.16, sim.speed / 6000));
    this.syncMoving();
    if (sim.status === 'won') this.onWin(sim);
    else if (sim.status === 'lost') this.onLoss(sim);
  }

  private react(sim: Simulation): void {
    this.showHappenings(sim);
    const { egg } = this, v = sim.egg.velocity, p = sim.egg.position, n = this.level.nest;
    for (const hit of sim.impacts.splice(0)) {
      const power = Math.min(1, hit.speed / 700);
      if (hit.speed > 70) { egg.hit(Math.atan2(hit.ny, hit.nx), power); audio.play(hit.surface === 'mushroom' ? 'boing' : hit.surface === 'nest' ? 'nest' : 'thud', power); }
      if (hit.speed > 200) this.puff(hit.x, hit.y, 4 + power * 8, hit.surface === 'snow' || hit.surface === 'ice' ? 0xffffff : 0xf0dfc0);
      if (hit.speed > 330) egg.feel('dizzy', 0.45);
    }
    if (sim.damage > this.shownDamage) {
      this.shownDamage = sim.damage;
      egg.crack(sim.damage);
      audio.play('crack');
      this.cameras.main.shake(110, 0.004);
    }
    const near = Math.hypot(p.x - n.x, p.y - n.y) < 130;
    egg.lookAt(v.x * 12, v.y * 12);
    egg.feel(near ? 'happy' : v.y * 60 > 330 ? 'scared' : 'brave');
    if (v.y * 60 > 430 && !this.screamed && !near) { this.screamed = true; audio.play('eek'); }
  }

  private showHappenings(sim: Simulation): void {
    for (const h of sim.happenings.splice(0)) {
      if (h.kind === 'key') {
        const pic = this.keys[this.level.keys.indexOf(h.key)];
        pic.setVisible(false);
        this.puff(pic.x, pic.y, 16, h.key.wrong ? 0xff6f6f : 0xffe07a, 260);
        audio.play(h.key.wrong ? 'wrong' : 'key');
        if (h.key.label) toast(this, this.view, h.key.wrong ? 'Wrong answer!' : 'Correct!');
      } else if (h.kind === 'boom') this.boom(h.x, h.y);
      else if (h.kind === 'splash') { audio.play('splash'); this.puff(h.x, h.y - 8, 16, 0xbfeaff, 260); }
      else if (h.kind === 'erupt') { audio.play('erupt'); this.puff(h.x, h.y - 10, 7, 0xff9a4d, 170); }
      else this.puff(h.x, h.y, 5, 0xff8a3c, 110);
    }
  }

  private boom(x: number, y: number): void {
    audio.play('boom');
    this.cameras.main.shake(320, 0.012);
    const { key, res } = bake(this, 'blast', 200, 200, (c) => { const r = c.createRadialGradient(100, 100, 5, 100, 100, 98); r.addColorStop(0, '#ffffff'); r.addColorStop(0.35, '#ffe27a'); r.addColorStop(0.7, 'rgba(255,130,60,.85)'); r.addColorStop(1, 'rgba(255,90,60,0)'); c.fillStyle = r; c.fillRect(0, 0, 200, 200); }, 2);
    const flash = this.add.image(x, y, key).setScale(0.3 / res);
    this.field.add(flash);
    this.tweens.add({ targets: flash, scale: (TNT_REACH / 90) / res, alpha: { from: 1, to: 0 }, duration: 420, ease: 'Quad.out', onComplete: () => flash.destroy() });
    this.puff(x, y, 26, 0xffb04d, 420);
    this.puff(x, y, 16, 0x6d5560, 240);
  }

  private syncMoving(): void {
    const t = this.sim?.time ?? 0, { level } = this;
    level.movers.forEach((m, i) => { const p = moverAt(m, t); this.movers[i].setPosition(p.x, p.y); });
    this.ropes.clear();
    level.swings.forEach((s, i) => {
      const p = swingAt(s, t);
      this.ropes.lineStyle(9, 0x5a3a26).lineBetween(s.x, s.y, p.x, p.y).lineStyle(5, 0xd9a866).lineBetween(s.x, s.y, p.x, p.y).fillStyle(0x5a3a26).fillCircle(s.x, s.y, 10).fillStyle(0xffd166).fillCircle(s.x, s.y, 6);
      this.swings[i].setPosition(p.x, p.y).setRotation(-swingAngle(s, t));
    });
    level.seesaws.forEach((s) => this.ropes.lineStyle(14, 0x6d3f26).lineBetween(s.x, s.y, s.x, s.y + 900).lineStyle(7, 0xb57a4b).lineBetween(s.x, s.y, s.x, s.y + 900));
    this.lavaBombs.clear();
    this.padlock?.setVisible(this.sim?.locked ?? true);
    if (!this.sim) return;
    this.sim.keys.forEach((k, i) => { if (k.taken) this.keys[i].setVisible(false); });
    this.sim.tnt.forEach((b, i) => {
      const lit = b.litAt !== null, blink = lit && Math.floor((t - b.litAt!) * 12) % 2 === 0;
      this.tnt[i].setVisible(!b.gone).setTint(blink ? 0xffe08a : 0xffffff);
      if (lit && !b.gone) this.lavaBombs.fillStyle(0xffe07a, 1).fillCircle(b.def.x + 14, b.def.y - 30, 5 + Math.random() * 4).fillStyle(0xffffff, 1).fillCircle(b.def.x + 14, b.def.y - 30, 3);
    });
    for (const b of this.bricks) if (this.sim.blown.has(b.index) && b.pic.visible) { b.pic.setVisible(false); this.puff(b.pic.x, b.pic.y, 24, 0xe08763, 330); }
    for (const b of this.sim.bombs) {
      const { x, y } = b.position, v = b.velocity;
      for (let k = 4; k > 0; k--) this.lavaBombs.fillStyle(0xff7a2e, 0.42 - k * 0.08).fillCircle(x - v.x * k * 1.6, y - v.y * k * 1.6, BOMB_R - k * 1.6);
      this.lavaBombs.fillStyle(0xc93a22).fillCircle(x, y, BOMB_R).fillStyle(0xff9a3c).fillCircle(x, y, BOMB_R - 3).fillStyle(0xffe9a0).fillCircle(x - 3, y - 3, 4);
    }
    this.sim.fallers.forEach((f, i) => {
      // It trembles just before it drops, as a fair warning.
      const shake = !f.dropped && f.def.at - t < 0.6 ? Math.sin(t * 70) * 3 : 0;
      this.fallers[i].setPosition(f.body.position.x + shake, f.body.position.y).setRotation(f.body.angle);
    });
    this.sim.seesaws.forEach((b, i) => this.planks[i].setRotation(b.angle));
    this.sim.loose.forEach((l, i) => this.looseInk[i]?.setPosition(l.body.position.x, l.body.position.y).setRotation(l.body.angle));
  }

  /** Water surfaces and wind, which move even while the player is thinking. */
  private paintAir(t: number): void {
    this.water.clear(); this.breeze.clear();
    for (const h of this.level.hazards) if (h.kind === 'water') this.paintPool(t, h.poly[0].x, h.poly[1].x, h.poly[0].y, h.poly[0].y + 700, 0, false);
    this.level.basins.forEach((b, i) => this.paintPool(t, Math.max(b.x1, -900), Math.min(b.x2, 1800), this.sim?.basins[i].y ?? b.y, Math.min(b.bottom, b.y + 900), b.flow, b.liquid === 'lava', this.sim ? this.sim.basins[i].y > (b.rise?.to ?? b.y) && (b.rise?.key === undefined || this.sim.keys[b.rise.key].taken) : false));
    this.paintGeysers(t);
    this.paintCraters(t);
    if (this.phase === 'draw') this.keys.forEach((k, i) => k.setY(this.level.keys[i].y + Math.sin(t * 2.4 + i) * 4));
    this.level.winds.forEach((w) => {
      const across = Math.abs(w.ax) > Math.abs(w.ay), long = across ? w.w : w.h, wide = across ? w.h : w.w, sign = Math.sign(across ? w.ax : w.ay);
      this.breeze.fillStyle(0xffffff, 0.07).fillRoundedRect(w.x, w.y, w.w, w.h, 30);
      for (let i = 0; i < 16; i++) {
        const lane = ((i * 0.618) % 1) * (wide - 30) + 15, len = 60 + (i % 4) * 22, k = (t * (0.45 + (i % 3) * 0.12) + i * 0.37) % 1;
        const d = k * (long - len), a = Math.sin(k * Math.PI) * 0.6, start = sign > 0 ? d : long - d;
        this.breeze.lineStyle(4, 0xffffff, a).beginPath();
        for (let j = 0; j <= 6; j++) {
          const u = start + sign * (len * j) / 6, v = lane + Math.sin(j * 0.9 + t * 3 + i) * 5;
          const x = w.x + (across ? u : v), y = w.y + (across ? v : u);
          if (j) this.breeze.lineTo(x, y); else this.breeze.moveTo(x, y);
        }
        this.breeze.strokePath();
      }
    });
  }

  private paintPool(t: number, x1: number, x2: number, y: number, bottom: number, flow: number, hot: boolean, filling = false): void {
    const g = this.water, coats = hot ? [[0xffd15c, 1, -3, 1.1], [0xff7a2e, 1, 4, 1.5], [0xe04a26, 0.9, 20, 0.8]] : [[0xb9f0ff, 0.6, -3, 1.6], [0x3aa5de, 0.62, 3, 2.3]];
    const drift = Math.sign(flow) * 3;
    for (const [colour, alpha, lift, speed] of coats) {
      const top = (x: number) => Math.min(bottom, y + lift + Math.sin(x / 24 + t * (drift ? -drift * 1.4 : speed)) * (filling ? 5 : 3));
      g.fillStyle(colour, alpha).beginPath().moveTo(x1, bottom).lineTo(x1, top(x1));
      for (let x = x1 + 10; x < x2; x += 10) g.lineTo(x, top(x));
      g.lineTo(x2, top(x2)).lineTo(x2, bottom).closePath().fillPath();
    }
    const span = x2 - x1, deep = bottom - y, n = Math.min(26, Math.ceil(span / 34));
    for (let i = 0; i < n; i++) {
      const lane = (i * 0.618) % 1;
      if (flow && !hot) {
        // Streaks run with the current.
        const len = 34, x = x1 + 6 + ((((i / n) * span + t * flow * 0.8) % span) + span) % span, end = Math.min(x + len, x2 - 4);
        g.lineStyle(3, 0xffffff, 0.45).lineBetween(x, y + 10 + lane * Math.min(deep - 16, 60), end, y + 10 + lane * Math.min(deep - 16, 60));
      } else {
        const k = (t * (filling ? 0.9 : 0.25) + lane * 3) % 1, by = Math.min(bottom, y + Math.min(deep, 240)) - k * (Math.min(deep, 240) - 8);
        if (by > y + 8) g.fillStyle(hot ? 0xffd98a : 0xffffff, (hot ? 0.75 : 0.4) * (1 - k * 0.5)).fillCircle(x1 + 10 + ((i + 0.5) / n) * (span - 20), by, 2.5 + lane * (hot ? 5 : 3));
      }
    }
  }

  /** A glowing crater marks where lava bombs come from. */
  private paintCraters(t: number): void {
    for (const v of this.level.volcanoes) {
      const g = this.water, glow = 0.5 + Math.sin(t * 5) * 0.15;
      g.fillStyle(0xff7a2e, glow * 0.4).fillEllipse(v.x, v.y - 14, 84, 60);
      g.fillStyle(0x4a2f3f).fillPoints([{ x: v.x - 38, y: v.y + 4 }, { x: v.x - 22, y: v.y - 20 }, { x: v.x + 22, y: v.y - 20 }, { x: v.x + 38, y: v.y + 4 }], true);
      g.fillStyle(0xff7a2e).fillEllipse(v.x, v.y - 20, 44, 13).fillStyle(0xffe07a).fillEllipse(v.x, v.y - 19, 28, 7);
      for (let i = 0; i < 4; i++) { const k = (t * 0.5 + i / 4) % 1; g.fillStyle(0xc9b3c0, 0.35 * (1 - k)).fillCircle(v.x + Math.sin(i * 2 + t) * 8, v.y - 26 - k * 60, 6 + k * 12); }
    }
  }

  private paintGeysers(t: number): void {
    for (const j of this.level.geysers) {
      const g = this.water, power = this.sim ? geyserPower(j, this.sim.time) : 0, h = j.h * power, half = j.w / 2;
      for (let i = 0; i < 6; i++) { const k = (t * 1.3 + i / 6) % 1; g.fillStyle(0xffffff, 0.7 * (1 - k)).fillCircle(j.x - half * 0.7 + (i * half * 1.4) / 5, j.y - k * 34, 4 + (i % 3) * 2); }
      if (h < 10) continue;
      for (const [w, colour, alpha] of [[1, 0x6fd0f0, 0.32], [0.72, 0xa8e8fb, 0.3], [0.36, 0xffffff, 0.22]]) {
        g.fillStyle(colour, alpha).beginPath().moveTo(j.x - half * w * 0.7, j.y);
        for (let k = 0; k <= 12; k++) g.lineTo(j.x - half * w * (0.7 + k * 0.02) + Math.sin(k * 1.1 - t * 14) * 4, j.y - (h * k) / 12);
        for (let k = 12; k >= 0; k--) g.lineTo(j.x + half * w * (0.7 + k * 0.02) + Math.sin(k * 1.3 - t * 14) * 4, j.y - (h * k) / 12);
        g.closePath().fillPath();
      }
      for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2, k = (t * 1.8 + i * 0.27) % 1; g.fillStyle(0xe4f9ff, 0.85 * (1 - k)).fillCircle(j.x + a * (half + k * 34), j.y - h - 12 + k * k * 74 - (1 - Math.abs(a)) * 12, 9 - k * 4); }
    }
  }

  private puff(x: number, y: number, count: number, tint: number, speed = 120): void {
    const { key, res } = bake(this, 'puff', 20, 20, (c) => ellipse(c, 10, 10, 9, 9, '#ffffff'));
    const e = this.add.particles(x, y, key, { speed: { min: speed * 0.2, max: speed }, lifespan: 460, scale: { start: 0.8 / res, end: 0 }, alpha: { start: 0.9, end: 0 }, tint, emitting: false, gravityY: -40 });
    this.field.add(e);
    e.explode(Math.round(count));
    this.time.delayedCall(700, () => e.destroy());
  }

  private confetti(): void {
    const { key, res } = bake(this, 'paper', 12, 18, (c) => { c.fillStyle = '#fff'; c.fillRect(1, 1, 10, 16); });
    const e = this.add.particles(this.level.nest.x, this.level.nest.y - 60, key, {
      speed: { min: 260, max: 760 }, angle: { min: -140, max: -40 }, gravityY: 900, lifespan: 2300, rotate: { start: 0, end: 720 },
      scale: { min: 0.6 / res, max: 1.1 / res }, tint: [0xff7f9f, 0xffd166, 0x7ee081, 0x6cc5ff, 0xb79bff], alpha: { start: 1, end: 0.4 }, emitting: false,
    });
    this.field.add(e);
    e.explode(70);
    this.time.delayedCall(2600, () => e.destroy());
  }

  // ---------------------------------------------------------------- endings

  /** A line still being drawn when the run ends does not count. */
  private dropPen(): void { this.pointer = null; this.wetSize = 0; this.drawing.cancel(); this.pen.clear(); }

  private onWin(sim: Simulation): void {
    this.phase = 'over';
    this.dropPen();
    const ink = this.drawing.used, { mode } = this.args;
    const now: Result = { stars: starsFor(ink, this.plan), score: scoreFor(ink, this.plan, sim.damage, this.seconds), ink: Math.round(ink), time: Math.round(this.seconds), attempts: this.attempts };
    const book = mode === 'daily' ? save.daily : save.results[mode], key = mode === 'daily' ? this.args.day! : this.level.id;
    const before = new Set(SKINS.filter((s) => isUnlocked(s, save)).map((s) => s.id));
    const { result, best } = mergeResult(book[key], now);
    book[key] = result;
    save.stats.wins++; save.stats.ink += now.ink; save.stats.seconds += now.time;
    persist();
    const fresh = SKINS.find((s) => isUnlocked(s, save) && !before.has(s.id));

    this.egg.feel('joy');
    this.tweens.add({ targets: this.egg.root, y: '-=26', duration: 200, yoyo: true, repeat: 1, ease: 'Quad.out' });
    this.tweens.addCounter({ from: 0, to: 1, duration: 260, onUpdate: (t) => this.egg.place(this.egg.root.x, this.egg.root.y, lerp(sim.egg.angle, Math.round(sim.egg.angle / (Math.PI * 2)) * Math.PI * 2, t.getValue() ?? 1)) });
    audio.play('chirp');
    this.confetti();
    this.refreshHud();
    this.time.delayedCall(250, () => audio.play('win'));
    this.time.delayedCall(1000, () => { this.ending = () => this.openWin(now, best, sim.damage, fresh?.name); if (!this.dialog) this.ending(); });
  }

  private onLoss(sim: Simulation): void {
    this.phase = 'over';
    this.dropPen();
    this.failures++;
    const why = sim.reason!, p = { ...this.egg.root } as unknown as Pt;
    if (why === 'broken') save.stats.breaks++;
    persist();
    if (why === 'lava') { audio.play('sizzle'); this.puff(p.x, p.y, 20, 0x5a4650, 170); this.puff(p.x, p.y, 14, 0xffa04d, 260); this.egg.setVisible(false); }
    else if (why === 'broken' || why === 'blast' || why === 'spikes' || why === 'thorns') { audio.play('break'); this.shatter(p); }
    else { this.egg.feel('sad'); audio.play(why === 'cracked' ? 'crack' : 'lose'); }
    this.refreshHud();
    this.time.delayedCall(850, () => { this.ending = () => this.openLoss(why); if (!this.dialog) this.ending(); });
  }

  /** The shell pops in two and leaves a rather put-out yolk. */
  private shatter(p: Pt): void {
    this.egg.setVisible(false);
    this.cameras.main.shake(180, 0.007);
    this.puff(p.x, p.y, 14, 0xffffff, 220);
    const skin = skinById(save.skin);
    for (const side of [-1, 1] as const) {
      const half = picture(this, p.x, p.y, `half-${skin.id}-${side}`, EGG_PIC, EGG_PIC, (c) => paintShellHalf(c, skin, side));
      this.field.add(half); this.debris.push(half);
      this.tweens.add({ targets: half, x: p.x + side * 52, rotation: side * 1.3, duration: 480, ease: 'Quad.out' });
      this.tweens.add({ targets: half, y: { from: p.y - 8, to: p.y - 46 }, duration: 230, yoyo: true, ease: 'Quad.out' });
    }
    const yolk = picture(this, p.x, p.y + 8, 'yolk', 90, 60, (c) => {
      ellipse(c, 45, 38, 42, 17, 'rgba(255,255,255,.92)'); ellipse(c, 45, 32, 20, 17, '#ffb52e'); ellipse(c, 38, 25, 6, 4, '#ffe49a', -0.5);
      c.strokeStyle = '#5a3426'; c.lineWidth = 2.6;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(45 + s * 9, 28); c.lineTo(45 + s * 4, 31); c.lineTo(45 + s * 9, 34); c.stroke(); }
      c.beginPath(); c.arc(45, 42, 4, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    });
    this.field.add(yolk); this.debris.push(yolk);
    this.tweens.add({ targets: yolk, scaleX: { from: 0, to: yolk.scaleX }, scaleY: { from: 0, to: yolk.scaleY }, duration: 420, ease: 'Back.out' });
  }

  private leave(): void {
    if (this.args.mode === 'daily') this.go('Daily');
    else this.go('Levels', { mode: this.args.mode, world: WORLDS.findIndex((w) => w.levels.includes(this.level)) });
  }

  private openWin(r: Result, best: boolean, damage: number, outfit?: string): void {
    const d = this.dialog = new Dialog(this, this.view, 620, 560, damage === 0 ? 'Perfect landing!' : 'Safe and sound!', '#a9f07a');
    for (let i = 0; i < 3; i++) {
      const y = i === 1 ? -168 : -150, dim = star(this, (i - 1) * 142, y, i === 1 ? 140 : 116, false);
      d.add(dim);
      if (i >= r.stars) continue;
      const lit = star(this, dim.x, y, i === 1 ? 140 : 116, true), s = lit.scale;
      d.add(lit.setScale(0));
      this.tweens.add({ targets: lit, scale: s, angle: { from: -60, to: 0 }, delay: 260 + i * 230, duration: 380, ease: 'Back.out', onStart: () => audio.play('star', i / 2) });
    }
    d.add(label(this, 0, -42, `${r.score.toLocaleString('en')}`, 66, '#ef6f94', { fontStyle: '800' }), label(this, 0, 6, best ? 'New best score!' : 'points', 28, DARK));
    const facts: [string, string][] = [['Ink', `${r.ink}`], ['Time', `${r.time}s`], ['Tries', `${r.attempts}`]];
    facts.forEach(([k, v], i) => d.add(label(this, (i - 1) * 170, 62, v, 36, DARK, { fontStyle: '800' }), label(this, (i - 1) * 170, 94, k, 24, '#9a7f8f')));
    if (outfit) { d.add(label(this, 0, 134, `New outfit unlocked: ${outfit}!`, 28, '#7a5fe0', { fontStyle: '800' })); this.time.delayedCall(1000, () => audio.play('unlock')); }

    const i = LEVELS.indexOf(this.level), next = this.args.mode === 'daily' ? undefined : LEVELS[i + 1];
    const open = next && (this.args.mode === 'classic' || save.results.classic[next.id]);
    const retry = new Button(this, -205, 208, { icon: 'reset', tone: 'yellow', w: 110, h: 100 }, () => this.scene.restart(this.args));
    const list = new Button(this, -80, 208, { icon: 'grid', tone: 'blue', w: 110, h: 100 }, () => this.leave());
    d.add(retry.root, list.root);
    if (open) d.add(new Button(this, 130, 208, { icon: 'next', text: 'Next', tone: 'green', w: 270, h: 110 }, () => { void platform.breakpoint().then(() => this.go('Game', { mode: this.args.mode, levelId: next.id })); }).pulse().root);
    else if (this.args.mode === 'daily') d.add(new Button(this, 130, 208, { text: 'Share', icon: 'heart', tone: 'pink', w: 270, h: 110 }, () => void this.share(r)).root);
    else d.add(new Button(this, 130, 208, { text: 'Done', icon: 'tick', tone: 'green', w: 270, h: 110 }, () => this.leave()).root);
  }

  private async share(r: Result): Promise<void> {
    const text = `${GAME_TITLE} daily puzzle, ${this.args.day}: ${'⭐'.repeat(r.stars)} ${r.score} points`;
    try {
      if (navigator.share) { await navigator.share({ text, url: location.href }); return; }
      await navigator.clipboard.writeText(`${text} ${location.href}`);
      toast(this, this.view, 'Copied! Paste it to a friend.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast(this, this.view, 'Sharing is not available here.');
    }
  }

  private openLoss(why: LossReason): void {
    const out = this.args.mode === 'challenge' && this.triesLeft <= 0;
    const [head, line] = LOSS[why];
    const d = this.dialog = new Dialog(this, this.view, 600, 400, out ? 'Out of tries!' : head, '#ff9fb0');
    d.add(label(this, 0, -78, out ? 'Start again with a clean page.' : line, 32, DARK, { wordWrap: { width: 500 } }));
    d.add(label(this, 0, -18, this.failures >= 2 ? 'Tap the bulb to see one way through.' : `${EGG_NAME} believes in you!`, 27, '#9a7f8f'));
    d.add(new Button(this, -190, 96, { icon: 'grid', tone: 'blue', w: 110, h: 104 }, () => this.leave()).root);
    if (this.failures >= 2) d.add(new Button(this, -62, 96, { icon: 'hint', tone: 'yellow', w: 110, h: 104 }, () => { this.hintShown = true; this.backToDrawing(); }).root);
    d.add(new Button(this, this.failures >= 2 ? 130 : 70, 96, { icon: 'reset', text: 'Try again', size: 36, tone: 'green', w: this.failures >= 2 ? 250 : 350, h: 114 }, () => this.backToDrawing()).pulse().root);
  }

  private openPause(): void {
    if (this.dialog) return;
    this.paused = true;
    if (this.pointer !== null) { this.pointer = null; this.drawing.end(); this.inkDried(); }
    const d = this.dialog = new Dialog(this, this.view, 540, 480, 'Paused');
    d.add(label(this, 0, -158, this.level.name, 32, DARK));
    d.add(new Button(this, 0, -74, { icon: 'play', text: 'Resume', tone: 'green', w: 400, h: 108 }, () => this.closePause()).root);
    d.add(new Button(this, -105, 42, { icon: 'reset', text: 'Restart', size: 30, tone: 'yellow', w: 200, h: 96 }, () => this.scene.restart(this.args)).root);
    d.add(new Button(this, 105, 42, { icon: 'grid', text: 'Levels', size: 30, tone: 'blue', w: 200, h: 96 }, () => this.leave()).root);
    const toggle = (x: number, key: 'music' | 'sound') => {
      const b: Button = new Button(this, x, 154, { icon: key, tone: save[key] ? 'violet' : 'grey', w: 110, h: 96 }, () => { save[key] = !save[key]; persist(); audio.applySettings(); b.setTone(save[key] ? 'violet' : 'grey'); });
      return b.root;
    };
    d.add(toggle(-70, 'music'), toggle(70, 'sound'));
  }

  private closePause(): void {
    this.paused = false;
    this.dialog?.close();
    this.dialog = null;
    if (this.ending) this.ending();
  }

  private dropTerrain(): void {
    if (this.terrainKey && this.textures.exists(this.terrainKey)) this.textures.remove(this.terrainKey);
    this.terrainKey = '';
  }
}
