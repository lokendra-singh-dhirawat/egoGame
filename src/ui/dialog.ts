import type Phaser from 'phaser';
import type { View } from '../utils/view';
import { DARK, panel, title } from './widgets';

/** A panel over a dimmed screen. Children are placed relative to the panel's centre. */
export class Dialog {
  readonly body: Phaser.GameObjects.Container;
  private readonly shade: Phaser.GameObjects.Rectangle;

  constructor(private readonly scene: Phaser.Scene, view: View, w: number, h: number, heading: string, colour = '#ffe07a') {
    this.shade = scene.add.rectangle(view.w / 2, view.h / 2, view.w, view.h, 0x2c1a45, 0.5).setInteractive().setDepth(100).setAlpha(0);
    const head = title(scene, 0, -h / 2 + 4, heading, 58, colour);
    if (head.width > w + 60) head.setScale((w + 60) / head.width);
    this.body = scene.add.container(view.w / 2, view.h / 2, [panel(scene, 0, 0, w, h), head]).setDepth(101).setScale(0.6).setAlpha(0);
    scene.tweens.add({ targets: this.shade, alpha: 1, duration: 160 });
    scene.tweens.add({ targets: this.body, scale: 1, alpha: 1, duration: 280, ease: 'Back.out' });
  }

  /** What Enter and Space press. */
  main: (() => void) | null = null;

  add(...items: Phaser.GameObjects.GameObject[]): this { this.body.add(items); return this; }

  close(): void {
    this.shade.destroy();
    this.scene.tweens.killTweensOf(this.body);
    this.body.destroy();
  }
}

export function toast(scene: Phaser.Scene, view: View, text: string): void {
  const t = title(scene, view.w / 2, view.h * 0.3, text, 38, '#ffffff').setDepth(120).setAlpha(0);
  t.setStroke(DARK, 9);
  if (t.width > view.w - 60) t.setScale((view.w - 60) / t.width);
  scene.tweens.chain({ targets: t, tweens: [{ alpha: 1, y: '-=16', duration: 180 }, { alpha: 1, duration: 1500 }, { alpha: 0, y: '-=16', duration: 260 }], onComplete: () => t.destroy() });
}
