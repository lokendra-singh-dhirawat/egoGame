import type Phaser from 'phaser';
import { clamp } from '../utils/geometry';

export type Ctx = CanvasRenderingContext2D;

/**
 * Paints a w x h picture once into a texture, sharp enough for the current zoom.
 * All of the game's artwork is made this way, so there are no image files to load.
 */
export function bake(scene: Phaser.Scene, name: string, w: number, h: number, paint: (c: Ctx) => void, maxRes = 3, wanted = scene.cameras.main.zoom): { key: string; res: number } {
  const res = Math.round(clamp(wanted, 0.4, maxRes) * 20) / 20;
  const key = `${name}@${res}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, Math.ceil(w * res), Math.ceil(h * res))!;
    const c = tex.getContext();
    c.scale(res, res);
    c.lineJoin = c.lineCap = 'round';
    paint(c);
    tex.refresh();
  }
  return { key, res };
}

/** An image of baked artwork, centred on (x, y) and measured in logical units. */
export function picture(scene: Phaser.Scene, x: number, y: number, name: string, w: number, h: number, paint: (c: Ctx) => void, maxRes = 3): Phaser.GameObjects.Image {
  const { key, res } = bake(scene, name, w, h, paint, maxRes);
  return scene.add.image(x, y, key).setScale(1 / res);
}

export function roundRect(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

export function gradient(c: Ctx, y1: number, y2: number, ...stops: string[]): CanvasGradient {
  const g = c.createLinearGradient(0, y1, 0, y2);
  stops.forEach((s, i) => g.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, s));
  return g;
}

export function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, turn = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}
