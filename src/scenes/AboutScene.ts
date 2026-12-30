import { audio } from '../audio/AudioEngine';
import { EGG_NAME, GAME_TITLE } from '../config';
import { addBackdrop } from '../entities/Backdrop';
import { Button, DARK, iconImage, label, panel, title } from '../ui/widgets';
import type { Icon } from '../ui/icons';
import { BaseScene } from './BaseScene';

const HOW: [Icon, string][] = [
  ['right', 'Hold the arrows to roll left and right. Keys: A and D, or the arrow keys.'],
  ['hop', 'Tap to hop. Key: Space.'],
  ['pencil', 'Draw on the world to make bridges, ramps and shields. Time slows while you draw.'],
  ['flag', 'Flags save your place and refill your ink.'],
];

export class AboutScene extends BaseScene {
  constructor() { super('About'); }

  protected build(): void {
    const { w, h } = this.view, y = h / 2 + 50;
    audio.playMusic('menu');
    addBackdrop(this, this.view, 'garden');
    title(this, w / 2, 74, 'About', 64);
    new Button(this, 74, 74, { icon: 'back', tone: 'yellow' }, () => this.go('Menu'));
    panel(this, w / 2, y, 800, 600);
    label(this, w / 2, y - 252, GAME_TITLE, 46, DARK, { fontStyle: '800' });
    label(this, w / 2, y - 204, `${EGG_NAME} has rolled away. Help him home!`, 26, '#9a7f8f', { wordWrap: { width: 700 } });
    HOW.forEach(([icon, text], i) => {
      const ly = y - 126 + i * 82;
      iconImage(this, w / 2 - 334, ly, icon, 48, 0x7a5fe0);
      label(this, w / 2 - 284, ly, text, 26, DARK, { align: 'left', wordWrap: { width: 620 } }).setOrigin(0, 0.5);
    });
    label(this, w / 2, y + 232, 'All pictures, tunes and sounds are made in code for this game.\nBuilt with Phaser and Matter.js (MIT). Lettering: Baloo 2 (OFL).', 23, '#9a7f8f', { wordWrap: { width: 720 } });
  }
}
