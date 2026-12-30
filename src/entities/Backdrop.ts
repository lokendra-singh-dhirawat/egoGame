import type Phaser from 'phaser';
import type { Theme } from '../levels/types';
import { paintBackdrop, paintCloud } from '../render/backdrop';
import { bake, ellipse, picture } from '../render/bake';
import type { View } from '../utils/view';

/** Scenery behind everything: a painted view, drifting clouds and a little weather. */
export function addBackdrop(scene: Phaser.Scene, view: View, theme: Theme): void {
  const { w, h } = view;
  picture(scene, w / 2, h / 2, `backdrop-${theme}-${Math.round(w)}x${Math.round(h)}`, w, h, (c) => paintBackdrop(c, w, h, theme), 1.5);

  if (theme !== 'space') {
    for (let i = 0; i < 4; i++) {
      const cloud = picture(scene, 0, h * (0.08 + i * 0.075), 'cloud', 170, 90, paintCloud, 2);
      cloud.setAlpha(theme === 'desert' ? 0.55 : 0.85).setScale(cloud.scale * (0.7 + (i % 3) * 0.28));
      const travel = (from: number) => scene.tweens.add({ targets: cloud, x: { from, to: w + 120 }, duration: ((w + 120 - from) / (9 + i * 4)) * 1000, onComplete: () => travel(-120) });
      travel((w / 4) * i + 60);
    }
  }

  const speck = (name: string, size: number, colour: string) => bake(scene, `speck-${name}`, size, size, (c) => ellipse(c, size / 2, size / 2, size / 2 - 0.5, size / (name === 'leaf' ? 4 : 2) - 0.5, colour));
  const drift = { snow: ['snow', 9, '#ffffff', 40], forest: ['leaf', 13, '#d9e87a', 7], farm: ['fluff', 6, '#fffdf0', 8], desert: ['dust', 5, '#fff0c8', 14], space: ['spark', 5, '#e9d9ff', 10], volcano: ['ember', 6, '#ffb347', 16] } as const;
  const [name, size, colour, many] = drift[theme];
  const { key, res } = speck(name, size, colour);
  scene.add.particles(0, 0, key, {
    x: { min: -60, max: w + 60 }, y: -12, lifespan: 16000, quantity: 1, frequency: 16000 / many, advance: 15000,
    speedY: { min: h / 17, max: h / 11 }, speedX: { min: -14, max: 22 }, rotate: { start: 0, end: 360 },
    scale: { min: 0.5 / res, max: 1.1 / res }, alpha: { min: 0.5, max: 0.95 },
  });
}
