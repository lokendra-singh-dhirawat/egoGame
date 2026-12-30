import type Phaser from 'phaser';
import type { Level } from '../levels/types';
import type { Insets } from '../systems/Follow';
import type { Journey } from '../systems/Journey';
import { COIN_PIC, GEM_PIC, NEST_PIC, paintCoin, paintGem, paintNestBack, paintNestFront } from '../render/props';
import { picture } from '../render/bake';
import type { View } from '../utils/view';
import { InkMeter } from './InkMeter';
import { Pad } from './Pad';
import { Button, iconImage, title, type ButtonOptions } from './widgets';

export type HudAction = 'pause' | 'restart' | 'pencil' | 'eraser' | 'undo' | 'zoom' | 'hint';
/** The part of the screen that buttons leave free. */
export const insetsFor = (view: View): Insets => (view.portrait ? { top: 210, right: 0, bottom: 380, left: 0 } : { top: 96, right: 0, bottom: 130, left: 0 });

/** Buttons, meters and counters over the game. */
export class Hud {
  readonly pads: { left: Pad; right: Pad; hop: Pad };
  readonly buttons: Record<HudAction, Button>;
  private readonly meter: InkMeter;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly marker: Phaser.GameObjects.Image;
  private readonly coins: Phaser.GameObjects.Text;
  private readonly clock: Phaser.GameObjects.Text;
  private readonly gems: Phaser.GameObjects.Image[];
  private readonly eggs: Phaser.GameObjects.Text | null;
  private readonly road: { x: number; y: number; len: number };
  private shown = '';

  constructor(scene: Phaser.Scene, view: View, private readonly level: Level, private readonly journey: Journey, name: string, lives: boolean, act: (a: HudAction) => void) {
    const { w, h, portrait: up } = view, small = up ? 104 : 84;
    const button = (a: HudAction, x: number, y: number, o: ButtonOptions) => new Button(scene, x, y, { w: small, h: small, ...o }, () => act(a));
    const tx = up ? w / 2 - 30 : w - 64, tool = (i: number): [number, number] => (up ? [tx + i * (small + 14), h - 292] : [tx, 176 + i * 98]);
    this.buttons = {
      pause: button('pause', up ? 72 : 62, 62, { icon: 'pause', tone: 'yellow' }),
      restart: button('restart', up ? 190 : 156, 62, { icon: 'reset', tone: 'blue' }),
      pencil: button('pencil', ...tool(0), { icon: 'pencil', tone: 'violet' }),
      eraser: button('eraser', ...tool(1), { icon: 'eraser', tone: 'grey' }),
      undo: button('undo', ...tool(2), { icon: 'undo', tone: 'blue' }),
      zoom: button('zoom', ...tool(3), { icon: 'zoom', tone: 'blue' }),
      hint: button('hint', up ? 72 : 62, up ? h - 292 : 176, { icon: 'hint', tone: 'yellow' }),
    };
    this.buttons.hint.root.setVisible(false);

    const ps = up ? 188 : 142, py = h - ps / 2 - (up ? 34 : 22);
    this.pads = { left: new Pad(scene, ps / 2 + 26, py, ps, 'left', 'green'), right: new Pad(scene, ps * 1.5 + 54, py, ps, 'right', 'green'), hop: new Pad(scene, w - ps / 2 - 30, py, ps, 'hop', 'pink') };

    const len = up ? w - 250 : Math.min(520, w - 900);
    this.road = { x: w / 2 - len / 2, y: up ? 150 : 32, len };
    this.bar = scene.add.graphics();
    picture(scene, w / 2 + len / 2 + 34, this.road.y - 6, 'nest-small', 60, 60, (c) => { c.scale(60 / NEST_PIC, 60 / NEST_PIC); paintNestBack(c); paintNestFront(c); });
    this.marker = iconImage(scene, 0, this.road.y - 2, 'egg', 34);
    this.meter = new InkMeter(scene, w / 2 + 14, this.road.y + (up ? 46 : 36), Math.min(len, 420));

    const cx = w - (up ? 118 : 112);
    picture(scene, cx - 48, 36, 'coin', COIN_PIC, COIN_PIC, paintCoin);
    this.coins = title(scene, cx - 18, 36, '', 32).setOrigin(0, 0.5);
    this.gems = level.gems.map((_, i) => { const p = picture(scene, cx - 48 + i * 46, 82, 'gem', GEM_PIC, GEM_PIC, paintGem); return p.setScale(p.scale * 0.66); });
    title(scene, up ? w / 2 : 222, up ? 42 : 40, name, up ? 38 : 30).setOrigin(up ? 0.5 : 0, 0.5);
    this.clock = title(scene, up ? w / 2 : 222, up ? 88 : 80, '', 28, '#ffe07a').setOrigin(up ? 0.5 : 0, 0.5);
    this.eggs = lives ? title(scene, up ? w / 2 + 90 : 330, up ? 88 : 80, '', 28, '#ffb0c2').setOrigin(0, 0.5) : null;
  }

  update(dt: number, now: { coins: number; gems: boolean[]; seconds: number; limit: number; ink: number; lives: number; checkpoint: number; tool: 'pencil' | 'eraser'; undo: boolean }): void {
    this.meter.set(now.ink); this.meter.update(dt);
    const { x, y, len } = this.road, k = this.journey.share, g = this.bar.clear();
    g.fillStyle(0x46305e, 0.85).fillRoundedRect(x - 5, y - 9, len + 10, 18, 9).fillStyle(0xffffff, 0.28).fillRoundedRect(x, y - 4, len, 8, 4);
    if (k > 0.02) g.fillStyle(0x9be86a).fillRoundedRect(x, y - 4, len * k, 8, 4);
    this.level.checkpoints.forEach((c, i) => { const r = this.level.route.findIndex((p) => p.x === c.x && Math.abs(p.y - c.y) < 60); if (r >= 0) g.fillStyle(0x46305e).fillCircle(x + len * this.journey.shareOf(r), y, 9).fillStyle(i <= now.checkpoint ? 0xffd24a : 0xcfc6e2).fillCircle(x + len * this.journey.shareOf(r), y, 6); });
    this.marker.setX(x + len * k);
    this.gems.forEach((p, i) => p.setAlpha(now.gems[i] ? 1 : 0.3).setTint(now.gems[i] ? 0xffffff : 0x9a8fb8));
    this.buttons.undo.setEnabled(now.undo); this.buttons.eraser.setEnabled(now.undo || now.tool === 'eraser');
    const s = Math.floor(now.seconds), text = `${now.coins}|${s}|${now.lives}|${now.tool}`;
    if (text === this.shown) return;
    this.shown = text;
    this.coins.setText(`${now.coins}/${this.level.coins.length}`);
    this.clock.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`).setColor(s <= now.limit ? '#ffe07a' : '#ffffff');
    this.eggs?.setText(`${now.lives} ${now.lives === 1 ? 'egg' : 'eggs'}`);
    this.buttons.pencil.setTone(now.tool === 'pencil' ? 'violet' : 'grey'); this.buttons.eraser.setTone(now.tool === 'eraser' ? 'violet' : 'grey');
  }

}
