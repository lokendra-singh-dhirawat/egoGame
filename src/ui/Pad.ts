import type Phaser from 'phaser';
import type { Pt } from '../utils/geometry';
import { gradient, picture, roundRect } from '../render/bake';
import type { Icon } from './icons';
import { iconImage, TONES, type Tone } from './widgets';

/**
 * A big button that is held rather than clicked. It keeps no state of its own about fingers: `Controls` works out
 * afresh each frame which pads have a finger on them, so none can ever stick down.
 */
export class Pad {
  readonly root: Phaser.GameObjects.Container;
  private readonly up: Phaser.GameObjects.Image;
  private readonly down: Phaser.GameObjects.Image;
  private readonly glyph: Phaser.GameObjects.Image;
  private pressed = false;
  private k = 0;

  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number, readonly size: number, icon: Icon, tone: Tone) {
    const art = (on: boolean) => picture(scene, 0, 0, `pad-${size}-${tone}-${on}`, size + 12, size + 20, (c) => {
      const [a, b, lip] = TONES[tone], r = size * 0.36, push = on ? 9 : 0;
      roundRect(c, 6, 16, size, size, r); c.fillStyle = 'rgba(50,25,80,.3)'; c.fill();
      roundRect(c, 6, 11, size, size, r); c.fillStyle = lip; c.fill();
      roundRect(c, 6, 2 + push, size, size - 1, r); c.fillStyle = on ? gradient(c, 0, size, b, a) : gradient(c, 0, size, a, b); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 4; roundRect(c, 11, 7 + push, size - 10, size - 11, r * 0.86); c.stroke();
    });
    this.up = art(false); this.down = art(true).setVisible(false);
    this.glyph = iconImage(scene, 0, -4, icon, Math.round(size * 0.5));
    // Interactive only so that a finger landing here is not taken for a drawing.
    this.root = scene.add.container(x, y, [this.up, this.down, this.glyph]).setSize(size + 24, size + 24).setInteractive().setAlpha(0.86);
  }

  /** A generous hit area: thumbs slide about. */
  covers(p: Pt): boolean { return Math.abs(p.x - this.x) < this.size / 2 + 14 && Math.abs(p.y - this.y) < this.size / 2 + 22; }

  show(on: boolean, dt: number): void {
    if (on !== this.pressed) { this.pressed = on; this.up.setVisible(!on); this.down.setVisible(on); this.glyph.setY(on ? 4 : -4); }
    this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 22);
    this.root.setScale(1 - this.k * 0.06).setAlpha(0.86 + this.k * 0.14);
  }
  get isPressed(): boolean { return this.pressed; }
}
