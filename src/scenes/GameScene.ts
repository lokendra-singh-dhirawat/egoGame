import type Phaser from 'phaser';
import { audio, type Sound } from '../audio/AudioEngine';
import { GAME_TITLE } from '../config';
import { Parallax } from '../entities/Backdrop';
import { EggView } from '../entities/EggView';
import { WorldView } from '../entities/WorldView';
import { LEVELS, WORLDS } from '../levels';
import { dailyLevel } from '../levels/daily';
import type { Level } from '../levels/types';
import { INK_BOTTLE, STEP_MS, SURFACES, type SurfaceName } from '../physics/constants';
import { Simulation, type LossReason } from '../physics/Simulation';
import { ellipse, picture } from '../render/bake';
import { EGG_PIC, paintShellHalf } from '../render/egg';
import { Controls } from '../systems/Controls';
import { Drawing, INK_RULES } from '../systems/Drawing';
import { Follow } from '../systems/Follow';
import { Journey } from '../systems/Journey';
import { platform } from '../systems/platform';
import { MAPS_REV, mergeResult, persist, save, type Mode, type Result } from '../systems/save';
import { goalsOf, scoreFor, starsOf, timeLimit, type Run } from '../systems/scoring';
import { isUnlocked, skinById, SKINS } from '../systems/skins';
import { toast, type Dialog } from '../ui/dialog';
import { Hud, insetsFor, type HudAction } from '../ui/Hud';
import { lossDialog, pauseDialog, winDialog } from '../ui/results';
import { DARK, iconImage, label, panel } from '../ui/widgets';
import { clamp, dist, lerp, type Pt } from '../utils/geometry';
import { BaseScene } from './BaseScene';

export interface GameArgs { mode: Mode; levelId?: string; day?: string; again?: boolean }

const LIVES = 3;
/** The world slows down while the pencil is on the page, so there is time to think. */
const SLOW = 0.35;
/** Failures before the bulb appears; it also appears after this many seconds without getting any further. */
const HINT_FAILS = 2, HINT_WAIT = 40;
const INTRO = 2.6;
const DUST: Partial<Record<SurfaceName, number>> = { snow: 0xffffff, ice: 0xe2f6ff, sand: 0xf6d79c, mud: 0x6b4f38, cloud: 0xffffff, moon: 0xd9cdf2, ink: 0xb7a8ff };
const SOUND: Partial<Record<string, Sound>> = { coin: 'coin', gem: 'gem', bottle: 'bottle', key: 'key', checkpoint: 'flag', hop: 'hop', spring: 'boing', splash: 'splash', crumble: 'crumble', crate: 'crate', plate: 'plate', door: 'door' };
const SPARK: Partial<Record<string, [count: number, tint: number]>> = { coin: [5, 0xffe07a], gem: [18, 0xff9ac8], bottle: [14, 0xb7a8ff], key: [16, 0xffe07a], checkpoint: [18, 0x9be86a], splash: [16, 0xbfeaff], crate: [16, 0xd9a066], crumble: [6, 0xcbb394], spring: [8, 0xffc49a] };

/** One attempt at a level: joins the simulation, the player's hands and the picture. */
export class GameScene extends BaseScene<GameArgs> {
  private level!: Level;
  private sim!: Simulation;
  private drawing!: Drawing;
  private journey!: Journey;
  private follow!: Follow;
  private controls!: Controls;
  private world!: WorldView;
  private parallax!: Parallax;
  private hud!: Hud;
  private egg!: EggView;
  private tip: Phaser.GameObjects.Container | null = null;
  private dialog: Dialog | null = null;

  private phase: 'intro' | 'play' | 'fail' | 'won' = 'play';
  private paused = false;
  private tool: 'pencil' | 'eraser' = 'pencil';
  /** The finger that is drawing. */
  private pointer: number | null = null;
  private lag = 0;
  private intro = 0;
  private failures = 0;
  private lives = LIVES;
  private hintShown = false;
  private waited = 0;
  private shownDamage = 0;
  private wetSize = 0;
  private dustIn = 0;
  private stillFor = 0;
  private warnedLoose = false;
  /** Whether the portal has been told that play is on. */
  private told = false;
  /** Waiting to hear whether there is an advert. */
  private asking = false;
  private debris: Phaser.GameObjects.GameObject[] = [];
  /** Shows a newcomer how to draw the first bridge of the first level. */
  private coach: { path: Pt[]; pencil: Phaser.GameObjects.Image; spoken: boolean } | null = null;
  private coached = 0;
  /** What to show once a run has ended; kept so that a resize can show it again. */
  private ending: (() => void) | null = null;

