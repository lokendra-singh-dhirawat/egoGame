import { audio } from '../audio/AudioEngine';
import { addBackdrop } from '../entities/Backdrop';
import { dailyLevel, dayKey } from '../levels/daily';
import { save } from '../systems/save';
import { Button, DARK, label, panel, star, title } from '../ui/widgets';
import { BaseScene } from './BaseScene';

/** Days in a row with a win, counting back from today, or from yesterday if today is still to play. */
export function streak(daily: Record<string, unknown>, today = new Date()): number {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  if (!daily[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (daily[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export class DailyScene extends BaseScene {
  private countdown!: Phaser.GameObjects.Text;
  private day = '';

  constructor() { super('Daily'); }

  protected build(): void {
    const { w, h } = this.view, now = new Date();
    this.day = dayKey(now);
    const level = dailyLevel(this.day), result = save.daily[this.day];
    audio.playMusic('menu');
    addBackdrop(this, this.view, level.theme);
    title(this, w / 2, 74, 'Daily Puzzle', 64);
    new Button(this, 74, 74, { icon: 'back', tone: 'yellow' }, () => this.go('Menu'));

    const y = h / 2 + 50;
    panel(this, w / 2, y, 680, 560);
    label(this, w / 2, y - 222, now.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' }), 32, '#9a7f8f');
    label(this, w / 2, y - 172, level.name, 52, DARK, { fontStyle: '800' });
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i, 12), won = save.daily[dayKey(d)], x = w / 2 + (i - 3) * 86;
      star(this, x, y - 84, 66, !!won);
      label(this, x, y - 36, d.toLocaleDateString('en', { weekday: 'short' }), 23, i === 6 ? '#ef6f94' : '#9a7f8f');
    }
    const run = streak(save.daily, now);
    label(this, w / 2, y + 18, run > 1 ? `${run} days in a row!` : result ? 'Come back tomorrow to start a streak.' : 'One new puzzle, every day.', 30, DARK);
    if (result) label(this, w / 2, y + 62, `Your best: ${result.score.toLocaleString('en')} points, ${result.stars} ${result.stars === 1 ? 'star' : 'stars'}`, 27, '#7a5fe0');
    new Button(this, w / 2, y + 142, { icon: 'play', text: result ? 'Play again' : 'Play', tone: 'green', w: 400, h: 116 }, () => this.go('Game', { mode: 'daily', day: this.day })).pulse();
    this.countdown = label(this, w / 2, y + 232, '', 25, '#9a7f8f');
  }

  update(): void {
    if (!this.countdown?.active) return;
    const now = new Date();
    if (dayKey(now) !== this.day) { this.scene.restart(this.args); return; }
    const left = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()) / 1000);
    const text = `Next puzzle in ${[left / 3600, (left / 60) % 60, left % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':')}`;
    if (this.countdown.text !== text) this.countdown.setText(text);
  }
}
