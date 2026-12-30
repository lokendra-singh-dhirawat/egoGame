import type Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { GAME_TITLE } from '../config';
import { addBackdrop } from '../entities/Backdrop';
import { EggView } from '../entities/EggView';
import { LEVELS } from '../levels';
import { dayKey } from '../levels/daily';
import { ellipse, gradient, picture } from '../render/bake';
import { NEST_PIC, paintNestBack, paintNestFront } from '../render/props';
import { save } from '../systems/save';
import { isUnlocked, skinById, SKINS } from '../systems/skins';
import { Button, title } from '../ui/widgets';
import { BaseScene } from './BaseScene';

export class MenuScene extends BaseScene {
  private egg: EggView | null = null;

  constructor() { super('Menu'); }

  protected build(): void {
    const { w, h, portrait } = this.view, cx = w / 2;
    audio.playMusic('menu');
    addBackdrop(this, this.view, 'farm');
    this.logo(cx, portrait ? h * 0.17 : 112);

    const ex = portrait ? cx : cx - 285, ey = portrait ? h * 0.52 : h * 0.79;
    picture(this, ex, ey + 14, 'mound', 520, 150, (c) => { ellipse(c, 260, 92, 250, 52, 'rgba(40,90,50,.25)'); ellipse(c, 260, 78, 230, 50, gradient(c, 30, 130, '#8fdc62', '#4a9f4f')); });
    const nest = (paint: typeof paintNestBack, name: string) => picture(this, ex, ey - 82, name, NEST_PIC * 2, NEST_PIC * 2, (c) => { c.scale(2, 2); paint(c); });
    nest(paintNestBack, 'big-nest-back');
    const skin = skinById(save.skin);
    const egg = this.egg = new EggView(this, ex, ey - 100, skin, 3.1);
    egg.feel('idle');
    nest(paintNestFront, 'big-nest-front');
    egg.root.setInteractive({ hitArea: { x: -75, y: -85, width: 150, height: 160 }, hitAreaCallback: (a: { x: number; y: number; width: number; height: number }, x: number, y: number) => x > a.x && x < a.x + a.width && y > a.y && y < a.y + a.height, useHandCursor: true });
    egg.root.on('pointerdown', () => {
      audio.unlock(); audio.play('chirp');
      egg.feel('joy', 0.9);
      this.tweens.add({ targets: egg.root, y: ey - 160, duration: 190, yoyo: true, ease: 'Quad.out' });
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => egg.lookAt(p.x / this.view.zoom - ex, p.y / this.view.zoom - (ey - 120)));

    const next = LEVELS.find((l) => !save.results.classic[l.id]), started = Object.keys(save.results.classic).length > 0;
    const bx = portrait ? cx : cx + 265, by = portrait ? h * 0.63 : h * 0.375, step = portrait ? Math.min(128, h * 0.092) : 116;
    const big = { w: 460, h: 120, size: 48 }, mid = { w: 460, h: 94, size: 34 };
    new Button(this, bx, by, { icon: 'play', text: started ? 'Continue' : 'Play', tone: 'green', ...big }, () => (next ? this.go('Game', { mode: 'classic', levelId: next.id }) : this.go('Worlds', { mode: 'classic' }))).pulse();
    new Button(this, bx, by + step, { icon: 'grid', text: 'Levels', tone: 'blue', ...mid }, () => this.go('Worlds', { mode: 'classic' }));
    new Button(this, bx - 118, by + step * 1.94, { icon: 'medal', text: 'Challenge', tone: 'yellow', ...mid, w: 224, size: 26 }, () => this.go('Worlds', { mode: 'challenge' }));
    new Button(this, bx + 118, by + step * 1.94, { icon: 'heart', text: 'Perfect', tone: 'pink', ...mid, w: 224, size: 26 }, () => this.go('Worlds', { mode: 'perfect' }));
    const daily = new Button(this, bx, by + step * 2.88, { icon: 'calendar', text: 'Daily Road', tone: 'violet', ...mid }, () => this.go('Daily'));
    if (!save.daily[dayKey()]) this.badge(daily, 212, -38);

    new Button(this, w - 74, 74, { icon: 'gear', tone: 'grey', w: 96, h: 96 }, () => this.go('Settings'));
    new Button(this, w - 182, 74, { icon: 'info', tone: 'blue', w: 96, h: 96 }, () => this.go('About'));
    const outfits = new Button(this, 74, 74, { icon: 'egg', tone: 'pink', w: 96, h: 96 }, () => this.go('Skins'));
    if (SKINS.some((s) => isUnlocked(s, save) && !save.seenSkins.includes(s.id))) this.badge(outfits, 38, -36);
  }

  private badge(b: Button, x: number, y: number): void {
    const dot = picture(this, x, y, 'badge', 40, 40, (c) => { ellipse(c, 20, 20, 17, 17, '#fff'); ellipse(c, 20, 20, 13, 13, '#ff4f6d'); });
    b.root.add(dot);
    this.tweens.add({ targets: dot, scale: dot.scale * 1.2, duration: 500, yoyo: true, repeat: -1 });
  }

  /** Letters sit on a gentle arc and bob in turn. */
  private logo(cx: number, y: number): void {
    // An upright screen has room for two lines, and so for larger letters.
    const words = GAME_TITLE.split(' '), lines = this.view.portrait && words.length > 1 ? [words.slice(0, -1).join(' '), words[words.length - 1]] : [GAME_TITLE];
    let first = 0;
    lines.forEach((text, i) => { this.logoLine(text, cx, y + (i - (lines.length - 1) / 2) * 118, first); first += text.length; });
  }

  private logoLine(text: string, cx: number, y: number, first: number): void {
    const letters = [...text].map((ch) => title(this, 0, 0, ch, 112)), wide = letters.map((l) => (l.text === ' ' ? 34 : l.width - 50));
    const k = Math.min(1, (this.view.w - (this.view.portrait ? 90 : 560)) / wide.reduce((a, b) => a + b, 0)), widths = wide.map((n) => n * k), total = widths.reduce((a, b) => a + b, 0);
    const colours = ['#ffe07a', '#ffb0c2', '#9be86a', '#8fdcff'];
    let x = cx - total / 2;
    letters.forEach((l, i) => {
      const mid = x + widths[i] / 2, u = (mid - cx) / (total / 2);
      x += widths[i];
      l.setScale(k).setPosition(mid, y + u * u * 26).setAngle(u * 7).setColor(colours[(first + i) % colours.length]).setStroke('#46305e', 24);
      this.tweens.add({ targets: l, y: '-=9', duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (first + i) * 90 });
    });
  }

  update(_t: number, ms: number): void { if (this.egg?.root.active) this.egg.update(Math.min(ms, 50) / 1000); }
}
