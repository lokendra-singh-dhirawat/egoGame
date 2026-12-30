import { audio } from '../audio/AudioEngine';
import { addBackdrop } from '../entities/Backdrop';
import { LEVELS } from '../levels';
import { resetSave, save, totals } from '../systems/save';
import { Dialog } from '../ui/dialog';
import { soundRow } from '../ui/sound';
import { Button, DARK, label, panel, title } from '../ui/widgets';
import { BaseScene } from './BaseScene';

export class SettingsScene extends BaseScene {
  constructor() { super('Settings'); }

  protected build(): void {
    const { w, h } = this.view, t = totals(save), s = save.stats, y = h / 2 + 54;
    audio.playMusic('menu');
    addBackdrop(this, this.view, 'snow');
    title(this, w / 2, 74, 'Settings', 64);
    new Button(this, 74, 74, { icon: 'back', tone: 'yellow' }, () => this.go('Menu'));
    panel(this, w / 2, y, 760, 620);

    soundRow(this, w / 2, y - 240, 'music', 620); soundRow(this, w / 2, y - 152, 'sound', 620);

    const scores = Object.values(save.results.classic).map((r) => r.score);
    const facts: [string, string | number][] = [
      ['Levels completed', `${t.levels} / ${LEVELS.length}`], ['Stars', `${t.stars} / ${LEVELS.length * 3}`], ['Best level score', Math.max(0, ...scores).toLocaleString('en')],
      ['Trips begun', s.launches], ['Eggs broken', s.breaks], ['Time on wins', `${Math.floor(s.seconds / 60)}m ${s.seconds % 60}s`],
    ];
    facts.forEach(([k, v], i) => {
      label(this, w / 2 - 310, y - 78 + i * 45, k, 28, '#9a7f8f').setOrigin(0, 0.5);
      label(this, w / 2 + 310, y - 78 + i * 45, `${v}`, 30, DARK, { fontStyle: '800' }).setOrigin(1, 0.5);
    });
    new Button(this, w / 2 - 160, y + 238, { icon: 'bin', text: 'Erase progress', tone: 'pink', w: 330, h: 88, size: 27 }, () => this.confirm());
    new Button(this, w / 2 + 170, y + 238, { icon: 'info', text: 'About', tone: 'blue', w: 290, h: 88, size: 30 }, () => this.go('About'));
  }

  private confirm(): void {
    const d = new Dialog(this, this.view, 580, 360, 'Are you sure?', '#ff9fb0');
    d.add(label(this, 0, -50, 'All stars, medals and outfits will be lost.', 30, DARK, { wordWrap: { width: 460 } }));
    d.add(new Button(this, -130, 76, { text: 'Keep', tone: 'green', w: 230, h: 104 }, () => d.close()).root);
    d.add(new Button(this, 130, 76, { text: 'Erase', tone: 'pink', w: 230, h: 104 }, () => { resetSave(); this.scene.restart(this.args); }).root);
  }
}
