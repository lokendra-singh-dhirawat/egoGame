import type Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import type { Level } from '../levels/types';
import type { LossReason } from '../physics/Simulation';
import { GEMS, HOME, SWIFT, starsOf, timeLimit, type Run } from '../systems/scoring';
import type { View } from '../utils/view';
import { Dialog } from './dialog';
import { soundRow } from './sound';
import { Button, DARK, label, star } from './widgets';

const LOSS: Record<LossReason, [string, string]> = {
  broken: ['Cracked it!', 'That landing was much too hard.'],
  cracked: ['Not perfect!', 'Perfect Save allows no cracks at all.'],
  spikes: ['Ouch!', 'Pointy things and eggs do not mix.'],
  thorns: ['Prickly!', 'Watch for stirring soil, and for flowers that spit seeds.'],
  arrow: ['Bullseye!', 'Watch the crossbow glow, then go. A line stops arrows too.'],
  laser: ['Zapped!', 'Wait for the beam to rest, or draw a line to block it.'],
  shock: ['Struck!', 'The cloud flickers just before it strikes.'],
  burnt: ['Overcooked!', 'Flames need a breather. So wait for one.'],
  lava: ['Hard-boiled!', 'Lava is far too hot for an egg.'],
  poison: ['Phew!', 'Hold your breath until the gas clears.'],
  stung: ['Buzz off!', 'Slip by when the insects have flown past.'],
  bitten: ['Chomp!', 'Hungry mouths open and shut to a beat.'],
  sawn: ['Sliced!', 'Follow the dotted rail to see where the blade goes.'],
  smashed: ['Whack!', 'Go just after it swings past.'],
  crushed: ['Squashed!', 'It trembles before it slams.'],
  rock: ['Look out above!', 'Falling things shake before they drop.'],
  lost: ['Bye-bye, egg!', 'He fell right out of the picture.'],
};

const clockOf = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** The three aims of a level, with stars for those already met. */
function aims(scene: Phaser.Scene, d: Dialog, level: Level, goals: number, y: number, show: boolean): void {
  [[HOME, 'Reach the nest'], [GEMS, 'Find 3 gems'], [SWIFT, `Under ${clockOf(timeLimit(level) + 1)}`]].forEach(([goal, text], i) => {
    const x = (i - 1) * 176, size = show ? (i === 1 ? 126 : 108) : 58, sy = y - (show && i === 1 ? 14 : 0), got = (goals & (goal as number)) > 0;
    d.add(star(scene, x, sy, size, false), label(scene, x, y + size * 0.5 + (show ? 14 : 12), text as string, 24, got ? DARK : '#9a7f8f'));
    if (!got) return;
    const lit = star(scene, x, sy, size, true), s = lit.scale;
    d.add(lit);
    if (show) { lit.setScale(0); scene.tweens.add({ targets: lit, scale: s, angle: { from: -60, to: 0 }, delay: 260 + i * 230, duration: 380, ease: 'Back.out', onStart: () => audio.play('star', i / 2) }); }
  });
}

