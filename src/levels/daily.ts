import { Simulation } from '../physics/Simulation';
import type { MaterialName } from '../physics/constants';
import { drawSolution } from '../systems/Drawing';
import { seededRandom } from '../utils/random';
import type { Pt } from '../utils/geometry';
import { block, FAR_LEFT as L, FAR_RIGHT as R, ground, makeLevel, peg, water, type LevelSpec } from './build';
import type { Level, Theme } from './types';

const SURFACE: Record<Theme, MaterialName> = { farm: 'grass', forest: 'grass', snow: 'snow', desert: 'sand', space: 'moon', volcano: 'grass' };
const SOFT: Record<Theme, MaterialName> = { farm: 'hay', forest: 'hay', snow: 'snow', desert: 'hay', space: 'hay', volcano: 'hay' };
const THEMES: Theme[] = ['desert', 'space', 'farm', 'snow', 'forest'];

type Recipe = (n: (lo: number, hi: number) => number, top: MaterialName, soft: MaterialName) => LevelSpec;

const slide: Recipe = (n, top) => {
  const x = n(150, 230), y = n(250, 380), bank = n(540, 610), low = y + n(190, 270), nest = bank + n(100, 160);
  return {
    name: 'Cliffhanger', tip: 'Catch him early and let him slide.', egg: [x + n(60, 90), y - 140], nest: [nest, low],
    solids: [ground([[L, y], [x, y]], top), ground([[bank, low], [R, low]], top)],
    solution: [[[x - 4, y + 3], [(x + nest) / 2 - 20, y + (low - y) * 0.45], [nest - 74, low - 62]]],
  };
};
const bridge: Recipe = (n, top, soft) => {
  const y = n(200, 290), a = n(300, 360), drop = n(130, 170), b = a + n(170, 250), low = y + drop, far = low + n(12, 30);
  return {
    name: 'Broken Road', tip: 'Something is missing here.', egg: [92, y - 10], nest: [b + 150, far + 40],
    solids: [
      ground([[L, y], [60, y], [a - 60, low - 8], [a, low]], top),
      ground([[b, far], [b + 86, far], [b + 86, far + 40], [b + 214, far + 40], [b + 214, far], [R, far]], top), block(b + 275, far - 40, 70, 80, soft),
    ],
    hazards: [water(a, b, far + 180)],
    solution: [[[a - 8, low + 1], [b + 12, far - 4]]],
  };
};
const pipe: Recipe = (n, top) => {
  const wall = n(100, 160), y = n(560, 660), nest = n(600, 720);
  return {
    name: 'Soft Landing', tip: 'Start steep, finish flat.', egg: [wall + 55, n(60, 120)], nest: [nest, y + 40],
    solids: [
      ground([[L, 40], [wall, 40]], 'rock'),
      ground([[wall, y], [nest - 64, y], [nest - 64, y + 40], [nest + 64, y + 40], [nest + 64, y], [R, y]], top),
      block(nest + 140, y - 40, 80, 80, SOFT.farm),
    ],
    solution: [[[wall + 4, y - 400], [wall + 65, y - 220], [wall + 170, y - 70], [wall + 300, y - 12]]],
  };
};
const gale: Recipe = (n, top) => {
  const low = n(520, 590), high = low - n(210, 280), b = n(600, 660);
  return {
    name: 'Second Wind', tip: 'The wind is on his side.', egg: [82, low - 40], nest: [b + 100, high + 40],
    solids: [
      ground([[L, low - 30], [50, low - 30], [130, low], [230, low]], top),
      ground([[b, high], [b + 36, high], [b + 36, high + 40], [b + 164, high + 40], [b + 164, high], [R, high]], top), block(b + 225, high - 55, 70, 110, SOFT.farm),
    ],
    hazards: [water(230, b, 720)],
    winds: [{ x: 120, y: 100, w: b - 120, h: 600, ax: 920, ay: 0 }],
    solution: [[[215, low - 4], [(230 + b) / 2 - 10, (low + high) / 2 + 10], [b + 6, high - 10]]],
  };
};
const stones: Recipe = (n, top) => {
  const peg1 = n(280, 330), peg2 = n(430, 500), y = n(300, 360), nest = n(650, 740), low = n(620, 700);
  return {
    name: 'Peg Path', tip: 'Ink holds on to the pegs.', egg: [n(200, 240), y - 170], nest: [nest, low],
    solids: [ground([[L, 730], [110, 730]], top), peg(peg1, y + 40), peg(peg2, y + 120), ground([[nest - 110, low], [R, low]], top)],
    solution: [[[170, y - 20], [peg1, y + 25], [peg2, y + 103], [nest - 70, low - 75]]],
  };
};
const RECIPES = [slide, bridge, pipe, gale, stones];

/** Flips a level left to right. */
export function mirror(l: Level): Level {
  const f = (p: Pt): Pt => ({ x: 900 - p.x, y: p.y });
  const poly = (pts: Pt[]) => pts.map(f).reverse();
  return {
    ...l, egg: f(l.egg), nest: f(l.nest),
    solids: l.solids.map((s) => ({ ...s, outline: poly(s.outline), parts: s.parts.map(poly) })),
    hazards: l.hazards.map((h) => ({ ...h, poly: poly(h.poly) })),
    movers: l.movers.map((m) => ({ ...m, x: 900 - m.x, dx: -m.dx, angle: -m.angle })),
    swings: l.swings.map((s) => ({ ...s, x: 900 - s.x, amp: -s.amp })),
    fallers: l.fallers.map((s) => ({ ...s, x: 900 - s.x })),
    winds: l.winds.map((w) => ({ ...w, x: 900 - w.x - w.w, ax: -w.ax })),
    seesaws: l.seesaws.map((s) => ({ ...s, x: 900 - s.x, angle: -s.angle })),
    solution: l.solution.map((s) => s.map(f)),
  };
}

export function outcome(level: Level, strokes: Pt[][]): Simulation {
  const sim = new Simulation(level, strokes);
  while (sim.status === 'running') sim.step();
  return sim;
}

/** The player's own calendar day. */
export const dayKey = (d = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Builds the puzzle for a day, playing it first to be sure that it can be won and does not win itself. */
export function dailyLevel(day: string): Level {
  const date = Number(day.replaceAll('-', ''));
  const serial = Math.floor(Date.parse(`${day}T00:00:00Z`) / 864e5);
  const theme = THEMES[serial % THEMES.length];
  for (let attempt = 0; attempt < 200; attempt++) {
    const rnd = seededRandom(date * 31 + attempt * 7919);
    const recipe = RECIPES[Math.floor(rnd() * RECIPES.length)];
    let level = makeLevel(`daily-${day}`, theme, recipe((lo, hi) => Math.round(lo + rnd() * (hi - lo)), SURFACE[theme], SOFT[theme]));
    if (rnd() < 0.5) level = mirror(level);
    const drawn = drawSolution(level).strokes;
    if (drawn.length !== level.solution.length) continue;
    const played = outcome(level, drawn);
    if (played.status === 'won' && played.damage === 0 && outcome(level, []).status === 'lost') return level;
  }
  throw new Error(`No playable puzzle found for ${day}`);
}