  constructor() { super('Game'); }

  protected build(): void {
    const { mode, levelId, day, again } = this.args;
    this.level = mode === 'daily' ? dailyLevel(day!) : LEVELS.find((l) => l.id === levelId)!;
    this.sim = new Simulation(this.level, mode === 'perfect');
    this.drawing = new Drawing(this.level, mode === 'challenge' ? INK_RULES.tight : INK_RULES.normal);
    this.journey = new Journey(this.level);
    Object.assign(this, { phase: again ? 'play' : 'intro', intro: 0, tool: 'pencil', pointer: null, dialog: null, tip: null, paused: false, lag: 0, failures: 0, lives: LIVES, hintShown: false, waited: 0, shownDamage: 0, wetSize: 0, stillFor: 0, warnedLoose: false, told: false, asking: false, coach: null, coached: 0, ending: null, debris: [] });
    save.stats.launches++;

    audio.playMusic(this.level.theme);
    this.controls = new Controls(this, (p) => ({ x: p.x / this.view.zoom, y: p.y / this.view.zoom }));
    this.layout();
    this.bindInput();
    const away = () => { if (this.phase === 'play' || this.phase === 'intro') this.openPause(); };
    this.game.events.on('hidden', away); this.game.events.on('held', away);
    this.events.once('shutdown', () => { this.game.events.off('hidden', away); this.game.events.off('held', away); audio.roll(0); if (this.told) platform.gameplayStop(); this.world.destroy(); });
  }

  /** Rebuilds the picture for the new window; the level carries on where it was. */
  protected onResize(): void {
    this.dialog = null;
    this.dropPen();
    this.controls.release();
    this.world.destroy();
    this.tweens.killAll();
    this.children.removeAll(true);
    this.layout();
    if (this.paused) { this.paused = false; this.openPause(); } else this.ending?.();
  }

  // ---------------------------------------------------------------- picture

  private layout(): void {
    const { view, level, sim } = this, { mode } = this.args;
    this.parallax = new Parallax(this, view, level.theme, level.mood);
    this.follow = new Follow(level, view, insetsFor(view));
    this.follow.setZoom(save.zoom);
    this.world = new WorldView(this, level, view.zoom * this.follow.base * 1.05);
    this.world.attach(sim);
    this.egg = new EggView(this, sim.egg.position.x, sim.egg.position.y, skinById(save.skin));
    this.egg.crack(sim.damage);
    this.world.stage.add(this.egg.root);
    if (level.mood === 'night' || level.theme === 'cave' || level.theme === 'haunted') {
      picture(this, view.w / 2, view.h / 2, `vignette-${Math.round(view.w)}x${Math.round(view.h)}`, view.w, view.h, (c) => { const { w, h } = view, r = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.hypot(w, h) * 0.56); r.addColorStop(0, 'rgba(18,10,45,0)'); r.addColorStop(1, 'rgba(18,10,45,.6)'); c.fillStyle = r; c.fillRect(0, 0, w, h); }, 0.4);
    }
    const w = WORLDS.findIndex((x) => x.levels.includes(level)), name = w >= 0 ? `Level ${w + 1}-${WORLDS[w].levels.indexOf(level) + 1}` : 'Daily';
    this.hud = new Hud(this, view, level, this.journey, name, mode === 'challenge', (a) => this.act(a));
    this.controls.usePads(this.hud.pads);

