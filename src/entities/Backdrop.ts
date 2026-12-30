import type Phaser from 'phaser';
import type { Mood, Theme } from '../levels/types';
import { MOOD_TINT, paintBackdrop, paintCloud, paintLayer } from '../render/backdrop';
import { bake, ellipse, picture } from '../render/bake';
import type { View } from '../utils/view';

const DRIFT: Record<Theme, [name: string, size: number, colour: string, many: number]> = {
  snow: ['snow', 9, '#ffffff', 40], forest: ['leaf', 13, '#d9e87a', 7], farm: ['fluff', 6, '#fffdf0', 8], desert: ['dust', 5, '#fff0c8', 14], space: ['spark', 5, '#e9d9ff', 10], volcano: ['ember', 6, '#ffb347', 16],
  garden: ['leaf', 12, '#ffc2d6', 9], falls: ['mist', 5, '#f0fdff', 16], haunted: ['wisp', 7, '#c8b6ff', 9], cave: ['glint', 4, '#9fe4ff', 12], factory: ['soot', 4, '#e8dccb', 12], sky: ['fluff', 7, '#ffffff', 10],
};
const CLOUDLESS = new Set<Theme>(['space', 'cave', 'factory']);

function clouds(scene: Phaser.Scene, view: View, alpha: number): void {
  const { w, h } = view;
  for (let i = 0; i < 4; i++) {
    const cloud = picture(scene, 0, h * (0.08 + i * 0.075), 'cloud', 170, 90, paintCloud, 2);
    cloud.setAlpha(alpha).setScale(cloud.scale * (0.7 + (i % 3) * 0.28));
    const travel = (from: number) => scene.tweens.add({ targets: cloud, x: { from, to: w + 120 }, duration: ((w + 120 - from) / (9 + i * 4)) * 1000, onComplete: () => travel(-120) });
    travel((w / 4) * i + 60);
  }
}

function weather(scene: Phaser.Scene, view: View, theme: Theme): void {
  const { w, h } = view, [name, size, colour, many] = DRIFT[theme];
  const { key, res } = bake(scene, `speck-${name}-${colour}`, size, size, (c) => ellipse(c, size / 2, size / 2, size / 2 - 0.5, size / (name === 'leaf' ? 4 : 2) - 0.5, colour));
  scene.add.particles(0, 0, key, {
    x: { min: -60, max: w + 60 }, y: -12, lifespan: 16000, quantity: 1, frequency: 16000 / many, advance: 15000,
    speedY: { min: h / 17, max: h / 11 }, speedX: { min: -14, max: 22 }, rotate: { start: 0, end: 360 },
    scale: { min: 0.5 / res, max: 1.1 / res }, alpha: { min: 0.5, max: 0.95 },
  });
}

/** Scenery behind the menus: a painted view, drifting clouds and a little weather. */
export function addBackdrop(scene: Phaser.Scene, view: View, theme: Theme): void {
  const { w, h } = view;
  picture(scene, w / 2, h / 2, `backdrop-${theme}-${Math.round(w)}x${Math.round(h)}`, w, h, (c) => paintBackdrop(c, w, h, theme), 1.5);
  if (!CLOUDLESS.has(theme)) clouds(scene, view, theme === 'desert' ? 0.55 : 0.85);
  weather(scene, view, theme);
}

/** The same view cut into sheets that slide at different speeds as the player crosses the level. */
export class Parallax {
  private readonly sheets: { pic: Phaser.GameObjects.Image; spareX: number; spareY: number }[];
  constructor(scene: Phaser.Scene, view: View, theme: Theme, mood: Mood) {
    const { w, h } = view;
    this.sheets = ([0, 1, 2] as const).map((layer) => {
      const lw = Math.round(w * [1, 1.12, 1.35][layer]), lh = Math.round(h * [1, 1.06, 1.14][layer]);
      const pic = picture(scene, 0, 0, `sheet-${theme}-${mood}-${layer}-${lw}x${lh}`, lw, lh, (c) => paintLayer(c, lw, lh, theme, layer, mood), 1.25).setOrigin(0);
      if (layer) pic.setTint(MOOD_TINT[mood]);
      if (!layer && !CLOUDLESS.has(theme)) clouds(scene, view, mood === 'night' ? 0.25 : 0.7);
      return { pic, spareX: lw - w, spareY: lh - h };
    });
    // Each view fills several screens, so those of other levels are let go: all forty together would exhaust a phone.
    const mine = new Set(this.sheets.map((s) => s.pic.texture.key));
    for (const key of scene.textures.getTextureKeys()) if (key.startsWith('sheet-') && !mine.has(key)) scene.textures.remove(key);
    weather(scene, view, theme);
  }
  /** `x` and `y` say how far across and down the level the view is, from 0 to 1. */
  scroll(x: number, y: number): void { for (const s of this.sheets) s.pic.setPosition(-s.spareX * x, -s.spareY * y); }
}
