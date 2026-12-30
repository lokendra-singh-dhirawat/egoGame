import { audio } from '../audio/AudioEngine';
import { addBackdrop } from '../entities/Backdrop';
import { WORLDS } from '../levels';
import { paintBackdrop } from '../render/backdrop';
import { picture } from '../render/bake';
import { isOpen, MODE_INFO, type ListMode } from '../systems/progress';
import { save } from '../systems/save';
import { Button, DARK, iconImage, label, panel, pill, star, title } from '../ui/widgets';
import { BaseScene } from './BaseScene';

export class WorldsScene extends BaseScene<{ mode: ListMode }> {
  constructor() { super('Worlds'); }

  protected build(): void {
    const { w, h, portrait } = this.view, { mode } = this.args, info = MODE_INFO[mode];
    audio.playMusic('menu');
    addBackdrop(this, this.view, 'farm');
    title(this, w / 2, 72, info.name, 64);
    pill(this, w / 2, 140, info.blurb, 28, w - 260);
    new Button(this, 74, 74, { icon: 'back', tone: 'yellow' }, () => this.go('Menu'));

    WORLDS.forEach((world, i) => {
      const many = WORLDS.length, cw = portrait ? 760 : Math.min(340, (w - 60) / many - 20), ch = portrait ? Math.min(300, (h - 230) / many - 22) : 500;
      const x = portrait ? w / 2 : w / 2 + (i - (many - 1) / 2) * (cw + 20), y = portrait ? 200 + ch / 2 + i * (ch + 22) : h / 2 + 68;
      const open = isOpen(mode, world.levels[0]), done = world.levels.filter((l) => save.results[mode][l.id]);
      const card = this.add.container(x, y, [panel(this, 0, 0, cw, ch)]);
      const pw = portrait ? 320 : cw - 48, ph = portrait ? ch - 52 : 210;
      const px = portrait ? -cw / 2 + 28 + pw / 2 : 0, py = portrait ? -2 : -ch / 2 + 28 + ph / 2;
      card.add(picture(this, px, py, `card-${world.theme}-${pw}x${ph}`, pw, ph, (c) => { c.beginPath(); c.roundRect(0, 0, pw, ph, 22); c.clip(); c.scale(0.5, 0.5); paintBackdrop(c, pw * 2, ph * 2, world.theme); }));
      const tx = portrait ? 180 : 0, ty = portrait ? -ch / 2 + 48 : 40;
      const name = label(this, tx, ty, world.name, 38, DARK, { fontStyle: '800' }), room = portrait ? 380 : cw - 36;
      card.add(name.setScale(Math.min(1, room / name.width)));
      if (open) {
        const stars = done.reduce((n, l) => n + save.results[mode][l.id].stars, 0);
        card.add(mode === 'classic' ? star(this, tx - 66, ty + 52, 40, true) : iconImage(this, tx - 66, ty + 52, 'medal', 34, 0xef9f45));
        card.add(label(this, tx + 18, ty + 54, mode === 'classic' ? `${stars} / 30` : `${done.length} / 10`, 32, DARK));
        card.add(new Button(this, tx, ty + (portrait ? 116 : 126), { text: 'Go', tone: 'green', w: portrait ? 220 : 190, h: portrait ? 76 : 92, size: 38 }, () => this.go('Levels', { mode, world: i })).root);
      } else {
        const shade = this.add.graphics().fillStyle(0x2c1a45, 0.5).fillRoundedRect(px - pw / 2, py - ph / 2, pw, ph, 22);
        card.add([shade, iconImage(this, px, py, 'lock', 72)]);
        const need = mode === 'classic' ? `Finish ${WORLDS[i - 1]?.name} first` : `Beat ${world.name} in Classic first`;
        card.add(label(this, tx, ty + 80, need, 27, '#9a7f8f', { wordWrap: { width: portrait ? 330 : cw - 50 } }));
      }
      card.setScale(0.85).setAlpha(0);
      this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 300, delay: 60 + i * 80, ease: 'Back.out' });
    });
  }
}
