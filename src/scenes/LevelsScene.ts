import { audio } from '../audio/AudioEngine';
import { addBackdrop } from '../entities/Backdrop';
import { WORLDS } from '../levels';
import { isOpen, MODE_INFO, type ListMode } from '../systems/progress';
import { save } from '../systems/save';
import { Button, iconImage, star, title } from '../ui/widgets';
import { BaseScene } from './BaseScene';

export class LevelsScene extends BaseScene<{ mode: ListMode; world: number }> {
  constructor() { super('Levels'); }

  protected build(): void {
    const { w, h, portrait } = this.view, { mode, world } = this.args, { theme, name, levels } = WORLDS[world];
    audio.playMusic('menu');
    addBackdrop(this, this.view, theme);
    title(this, w / 2, 70, name, 62);
    title(this, w / 2, 130, MODE_INFO[mode].name, 32, '#ffe07a');
    new Button(this, 74, 74, { icon: 'back', tone: 'yellow' }, () => this.go('Worlds', { mode }));

    const cols = portrait ? 2 : 5, cw = portrait ? 340 : 180, ch = portrait ? 158 : 210, gx = portrait ? 40 : 24, gy = portrait ? 26 : 34;
    const rows = 10 / cols, x0 = w / 2 - ((cols - 1) * (cw + gx)) / 2, y0 = (h + 130) / 2 - ((rows - 1) * (ch + gy)) / 2;
    const newest = levels.findIndex((l) => isOpen(mode, l) && !save.results[mode][l.id]);
    levels.forEach((level, i) => {
      const x = x0 + (i % cols) * (cw + gx), y = y0 + Math.floor(i / cols) * (ch + gy), result = save.results[mode][level.id], open = isOpen(mode, level);
      const b = new Button(this, x, y, { tone: !open ? 'grey' : result ? 'blue' : 'green', w: cw, h: ch, round: false }, () => this.go('Game', { mode, levelId: level.id }));
      if (!open) { b.root.add(iconImage(this, 0, 0, 'lock', 56)); b.setEnabled(false).setAlpha(0.72); return; }
      b.root.add(title(this, 0, -26, `${i + 1}`, 68));
      if (mode === 'classic') for (let s = 0; s < 3; s++) b.root.add(star(this, (s - 1) * 50, ch / 2 - 46, 46, (result?.stars ?? 0) > s));
      else b.root.add(iconImage(this, 0, ch / 2 - 44, 'medal', 46, result ? 0xffd84d : 0xffffff).setAlpha(result ? 1 : 0.35));
      if (i === newest) b.pulse();
    });

    if (world > 0) new Button(this, 64, h - 74, { icon: 'back', tone: 'blue', w: 88, h: 88 }, () => this.go('Levels', { mode, world: world - 1 }));
    if (world < WORLDS.length - 1 && isOpen(mode, WORLDS[world + 1].levels[0])) new Button(this, w - 64, h - 74, { icon: 'next', tone: 'blue', w: 88, h: 88 }, () => this.go('Levels', { mode, world: world + 1 }));
  }
}
