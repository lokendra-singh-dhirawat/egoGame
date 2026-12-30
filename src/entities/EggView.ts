import type Phaser from 'phaser';
import { EGG_BOTTOM, EGG_HALF_W, EGG_R, EGG_TOP } from '../physics/constants';
import { drawFace, EGG_PIC, paintEgg, type Mood } from '../render/egg';
import { bake, picture } from '../render/bake';
import type { Skin } from '../systems/skins';
import { clamp, lerp } from '../utils/geometry';

/** The egg as the player sees it: artwork, face, squash and stretch. Knows nothing about physics. */
export class EggView {
  readonly root: Phaser.GameObjects.Container;
  private readonly inner: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private readonly face: Phaser.GameObjects.Graphics;
  private readonly cracks: Phaser.GameObjects.Graphics;
  private mood: Mood = 'idle';
  private moodFor = 0;
  private resting: Mood = 'idle';
  private t = Math.random() * 10;
  private blinkIn = 1.5;
  /** Spring: 0 is round, positive is flattened along `axis`. */
  private squash = 0;
  private squashSpeed = 0;
  private axis = 0;
  private spin = 0;
  private look = { x: 0, y: 0 };
  private lookGoal = { x: 0, y: 0 };
  private seat = 0;
  private up = { x: 0, y: -1 };
  idle = true;

  constructor(private readonly scene: Phaser.Scene, x: number, y: number, skin: Skin, private readonly size = 1, centroidY = 0) {
    this.body = picture(scene, 0, -centroidY, `egg-${skin.id}-${size}`, EGG_PIC * size, EGG_PIC * size, (c) => { c.scale(size, size); paintEgg(c, skin); });
    this.face = scene.add.graphics({ x: 0, y: -centroidY }).setScale(size);
    this.cracks = scene.add.graphics({ x: 0, y: -centroidY }).setScale(size);
    this.inner = scene.add.container(0, 0, [this.body, this.cracks, this.face]);
    this.root = scene.add.container(x, y, [this.inner]);
  }

  setSkin(skin: Skin): void {
    const { size } = this;
    const { key, res } = bake(this.scene, `egg-${skin.id}-${size}`, EGG_PIC * size, EGG_PIC * size, (c) => { c.scale(size, size); paintEgg(c, skin); });
    this.body.setTexture(key).setScale(1 / res);
  }

  /** `up` points away from the ground, when there is some: the painted shell is egg-shaped, so it is shifted to sit on it. */
  place(x: number, y: number, angle: number, up?: { x: number; y: number }): void {
    this.spin = angle;
    let gap = 0;
    if (up) {
      const c = Math.cos(-angle), s = Math.sin(-angle), dx = -up.x * c + up.y * s, dy = -up.x * s - up.y * c;
      gap = EGG_R - Math.hypot(EGG_HALF_W * dx, (dy < 0 ? EGG_TOP : EGG_BOTTOM) * dy);
      this.up = up;
    }
    this.seat += (gap - this.seat) * 0.5;
    this.root.setPosition(x - this.up.x * this.seat, y - this.up.y * this.seat);
  }

  /** Shows a feeling for a moment, or for good when no time is given. */
  feel(mood: Mood, seconds = 0): void {
    if (seconds) { this.mood = mood; this.moodFor = seconds; } else this.resting = mood;
  }

  lookAt(dx: number, dy: number): void {
    const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 40);
    this.lookGoal = { x: (dx / d) * k, y: (dy / d) * k };
  }

  /** Flattens the egg against a surface whose normal points along `angle`. */
  hit(angle: number, force: number): void {
    this.axis = angle;
    this.squashSpeed += clamp(force, 0, 1) * 9;
  }

  stretch(angle: number, amount: number): void {
    if (Math.abs(this.squash) < 0.05 && Math.abs(this.squashSpeed) < 0.5) { this.axis = angle; this.squash = -amount; }
  }

  crack(damage: number): void {
    const g = this.cracks.clear();
    if (damage <= 0) return;
    const line = (pts: number[][]) => { g.beginPath().moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.strokePath(); };
    g.lineStyle(1.8, 0x6d5560);
    line([[14, -20], [9, -14], [13, -11], [8, -6]]);
    if (damage > 0.35) line([[-20, 6], [-13, 8], [-14, 13], [-7, 15]]);
    if (damage > 0.65) { line([[2, -28], [-1, -21], [4, -18], [0, -13]]); line([[21, 2], [15, 5], [17, 10]]); }
  }

  update(dt: number): void {
    this.t += dt;
    if (this.moodFor > 0 && (this.moodFor -= dt) <= 0) this.mood = this.resting;
    if (this.moodFor <= 0) this.mood = this.resting;

    this.blinkIn -= dt;
    if (this.blinkIn < -0.14) this.blinkIn = 1.6 + Math.random() * 2.8;
    const open = this.blinkIn < 0 ? Math.abs(this.blinkIn + 0.07) / 0.07 : 1;

    for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 120) {
      this.squashSpeed += (-this.squash * 420 - this.squashSpeed * 15) / 120;
      this.squash = clamp(this.squash + this.squashSpeed / 120, -0.28, 0.34);
    }
    const breathe = this.idle ? Math.sin(this.t * 2.6) * 0.022 : 0;
    const axis = this.idle ? Math.PI / 2 : this.axis;
    this.root.setRotation(axis).setScale(1 - this.squash + breathe, 1 + this.squash * 0.8 - breathe);
    this.inner.setRotation(this.spin - axis + (this.idle ? Math.sin(this.t * 1.7) * 0.045 : 0));

    if (this.idle && Math.random() < dt * 0.5) this.lookGoal = { x: Math.random() * 1.6 - 0.8, y: Math.random() - 0.4 };
    this.look.x = lerp(this.look.x, this.lookGoal.x, Math.min(1, dt * 9));
    this.look.y = lerp(this.look.y, this.lookGoal.y, Math.min(1, dt * 9));
    // Eyes look the same way in the world however far the egg has rolled.
    const c = Math.cos(-this.spin), s = Math.sin(-this.spin);
    drawFace(this.face, this.mood, open, this.look.x * c - this.look.y * s, this.look.x * s + this.look.y * c, this.t);
  }

  setVisible(v: boolean): void { this.root.setVisible(v); }
}
