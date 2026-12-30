import type Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { FONT } from '../config';
import { bake, gradient, picture, roundRect } from '../render/bake';
import { paintIcon, paintStar, type Icon } from './icons';

export const TONES = {
  green: ['#9be86a', '#4fb84a', '#2f8a3c'],
  yellow: ['#ffe07a', '#ffb02e', '#cf7a18'],
  blue: ['#8fdcff', '#3fa4ea', '#2873b8'],
  pink: ['#ffadc0', '#ef6f94', '#b9436a'],
  violet: ['#b9a5ff', '#7a5fe0', '#513cab'],
  grey: ['#d5d0e2', '#a59dbb', '#7a7194'],
} as const;
export type Tone = keyof typeof TONES;
export const DARK = '#46305e';

export function label(scene: Phaser.Scene, x: number, y: number, text: string, size: number, colour = '#ffffff', style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: '700', color: colour, align: 'center', padding: { x: 4, y: 4 }, ...style });
  return t.setOrigin(0.5).setResolution(Math.max(1, scene.cameras.main.zoom));
}

/** White lettering with a dark rim, for use straight on top of scenery. */
export const title = (scene: Phaser.Scene, x: number, y: number, text: string, size: number, colour = '#ffffff') =>
  label(scene, x, y, text, size, colour, { fontStyle: '800', stroke: DARK, strokeThickness: size * 0.2, padding: { x: size * 0.2, y: size * 0.15 } }).setShadow(0, size * 0.08, 'rgba(50,25,80,.55)', 0, true, false);

export interface ButtonOptions { icon?: Icon; text?: string; w?: number; h?: number; tone?: Tone; size?: number; round?: boolean }

export class Button {
  readonly root: Phaser.GameObjects.Container;
  private readonly art: Phaser.GameObjects.Image;
  private icon?: Phaser.GameObjects.Container;
  private caption?: Phaser.GameObjects.Text;
  private readonly w: number;
  private readonly h: number;
  private enabled = true;
  private held = false;

  constructor(private readonly scene: Phaser.Scene, x: number, y: number, private o: ButtonOptions, private readonly onClick: () => void) {
    this.w = o.w ?? 96; this.h = o.h ?? 96;
    this.art = picture(scene, 0, 4, ...this.face(o.tone ?? 'blue'));
    this.root = scene.add.container(x, y, [this.art]).setSize(this.w, this.h);
    this.setFace(o.icon, o.text);
    this.root.setInteractive({ useHandCursor: true });
    this.root.on('pointerdown', () => { if (!this.enabled) return; this.held = true; this.squeeze(0.92); });
    this.root.on('pointerout', () => { this.held = false; this.squeeze(1); });
    this.root.on('pointerup', () => {
      if (!this.held || !this.enabled) return;
      this.held = false;
      this.squeeze(1);
      audio.unlock();
      audio.play('tap');
      this.onClick();
    });
  }

  private face(tone: Tone): Parameters<typeof picture> extends [unknown, unknown, unknown, ...infer R] ? R : never {
    const { w, h } = this, [a, b, lip] = TONES[tone], r = this.o.round === false ? 22 : Math.min(w, h) * 0.34;
    return [`button-${w}x${h}-${tone}-${r}`, w + 8, h + 16, (c) => {
      roundRect(c, 4, 12, w, h, r); c.fillStyle = 'rgba(50,25,80,.28)'; c.fill();
      roundRect(c, 4, 7, w, h, r); c.fillStyle = lip; c.fill();
      roundRect(c, 4, 2, w, h - 1, r); c.fillStyle = gradient(c, 0, h, a, b); c.fill();
      roundRect(c, 10, 6, w - 12, h * 0.36, r * 0.75); c.fillStyle = 'rgba(255,255,255,.28)'; c.fill();
    }, 3];
  }

  setFace(icon?: Icon, text?: string): this {
    this.icon?.destroy(); this.caption?.destroy();
    this.icon = undefined; this.caption = undefined;
    const size = this.o.size ?? Math.min(this.h * 0.42, 40), k = icon && !text ? Math.min(this.w, this.h) / 84 : this.h / 92;
    const gap = icon && text ? 30 * k + 10 : 0;
    if (text) {
      this.caption = label(this.scene, gap * 0.8, 0, text, size, '#ffffff', { fontStyle: '800' }).setShadow(0, 3, 'rgba(50,25,80,.45)', 0, true, true);
      this.root.add(this.caption);
    }
    if (icon) {
      const x = this.caption ? -this.caption.width / 2 - 6 * k : 0;
      const glyph = (y: number) => iconImage(this.scene, 0, y, icon, Math.round(48 * k));
      this.icon = this.scene.add.container(x, 0, [glyph(3).setTint(0x321950).setAlpha(0.4), glyph(0)]);
      this.root.add(this.icon);
    }
    return this;
  }

  setTone(tone: Tone): this {
    this.o = { ...this.o, tone };
    const { key, res } = bake(this.scene, ...this.face(tone));
    this.art.setTexture(key).setScale(1 / res);
    return this;
  }

  setEnabled(on: boolean): this {
    if (on === this.enabled) return this;
    this.enabled = on;
    this.root.setAlpha(on ? 1 : 0.45);
    return this;
  }

  /** A slow throb, to draw the eye to the next thing to press. */
  pulse(): this {
    this.scene.tweens.add({ targets: this.root, scale: 1.06, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    return this;
  }

  /** Fades the button, for one that stays visible but locked. */
  setAlpha(a: number): this { this.root.setAlpha(a); return this; }

  private squeeze(k: number): void {
    this.scene.tweens.add({ targets: [this.art, this.icon, this.caption].filter(Boolean), y: (t: object) => (t === this.art ? 4 : 0) + (k < 1 ? 5 : 0), duration: 60 });
  }
}

export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill: [string, string] = ['#fffaf0', '#f6e6d3'], rim = '#d9a878'): Phaser.GameObjects.Image {
  return picture(scene, x, y + 4, `panel-${Math.round(w)}x${Math.round(h)}-${fill[0]}`, w + 8, h + 16, (c) => {
    roundRect(c, 4, 12, w, h, 38); c.fillStyle = 'rgba(50,25,80,.3)'; c.fill();
    roundRect(c, 4, 4, w, h, 38); c.fillStyle = rim; c.fill();
    roundRect(c, 11, 11, w - 14, h - 16, 32); c.fillStyle = gradient(c, 0, h, ...fill); c.fill();
  }, 2);
}

/** Dark text on a soft rounded strip. */
export function pill(scene: Phaser.Scene, x: number, y: number, text: string, size: number, wrap: number): void {
  const t = label(scene, x, y, text, size, DARK, { wordWrap: { width: wrap } });
  const w = t.width + 44, h = t.height + 8;
  scene.children.moveBelow(scene.add.graphics().fillStyle(0xffffff, 0.62).fillRoundedRect(x - w / 2, y - h / 2, w, h, Math.min(24, h / 2)) as never, t as never);
}

export const star = (scene: Phaser.Scene, x: number, y: number, size: number, lit: boolean) =>
  picture(scene, x, y, `star-${size}-${lit}`, size, size, (c) => paintStar(c, size, lit));

export function iconImage(scene: Phaser.Scene, x: number, y: number, icon: Icon, size: number, tint = 0xffffff): Phaser.GameObjects.Image {
  const k = size / 48;
  return picture(scene, x, y, `glyph-${icon}-${size}`, size * 1.2, size * 1.2, (c) => { c.translate(size * 0.6, size * 0.6); c.scale(k, k); paintIcon(c, icon); }).setTint(tint);
}
