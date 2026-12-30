import { seededRandom } from '../utils/random';
import { LevelMap } from './build';
import type { Level, Mood, Theme } from './types';

type Spot = { x: number; y: number };
interface Kit { m: LevelMap; n: (lo: number, hi: number) => number; flip: () => boolean }
/** Adds one stretch of road, starting and ending on safe, level ground. Returns where it ends. */
export type Stretch = (k: Kit, at: Spot) => Spot;

/** Every stretch can be crossed on its own, so any chain of them can be too. The tests play each one. */
export const STRETCHES: Record<string, Stretch> = {
  gap({ m, n }, { x, y }) { const w = n(380, 470), y2 = y + n(-90, 60), far = x + 200 + w; m.land([[x, y], [x + 200, y]]).bridge(x + 200, y, far, y2).arc(x + 200 + w / 2, Math.min(y, y2) - 50, 5, w - 120, 30).land([[far, y2], [far + 260, y2]]); return { x: far + 260, y: y2 }; },
  hills({ m, n }, { x, y }) { const h = n(80, 150); m.land([[x, y], [x + 160, y], [x + 400, y - h], [x + 640, y], [x + 820, y]]).row(x + 200, y - 60, 4, 50, -h / 5).spikes(x + 690, x + 740, y); return { x: x + 820, y }; },
  bees({ m, n, flip }, { x, y }) { m.land([[x, y], [x + 900, y]]).patrol('bee', x + 320, y - 230, 0, 190, n(30, 38) / 10).patrol('bee', x + 600, y - 230, 0, 190, n(30, 38) / 10, 0.5); if (flip()) m.box(x + 440, y - 50, x + 480, y, 'wood'); m.row(x + 380, y - 90, 4); return { x: x + 900, y }; },
  garden({ m, n }, { x, y }) { m.land([[x, y], [x + 960, y]]).chomper(x + 340, y, 1.2, 1.8, n(0, 15) / 10).chomper(x + 660, y, 1.2, 1.8, n(0, 15) / 10).row(x + 420, y - 40, 4); return { x: x + 960, y }; },
  ferry({ m, n }, { x, y }) { const w = n(260, 420); m.land([[x, y], [x + 200, y]]).mover(x + 290, y + 12, 150, w, 0, Math.max(5.5, Math.round(w / 5.6) / 10)).arc(x + 290 + w / 2, y - 60, 5, w, 40).land([[x + 380 + w, y], [x + 640 + w, y]]); return { x: x + 640 + w, y }; },
  thorns({ m, n }, { x, y }) { const s = n(0, 10) / 10; m.land([[x, y], [x + 1000, y]]).popper('thorn', x + 300, y, 80, 1, 1.5, s).popper('thorn', x + 480, y, 80, 1, 1.5, s + 0.9).popper('thorn', x + 660, y, 80, 1, 1.5, s + 1.8).row(x + 340, y - 40, 3); return { x: x + 1000, y }; },
  arrows({ m, n }, { x, y }) { m.land([[x, y], [x + 260, y], [x + 420, y - 80], [x + 900, y - 80]]).shooter(x + 560, y - 480, 90, n(17, 22) / 10).shooter(x + 700, y - 480, 90, n(17, 22) / 10, { first: 1.8 }).box(x + 520, y - 530, x + 740, y - 480, 'rock').row(x + 480, y - 120, 5); return { x: x + 900, y: y - 80 }; },
  crumbles({ m, n }, { x, y }) { const k = n(3, 5); m.land([[x, y], [x + 200, y]]).crumble(x + 245, y, k).row(x + 245, y - 60, k, 90).land([[x + 200 + k * 90, y], [x + 460 + k * 90, y]]); return { x: x + 460 + k * 90, y }; },
  swing({ m, n }, { x, y }) { m.land([[x, y], [x + 760, y]]).pendulum('vine', x + 380, y - 360, 300, 0.85, n(26, 32) / 10).row(x + 300, y - 40, 4); return { x: x + 760, y }; },
  geyser({ m, n }, { x, y }) { const up = n(220, 300); m.land([[x, y], [x + 460, y]]).geyser(x + 380, y - up - 90, y, 2.6, 1.5).flat(x + 480, x + 960, y - up, 100).row(x + 540, y - up - 40, 5); return { x: x + 960, y: y - up }; },
  slope({ m, n }, { x, y }) { const d = n(140, 240); m.land([[x, y], [x + 200, y], [x + 620, y + d], [x + 860, y + d]]).drop('rock', x + 420, y - 300, 24).row(x + 260, y - 20, 5, 60, Math.round((60 * d) / 420)); return { x: x + 860, y: y + d }; },
};
const NAMES = ['Morning Roll', 'Shell We Go?', 'Sunny Side Up', 'The Long Way Home', 'Over Easy', 'Scramble!', 'Rise and Shine', 'Free Range', 'Hard to Beat', 'Egg on the Run'];
const THEMES: Theme[] = ['desert', 'space', 'farm', 'snow', 'forest', 'garden', 'falls', 'haunted', 'volcano'];
const MOODS: Mood[] = ['dawn', 'noon', 'dusk', 'night'];

/** The player's own calendar day. */
export const dayKey = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function chain(id: string, names: string[], rnd: () => number, theme: Theme, mood: Mood, title = NAMES[0]): Level {
  const m = new LevelMap(id, title, 'A new road every day. Draw where it is broken.', { theme, mood, w: 0, h: 1700 });
  const kit: Kit = { m, n: (lo, hi) => Math.round(lo + rnd() * (hi - lo)), flip: () => rnd() < 0.5 };
  let at: Spot = { x: 300, y: 950 };
  m.start(150, at.y).land([[0, at.y], [300, at.y]]);
  names.forEach((name, i) => {
    at = STRETCHES[name](kit, at);
    m.via(at.x - 60, at.y - 24);
    if (i % 2 === 0 && m.level.gems.length < 3) m.gem(at.x - 60, at.y - 110);
    if (i < names.length - 1 && i % 2) m.check(at.x - 40, at.y);
  });
  m.land([[at.x, at.y], [at.x + 600, at.y]]).nest(at.x + 320, at.y);
  m.level.w = at.x + 600;
  return m.level;
}

/** The same road for everyone on a given day. */
export function dailyLevel(day: string): Level {
  const rnd = seededRandom(Number(day.replaceAll('-', '')) * 31), pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const serial = Math.floor(Date.parse(`${day}T00:00:00Z`) / 864e5), pool = Object.keys(STRETCHES), names: string[] = ['gap'];
  // Six different stretches; a second gap near the end keeps the pencil busy.
  while (names.length < 6) { const s = pick(pool); if (!names.includes(s)) names.push(s); }
  names.splice(4, 0, 'gap');
  return chain(`daily-${day}`, names, rnd, THEMES[serial % THEMES.length], pick(MOODS), pick(NAMES));
}
