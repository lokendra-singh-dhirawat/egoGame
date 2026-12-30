import { audio } from '../audio/AudioEngine';
import { addBackdrop } from '../entities/Backdrop';
import { EggView } from '../entities/EggView';
import { persist, save, totals } from '../systems/save';
import { isUnlocked, NEED_LABEL, SKINS } from '../systems/skins';
import { Button, iconImage, label, pill, title } from '../ui/widgets';
import { BaseScene } from './BaseScene';

export class SkinsScene extends BaseScene {
  private eggs: EggView[] = [];

  constructor() { super('Skins'); }

  protected build(): void {
    const { w, h, portrait } = this.view, t = totals(save);
    audio.playMusic('menu');
    addBackdrop(this, this.view, 'desert');
    title(this, w / 2, 70, 'Egg Wardrobe', 62);
    pill(this, w / 2, 136, `${t.stars} stars    ${t.medals} medals    ${t.daily} daily wins`, 28, w - 260);
    new Button(this, 74, 74, { icon: 'back', tone: 'yellow' }, () => this.go('Menu'));

    const cols = portrait ? 3 : 5, cw = portrait ? 250 : 204, ch = portrait ? 236 : 290, gap = 20, rows = Math.ceil(SKINS.length / cols);
    const x0 = w / 2 - ((cols - 1) * (cw + gap)) / 2, y0 = (h + 140) / 2 - ((rows - 1) * (ch + gap)) / 2;
    this.eggs = SKINS.map((skin, i) => {
      const x = x0 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (ch + gap), open = isUnlocked(skin, save), worn = save.skin === skin.id;
      const b = new Button(this, x, y, { tone: worn ? 'green' : open ? 'blue' : 'grey', w: cw, h: ch, round: false }, () => {
        if (!open) return;
        save.skin = skin.id;
        persist();
        audio.play('chirp');
        this.scene.restart(this.args);
      });
      const egg = new EggView(this, 0, -14, skin, portrait ? 1.7 : 1.9);
      b.root.add(egg.root);
      if (open) {
        egg.feel(worn ? 'joy' : 'idle');
        b.root.add(label(this, 0, ch / 2 - 40, skin.name, 27, '#ffffff', { fontStyle: '800' }));
        if (worn) b.root.add(iconImage(this, cw / 2 - 30, -ch / 2 + 30, 'tick', 34));
        else if (!save.seenSkins.includes(skin.id)) b.root.add(title(this, cw / 2 - 40, -ch / 2 + 24, 'New!', 26, '#ffe07a').setAngle(10));
      } else {
        egg.root.setAlpha(0.35);
        b.root.add([iconImage(this, 0, -14, 'lock', 58), label(this, 0, ch / 2 - 40, `${skin.need.count} ${NEED_LABEL[skin.need.kind]}`, 25, '#ffffff', { fontStyle: '800' })]);
      }
      return egg;
    });
    save.seenSkins = SKINS.filter((s) => isUnlocked(s, save)).map((s) => s.id);
    persist();
  }

  update(_t: number, ms: number): void { for (const e of this.eggs) if (e.root.active) e.update(Math.min(ms, 50) / 1000); }
}