    this.tip = null;
    if (this.phase !== 'won' && sim.time < 4) this.say(`${level.name}\n${level.tip}`);
    // Until the first level has been won, a pencil shows where its first bridge goes.
    this.coach = mode === 'classic' && level === LEVELS[0] && !save.results.classic[level.id] && this.phase !== 'won'
      ? { path: level.lines[0].pts, pencil: iconImage(this, 0, 0, 'pencil', 84, 0x6a53d9).setOrigin(0.5, 1).setVisible(false), spoken: false } : null;
    if (this.coach) this.world.stage.add(this.coach.pencil);
    this.follow.jump(this.phase === 'intro' ? level.nest : sim.egg.position);
    if (this.phase === 'fail') this.egg.setVisible(false);
    this.redrawInk();
    this.show(0);
  }

  private say(words: string): void {
    const { view } = this, text = label(this, 0, 0, words, 27, DARK, { wordWrap: { width: view.portrait ? 640 : 700 } });
    this.tip = this.add.container(view.w / 2, (view.portrait ? 320 : 180), [panel(this, 0, 0, Math.ceil((text.width + 70) / 20) * 20, Math.ceil(text.height / 10) * 10 + 26), text]);
  }

  /** Puts everything where it belongs for this frame. */
  private show(dt: number): void {
    const { sim, follow, world } = this, o = follow.offset, p = sim.egg.position, k = this.lag / STEP_MS, v = sim.egg.velocity;
    // Shown between two physics steps, so motion is smooth at any refresh rate.
    if (this.phase === 'play' || this.phase === 'intro') this.egg.place(p.x - v.x * 0.5 * (1 - k), p.y - v.y * 0.5 * (1 - k), sim.egg.angle, sim.grounded ? sim.normal : undefined);
    world.root.setPosition(o.x, o.y).setScale(follow.scale);
    world.update(dt, sim, follow.box);
    const s = follow.share;
    this.parallax.scroll(s.x, s.y);
    this.hud.update(dt, { coins: sim.coins.filter(Boolean).length, gems: sim.gems, seconds: sim.time, limit: timeLimit(this.level), ink: this.drawing.share, lives: this.lives, checkpoint: sim.checkpoint, tool: this.tool, undo: this.drawing.canUndo });
  }

  private redrawInk(): void { this.world.showInk(this.drawing.strokes, this.drawing.anchored(), this.sim, this.hintShown ? this.level.lines.map((l) => l.pts) : this.coach?.pencil.visible ? [this.coach.path] : []); }

  // ---------------------------------------------------------------- input

  private worldAt(p: Phaser.Input.Pointer): Pt { return this.follow.toWorld({ x: p.x / this.view.zoom, y: p.y / this.view.zoom }); }

  private bindInput(): void {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => {
      audio.unlock();
      this.skipIntro();
      if (over.length || this.phase !== 'play' || this.dialog || this.pointer !== null) return;
      this.pointer = p.id;
      if (this.tool === 'eraser') { this.rub(this.worldAt(p)); return; }
      this.hideTip();
      this.drawing.begin(this.worldAt(p), this.sim.egg.position);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.id === this.pointer) this.guide(p); });
    const lift = (p: Phaser.Input.Pointer) => {
      if (p.id !== this.pointer) return;
      this.pointer = null;
      if (this.tool !== 'pencil') return;
      this.drawing.end();
      this.inkDried();
    };
    this.input.on('pointerup', lift);
    this.input.on('pointerupoutside', lift);
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { if (!this.dialog) this.zoomTo(dy > 0 ? 1 : save.zoom === 1 ? 0 : 2); });
    const keys: Record<string, () => void> = {
      ESC: () => (this.paused ? this.closePause() : this.openPause()), P: () => (this.paused ? this.closePause() : this.openPause()),
      Z: () => this.act('undo'), E: () => this.act(this.tool === 'eraser' ? 'pencil' : 'eraser'), C: () => this.act('zoom'), R: () => this.act('restart'),
      ENTER: () => this.dialog?.main?.(), SPACE: () => this.dialog?.main?.(),
    };
    for (const [k, run] of Object.entries(keys)) this.input.keyboard?.on(`keydown-${k}`, () => { this.skipIntro(); if (!this.dialog || 'ESC P ENTER SPACE'.includes(k)) run(); });
  }

  /** The pencil or eraser has moved, or the world has moved beneath it. */
  private guide(p: Phaser.Input.Pointer): void {
    if (this.phase !== 'play' || this.paused) return;
    if (this.tool === 'eraser') { this.rub(this.worldAt(p)); return; }
    const count = this.drawing.strokes.length, had = this.drawing.ink > 14;
    if (this.drawing.move(this.worldAt(p), this.sim.egg.position) > 0) audio.play('draw');
    if (this.drawing.strokes.length !== count) this.inkDried();
    if (had && this.drawing.ink <= 14) toast(this, this.view, 'Out of ink! It trickles back, or undo a line.');
  }

  private act(a: HudAction): void {
    if (this.phase === 'won') return;
    switch (a) {
      case 'pause': this.openPause(); break;
      case 'restart': this.restart(); break;
      case 'pencil': case 'eraser': this.tool = a; break;
      case 'undo': if (this.drawing.canUndo) { this.drawing.undo(); audio.play('erase'); this.inkChanged(); } break;
      case 'zoom': this.zoomTo((save.zoom + 1) % 3); break;
      case 'hint': this.hintShown = !this.hintShown; this.redrawInk(); break;
    }
  }

  private zoomTo(step: number): void { if (save.zoom === step) return; save.zoom = step; this.follow.setZoom(step); persist(); }
  private restart(): void { this.go('Game', { ...this.args, again: true }); }
  private rub(p: Pt): void { if (this.drawing.eraseAt(p, (s, q) => this.sim.asDrawn(s, q))) { audio.play('erase'); this.inkChanged(); } }

  /** A line is finished. */
  private inkDried(): void {
    this.inkChanged();
    if (!this.warnedLoose && this.sim.loose.length) { this.warnedLoose = true; toast(this, this.view, 'Orange ink is not stuck to anything, so it falls!'); }
  }
  private inkChanged(): void {
    this.sim.setInk(this.drawing.strokes);
    this.wetSize = 0;
    this.world.sketch(this.drawing.current);
    this.redrawInk();
  }
  /** Puts the pencil down without leaving a line. */
  private dropPen(): void { this.pointer = null; this.wetSize = 0; this.drawing.cancel(); this.sim.setWet(null); this.world.sketch(null); }

  private hideTip(): void {
    const t = this.tip;
    this.tip = null;
    if (t) this.tweens.add({ targets: t, alpha: 0, y: '-=20', duration: 180, onComplete: () => t.destroy() });
  }

  // ---------------------------------------------------------------- playing

  update(_time: number, ms: number): void {
    if (!this.hud || !this.egg.root.active) return;
    const dt = Math.min(ms, 50) / 1000;
    const wish = this.controls.read(dt, !this.dialog);
    // Portals want to know when someone is really playing: not in menus, nor while a result is on show.
    const playing = this.phase === 'play' && !this.paused && !this.dialog;
    if (playing !== this.told) { this.told = playing; if (playing) platform.gameplayStart(); else platform.gameplayStop(); }
    if (this.paused) { audio.roll(0); return; }
    if (this.phase === 'intro') this.playIntro(dt, wish.move !== 0 || wish.hop);
    else if (this.phase === 'play') { this.sim.controls = wish; if (wish.move && !this.coach?.spoken) this.hideTip(); this.advance(dt); }
    const hand = this.pointer !== null && this.tool === 'pencil' ? this.input.manager.pointers.find((q) => q.id === this.pointer && q.isDown) ?? null : null;
    if (this.phase !== 'intro') this.follow.update(dt, this.sim.egg.position, this.phase === 'play' ? this.sim.velocity : { x: 0, y: 0 }, hand && { x: hand.x / this.view.zoom, y: hand.y / this.view.zoom });
    // The world may have slid along under a finger that is holding still.
    if (hand) this.guide(hand);
    this.show(dt);
    this.egg.update(dt);
  }

  /** Shows where home is, then glides back to the egg. */
  private playIntro(dt: number, skip: boolean): void {
    this.intro += dt;
    const { nest, egg } = this.level, k = clamp((this.intro - 0.8) / (INTRO - 0.8), 0, 1), e = k * k * (3 - 2 * k);
    this.follow.jump({ x: lerp(nest.x, egg.x, e), y: lerp(nest.y - 40, egg.y, e) });
    if (skip || k >= 1) this.skipIntro();
  }
  private skipIntro(): void { if (this.phase === 'intro') { this.phase = 'play'; if (this.intro < INTRO) this.follow.jump(this.level.egg); } }

  private advance(dt: number): void {
    const { sim, drawing } = this, cur = drawing.current, size = cur?.length ?? 0;
    // The line being drawn bears weight as it grows.
    if (size !== this.wetSize) { this.wetSize = size; sim.setWet(cur); this.world.sketch(cur); }
    const slow = dt * Math.min(cur ? SLOW : 1, this.teach(dt));
    this.lag += slow * 1000;
    while (this.lag >= STEP_MS && sim.status === 'running') { sim.step(); this.lag -= STEP_MS; }
    drawing.refill(slow);
    this.react(dt);

    const far = this.journey.share;
    this.waited = this.journey.update(sim.egg.position) > far + 0.002 ? 0 : this.waited + dt;
    if (this.waited > HINT_WAIT) this.offerHint();
    if (sim.time > 6 && !this.coach?.spoken) this.hideTip();
    if (sim.status === 'won') this.onWin();
    else if (sim.status === 'lost') this.onLoss();
  }

  /**
   * Moves the pencil along the missing bridge, and answers how fast time should run. At the edge it nearly stops, so that
   * nobody rolls into the pit before seeing what to do, though not for ever.
   */
  private teach(dt: number): number {
    const c = this.coach;
    if (!c) return 1;
    const a = c.path[0], b = c.path[c.path.length - 1], p = this.sim.egg.position, v = this.sim.velocity;
    const held = this.drawing.anchored(), across = this.drawing.strokes.some((s, i) => held[i] && Math.min(...s.map((q) => q.x)) < a.x + 25 && Math.max(...s.map((q) => q.x)) > b.x - 25);
    const near = !across && p.x > a.x - 420 && p.x < b.x && p.y < a.y + 40, show = near && !this.drawing.current;
    if (c.pencil.visible !== show) { c.pencil.setVisible(show); this.redrawInk(); }
    if (!near) { if (c.spoken) { c.spoken = false; this.hideTip(); } return 1; }
    if (!c.spoken) { this.hideTip(); this.say('Draw a bridge along the dots!'); c.spoken = true; }
    this.coached += dt;
    const u = clamp(((this.coached % 1.7) / 1.7) * 1.25, 0, 1), k = u * u * (3 - 2 * u);
    c.pencil.setPosition(lerp(a.x, b.x, k), lerp(a.y, b.y, k) - 2);
    const running = v.x > 30 && p.x > a.x - 170 && !this.args.again && this.coached < 15;
    return running ? 0.04 : 1;
  }

  private offerHint(): void { const b = this.hud.buttons.hint; if (!b.root.visible && this.level.lines.length) { b.root.setVisible(true); b.pulse(); } }

  private near(x: number, y: number): number { return clamp(1.25 - dist(this.sim.egg.position, { x, y }) / 1000, 0, 1); }

  /** Turns what happened in the last few steps into faces, sounds and sparks. */
  private react(dt: number): void {
    const { sim, egg, world } = this, v = sim.velocity, p = sim.egg.position, n = this.level.nest, speed = sim.speed;
    for (const h of sim.happenings.splice(0)) {
      if (h.kind === 'noise') { audio.play(h.what, 0.6, this.near(h.x, h.y)); if (this.near(h.x, h.y) > 0.75 && (h.what === 'slam' || h.what === 'zap')) this.cameras.main.shake(120, 0.003); continue; }
      const sound = SOUND[h.kind], spark = SPARK[h.kind];
      if (sound) audio.play(sound, h.kind === 'coin' ? Math.random() : 0.6, h.kind === 'door' ? this.near(h.x, h.y) : 1);
      if (spark) world.puff(h.x, h.y, spark[0], spark[1], 210);
      if (h.kind === 'spring') { world.bounce(h.x, h.y); egg.feel('wow', 0.7); if (Math.abs(v.x) > 300) world.shout(h.x, h.y - 90, 'Wheee!', '#ffe07a'); }
      if (h.kind === 'hop') egg.stretch(-Math.PI / 2, 0.14);
      if (h.kind === 'gem') { egg.feel('joy', 0.9); world.shout(h.x, h.y - 30, `Gem ${sim.gems.filter(Boolean).length} of ${this.level.gems.length}`, '#ffc2de'); }
      if (h.kind === 'bottle') { this.drawing.topUp(INK_BOTTLE); world.shout(h.x, h.y - 30, 'More ink!', '#d5caff'); egg.feel('happy', 0.8); }
      if (h.kind === 'checkpoint') { this.drawing.topUp(Infinity); this.shownDamage = sim.damage; egg.crack(sim.damage); egg.feel('joy', 0.9); world.shout(h.x, h.y - 150, 'Checkpoint!', '#bdf59a'); }
    }
    for (const hit of sim.impacts.splice(0)) {
      const power = Math.min(1, hit.speed / 700), hard = SURFACES[hit.surface]?.hardness ?? 1;
      if (hit.speed > 70) { egg.hit(Math.atan2(hit.ny, hit.nx), power); audio.play(hit.surface === 'nest' ? 'nest' : hit.surface === 'machine' || hit.surface === 'metal' ? 'clank' : 'thud', power * (0.5 + hard / 2)); }
      if (hit.speed > 200) world.puff(hit.x, hit.y, 4 + power * 8, DUST[hit.surface] ?? 0xf0dfc0);
      if (hit.speed > 420 && hard > 0.4) egg.feel('dizzy', 0.45);
    }
    if (sim.damage > this.shownDamage) { this.shownDamage = sim.damage; egg.crack(sim.damage); audio.play('crack'); this.cameras.main.shake(110, 0.004); }

    const rolling = sim.grounded && speed > 40;
    audio.roll(rolling ? clamp(speed / 520, 0, 1) : 0, (SURFACES[sim.footing ?? 'grass']?.hardness ?? 1) < 0.6);
    if ((this.dustIn -= dt) <= 0 && rolling && speed > 190) { this.dustIn = 0.07; world.dust(p.x - sim.normal.x * 22, p.y - sim.normal.y * 22, DUST[sim.footing ?? 'grass'] ?? 0xe6d3b0); }

    this.stillFor = speed < 14 && sim.grounded ? this.stillFor + dt : 0;
    egg.idle = this.stillFor > 0.5;
    const danger = sim.fumes > 0.1 || v.y > 430 || sim.traps.some((t) => { const at = (t as unknown as { at?: Pt }).at ?? (t.def as Pt); return Math.abs(at.x - p.x) < 170 && Math.abs(at.y - p.y) < 170; });
    egg.feel(Math.hypot(p.x - n.x, p.y - n.y) < 220 ? 'happy' : danger ? 'scared' : egg.idle ? 'idle' : 'brave');
    if (this.drawing.current) { const tip = this.drawing.current.at(-1)!; egg.lookAt(tip.x - p.x, tip.y - p.y); } else if (!egg.idle) egg.lookAt(v.x * 0.2, v.y * 0.2);
    if (speed > 480) egg.stretch(Math.atan2(v.y, v.x), Math.min(0.14, speed / 6500));
  }

  // ---------------------------------------------------------------- endings

  private onWin(): void {
    const { sim, level } = this, { mode, day } = this.args;
    this.phase = 'won';
    this.dropPen();
    this.hideTip();
    audio.roll(0);
    this.journey.share = 1;
    const run: Run = { seconds: sim.time, gems: sim.gems.filter(Boolean).length, coins: sim.coins.filter(Boolean).length, ink: this.drawing.spent, damage: sim.damage, deaths: sim.deaths };
    const goals = goalsOf(level, run), score = scoreFor(level, run);
    const now: Result = { rev: MAPS_REV, goals, stars: starsOf(goals), score, ink: Math.round(run.ink), time: Math.round(run.seconds), gems: run.gems, coins: run.coins, attempts: 1 + sim.deaths };
    const book = mode === 'daily' ? save.daily : save.results[mode], key = mode === 'daily' ? day! : level.id;
    const before = new Set(SKINS.filter((s) => isUnlocked(s, save)).map((s) => s.id));
    const { result, best } = mergeResult(book[key], now);
    book[key] = result;
    save.stats.wins++; save.stats.ink += now.ink; save.stats.seconds += now.time;
    persist();
    platform.progress(Math.round((Object.keys(save.results.classic).length / LEVELS.length) * 100));
    const fresh = SKINS.find((s) => isUnlocked(s, save) && !before.has(s.id));

    const { egg } = this, home = { x: level.nest.x, y: level.nest.y - 36 }, turn = Math.round(sim.egg.angle / (Math.PI * 2)) * Math.PI * 2, from = { ...sim.egg.position }, tilt = sim.egg.angle;
    egg.feel('joy'); egg.idle = false;
    this.tweens.addCounter({ from: 0, to: 1, duration: 300, onUpdate: (t) => { const k = t.getValue() ?? 1; if (egg.root.active) egg.place(lerp(from.x, home.x, k), lerp(from.y, home.y, k), lerp(tilt, turn, k)); }, onComplete: () => { if (!egg.root.active) return; egg.idle = true; this.tweens.add({ targets: egg.root, y: '-=30', duration: 200, yoyo: true, repeat: 2, ease: 'Quad.out' }); } });
    audio.play('chirp');
    this.world.confetti(level.nest.x, level.nest.y - 60);
    this.time.delayedCall(250, () => audio.play('win'));
    this.time.delayedCall(1100, () => { this.ending = () => this.openWin(run, goals, score, best, fresh?.name); if (!this.dialog) this.ending(); });
  }

  private openWin(run: Run, goals: number, score: number, best: boolean, outfit?: string): void {
    const { mode } = this.args, next = mode === 'daily' ? undefined : LEVELS[LEVELS.indexOf(this.level) + 1];
    const open = next && (mode === 'classic' || save.results.classic[next.id]);
    this.dialog = winDialog(this, this.view, this.level, run, goals, score, best, outfit, {
      again: () => this.restart(), levels: () => this.leave(),
      next: open ? () => this.onward({ mode, levelId: next.id }) : null,
      last: mode !== 'daily' && !next,
      share: mode === 'daily' && platform.sharing ? () => void this.share(starsOf(goals), score) : null,
    });
  }

  private onLoss(): void {
    const why = this.sim.reason!, p = { x: this.sim.egg.position.x, y: this.sim.egg.position.y }, { world } = this;
    this.phase = 'fail';
    this.dropPen();
    this.controls.release();
    this.hideTip();
    audio.roll(0);
    this.failures++; this.lives--;
    if (why === 'broken') save.stats.breaks++;
    persist();
    if (why === 'lava' || why === 'burnt' || why === 'laser' || why === 'shock') { audio.play('sizzle'); world.puff(p.x, p.y, 20, 0x5a4650, 170); world.puff(p.x, p.y, 14, 0xffa04d, 260); this.egg.setVisible(false); }
    else if (why === 'poison') { this.egg.feel('dizzy'); audio.play('lose'); world.puff(p.x, p.y, 14, 0x9be84f, 120); this.tweens.add({ targets: this.egg.root, alpha: 0.4, duration: 600 }); }
    else if (why === 'lost') { this.egg.setVisible(false); audio.play('lose'); }
    else if (why === 'cracked') { this.egg.feel('sad'); audio.play('crack'); }
    else { audio.play('break'); this.shatter(p); }
    this.time.delayedCall(700, () => { if (this.phase !== 'fail') return; this.ending = () => this.openLoss(why); if (!this.dialog) this.ending(); });
  }

  private openLoss(why: LossReason): void {
    const { mode } = this.args, out = mode === 'challenge' && this.lives <= 0 ? 'Out of eggs!' : mode === 'perfect' ? 'Not perfect!' : null, helpful = this.failures >= HINT_FAILS && !out && this.level.lines.length > 0;
    const again = () => (out ? this.restart() : this.backToFlag());
    this.dialog = lossDialog(this, this.view, why, { out, flag: this.sim.checkpoint >= 0, again, levels: () => this.leave(), hint: helpful ? () => { this.hintShown = true; again(); } : null });
    if (helpful) this.offerHint();
  }

  /** Carries on from the last checkpoint, with a fresh egg and a full tank. */
  private backToFlag(): void {
    const { sim } = this;
    this.dialog?.close(); this.dialog = null; this.ending = null;
    for (const o of this.debris) o.destroy();
    this.debris = [];
    sim.respawn();
    this.drawing.topUp(Infinity);
    this.shownDamage = 0; this.lag = 0; this.waited = 0;
    this.phase = 'play';
    this.controls.release();
    this.egg.crack(0); this.egg.setVisible(true); this.egg.root.setAlpha(1); this.egg.feel('brave');
    this.world.puff(sim.egg.position.x, sim.egg.position.y, 14, 0xffffff, 200);
    audio.play('launch');
    this.redrawInk();
  }

  /** The shell pops in two and leaves a rather put-out yolk. */
  private shatter(p: Pt): void {
    this.egg.setVisible(false);
    this.cameras.main.shake(180, 0.007);
    this.world.puff(p.x, p.y, 14, 0xffffff, 220);
    const skin = skinById(save.skin);
    for (const side of [-1, 1] as const) {
      const half = picture(this, p.x, p.y, `half-${skin.id}-${side}`, EGG_PIC, EGG_PIC, (c) => paintShellHalf(c, skin, side));
      this.world.addFx(half); this.debris.push(half);
      this.tweens.add({ targets: half, x: p.x + side * 52, rotation: side * 1.3, duration: 480, ease: 'Quad.out' });
      this.tweens.add({ targets: half, y: { from: p.y - 8, to: p.y - 46 }, duration: 230, yoyo: true, ease: 'Quad.out' });
    }
    const yolk = picture(this, p.x, p.y + 8, 'yolk', 90, 60, (c) => {
      ellipse(c, 45, 38, 42, 17, 'rgba(255,255,255,.92)'); ellipse(c, 45, 32, 20, 17, '#ffb52e'); ellipse(c, 38, 25, 6, 4, '#ffe49a', -0.5);
      c.strokeStyle = '#5a3426'; c.lineWidth = 2.6;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(45 + s * 9, 28); c.lineTo(45 + s * 4, 31); c.lineTo(45 + s * 9, 34); c.stroke(); }
      c.beginPath(); c.arc(45, 42, 4, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    });
    this.world.addFx(yolk); this.debris.push(yolk);
    this.tweens.add({ targets: yolk, scaleX: { from: 0, to: yolk.scaleX }, scaleY: { from: 0, to: yolk.scaleY }, duration: 420, ease: 'Back.out' });
  }

  /** On to the next level. Nothing can be pressed until the portal has said whether it has an advert to show. */
  private onward(to: object): void {
    if (this.asking) return;
    this.asking = true;
    this.input.enabled = false;
    void platform.breakpoint().then(() => { this.input.enabled = true; this.go('Game', to); });
  }

  private leave(): void {
    if (this.args.mode === 'daily') this.go('Daily');
    else this.go('Levels', { mode: this.args.mode, world: WORLDS.findIndex((w) => w.levels.includes(this.level)) });
  }

  private async share(stars: number, score: number): Promise<void> {
    const text = `${GAME_TITLE} daily road, ${this.args.day}: ${'⭐'.repeat(stars)} ${score} points`;
    try {
      if (navigator.share) { await navigator.share({ text, url: location.href }); return; }
      await navigator.clipboard.writeText(`${text} ${location.href}`);
      toast(this, this.view, 'Copied! Paste it to a friend.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast(this, this.view, 'Sharing is not available here.');
    }
  }

  // ---------------------------------------------------------------- pause

  private openPause(): void {
    if (this.dialog || this.paused || this.phase === 'won' || this.phase === 'fail') return;
    this.paused = true;
    this.controls.release();
    if (this.pointer !== null) { this.pointer = null; this.drawing.end(); this.inkChanged(); }
    audio.roll(0);
    const { mode, day } = this.args, had = mode === 'daily' ? save.daily[day!] : save.results[mode][this.level.id];
    this.dialog = pauseDialog(this, this.view, this.level, had?.goals ?? 0, {
      resume: () => this.closePause(), restart: () => this.restart(), levels: () => this.leave(),
      flag: this.sim.checkpoint >= 0 && mode !== 'challenge' && mode !== 'perfect' ? () => { this.closePause(); this.backToFlag(); } : null,
    });
  }

  private closePause(): void {
    if (!this.paused) return;
    this.paused = false;
    this.dialog?.close();
    this.dialog = null;
    this.controls.release();
  }
}
