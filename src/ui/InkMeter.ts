import type Phaser from 'phaser';
import { clamp } from '../utils/geometry';
import { iconImage } from './widgets';

/** A tube of ink that drains as the player draws. It blushes when nearly empty. */
export class InkMeter {
  readonly root: Phaser.GameObjects.Container;
  private readonly g: Phaser.GameObjects.Graphics;
  private shown = 1;
  private goal = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, private readonly len: number) {
    this.g = scene.add.graphics();
    this.root = scene.add.container(x, y, [this.g, iconImage(scene, -len / 2 - 22, 0, 'pencil', 32, 0x46305e), iconImage(scene, -len / 2 - 22, -1, 'pencil', 26)]);
    this.draw();
  }

  set(share: number): void { this.goal = clamp(share, 0, 1); }

  update(dt: number): void {
    if (Math.abs(this.goal - this.shown) < 0.0005) return;
    this.shown += (this.goal - this.shown) * Math.min(1, dt * 14);
    this.draw();
  }

  private draw(): void {
    const { g, len } = this, x = -len / 2, fill = this.shown * (len - 8), low = this.shown < 0.15;
    g.clear().fillStyle(0x46305e, 0.9).fillRoundedRect(x, -13, len, 26, 13).fillStyle(0x8a78b0, 0.55).fillRoundedRect(x + 4, -9, len - 8, 18, 9);
    if (fill > 10) g.fillStyle(low ? 0xef6f94 : 0x7a5fe0).fillRoundedRect(x + 4, -9, fill, 18, Math.min(9, fill / 2)).fillStyle(0xffffff, 0.35).fillRoundedRect(x + 10, -6, Math.max(4, fill - 12), 5, 2);
  }
}