export interface WinChoices { again(): void; levels(): void; next: (() => void) | null; share: (() => void) | null; last: boolean }
export function winDialog(scene: Phaser.Scene, view: View, level: Level, run: Run, goals: number, score: number, best: boolean, outfit: string | undefined, go: WinChoices): Dialog {
  const n = starsOf(goals), d = new Dialog(scene, view, 640, 600, n === 3 ? 'Eggcellent!' : 'Safe and sound!', '#a9f07a');
  aims(scene, d, level, goals, -168, true);
  // The score counts up.
  const points = label(scene, 0, -42, '0', 66, '#ef6f94', { fontStyle: '800' });
  d.add(points, label(scene, 0, 6, best ? 'New best score!' : 'points', 28, DARK));
  scene.tweens.addCounter({ from: 0, to: score, duration: 900, delay: 250, ease: 'Quad.out', onUpdate: (t) => { if (points.active) points.setText(Math.round(t.getValue() ?? score).toLocaleString('en')); } });
  const facts: [string, string][] = [['Time', clockOf(run.seconds)], ['Coins', `${run.coins}/${level.coins.length}`], ['Gems', `${run.gems}/${level.gems.length}`], ['Spills', `${run.deaths}`]];
  facts.forEach(([k, v], i) => d.add(label(scene, (i - 1.5) * 140, 62, v, 34, DARK, { fontStyle: '800' }), label(scene, (i - 1.5) * 140, 94, k, 24, '#9a7f8f')));
  if (go.last) d.add(label(scene, 0, outfit ? 124 : 140, 'That was the last level. You did it!', 28, '#7a5fe0', { fontStyle: '800' }));
  if (outfit) { d.add(label(scene, 0, go.last ? 152 : 140, `New outfit unlocked: ${outfit}!`, 28, '#7a5fe0', { fontStyle: '800' })); scene.time.delayedCall(1000, () => audio.play('unlock')); }
  d.add(new Button(scene, -215, 224, { icon: 'reset', tone: 'yellow', w: 110, h: 100 }, go.again).root, new Button(scene, -90, 224, { icon: 'grid', tone: 'blue', w: 110, h: 100 }, go.levels).root);
  const main = go.next ?? go.levels;
  if (go.share) d.add(new Button(scene, 130, 224, { text: 'Share', icon: 'heart', tone: 'pink', w: 280, h: 110 }, go.share).root);
  else d.add(new Button(scene, 130, 224, { icon: go.next ? 'next' : 'tick', text: go.next ? 'Next' : 'Done', tone: 'green', w: 280, h: 110 }, main).pulse().root);
  d.main = main;
  return d;
}

export function lossDialog(scene: Phaser.Scene, view: View, why: LossReason, o: { out: string | null; flag: boolean; hint: (() => void) | null; again(): void; levels(): void }): Dialog {
  const [head, line] = LOSS[why], d = new Dialog(scene, view, 620, 380, o.out ?? head, '#ff9fb0');
  d.add(label(scene, 0, -84, line, 31, DARK, { wordWrap: { width: 530 } }));
  d.add(label(scene, 0, -14, o.out ? 'Back to the very start.' : o.hint ? 'Tap the bulb to see where to draw.' : o.flag ? 'Back to the last flag.' : 'Wobbin believes in you!', 26, '#9a7f8f'));
  d.add(new Button(scene, -210, 90, { icon: 'grid', tone: 'blue', w: 110, h: 104 }, o.levels).root);
  if (o.hint) d.add(new Button(scene, -84, 90, { icon: 'hint', tone: 'yellow', w: 110, h: 104 }, o.hint).root);
  const w = o.hint ? 260 : 380;
  d.add(new Button(scene, 265 - w / 2, 90, { icon: o.flag && !o.out ? 'flag' : 'reset', text: 'Try again', size: 36, tone: 'green', w, h: 114 }, o.again).pulse().root);
  d.main = o.again;
  return d;
}

export function pauseDialog(scene: Phaser.Scene, view: View, level: Level, goals: number, o: { resume(): void; restart(): void; flag: (() => void) | null; levels(): void }): Dialog {
  const d = new Dialog(scene, view, 640, 660, 'Paused');
  d.add(label(scene, 0, -244, level.name, 34, DARK, { fontStyle: '800' }));
  aims(scene, d, level, goals, -180, false);
  d.add(new Button(scene, 0, -44, { icon: 'play', text: 'Resume', tone: 'green', w: 540, h: 100 }, o.resume).root);
  const w = o.flag ? 172 : 262, row: [ButtonIcon, string, 'yellow' | 'violet' | 'blue', () => void][] = [['reset', 'Restart', 'yellow', o.restart], ...(o.flag ? [['flag', 'To flag', 'violet', o.flag] as [ButtonIcon, string, 'violet', () => void]] : []), ['grid', 'Levels', 'blue', o.levels]];
  row.forEach(([icon, text, tone, run], i) => d.add(new Button(scene, (i - (row.length - 1) / 2) * (w + 12), 64, { icon, text, tone, w, h: 88, size: o.flag ? 24 : 30 }, run).root));
  d.add(...soundRow(scene, 0, 166, 'music', 540), ...soundRow(scene, 0, 258, 'sound', 540));
  d.main = o.resume;
  return d;
}
type ButtonIcon = 'reset' | 'flag' | 'grid';
