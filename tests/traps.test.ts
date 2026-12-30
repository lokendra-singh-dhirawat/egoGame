import { describe, expect, it } from 'vitest';
import type { LevelMap } from '../src/levels/build';
import { Simulation } from '../src/physics/Simulation';
import type { LossReason, Noise } from '../src/traps';
import { flat, right, run, still } from './kit';

type Case = [name: string, add: (m: LevelMap) => LevelMap, reason: LossReason, noise: Noise | null];
/** Each trap is set where a resting egg cannot escape it. */
const CASES: Case[] = [
  ['arrows', (m) => m.shooter(500, 600, 90, 1.5), 'arrow', 'arrow'],
  ['spitting flowers', (m) => m.spitter(500, 700, 90, 1.5), 'thorns', 'seed'],
  ['laser beams', (m) => m.laser(500, 600, 90, 420, 1, 1, 1), 'laser', 'laser'],
  ['lightning', (m) => m.lightning(500, 600, 1000, 1, 1), 'shock', 'zap'],
  ['popping thorns', (m) => m.popper('thorn', 500, 1000, 80, 1, 1, 1), 'thorns', null],
  ['popping spikes', (m) => m.popper('spike', 500, 1000, 60, 1, 1, 1), 'spikes', null],
  ['flames', (m) => m.popper('fire', 500, 1000, 110, 1, 1, 1), 'burnt', 'flame'],
  ['snapdragons', (m) => m.chomper(500, 1000, 1, 1, 1), 'bitten', null],
  ['swinging hammers', (m) => m.pendulum('hammer', 500, 660, 300), 'smashed', null],
  ['saws', (m) => m.saw(300, 970, 400, 0, 4), 'sawn', null],
  ['presses', (m) => m.press(500, 1000, 200), 'crushed', null],
  ['falling rocks', (m) => m.drop('rock', 500, 700), 'rock', null],
  ['bees', (m) => m.patrol('bee', 400, 970, 200, 0, 3), 'stung', null],
  ['swooping bats', (m) => m.bat(500, 740), 'bitten', null],
  ['hopping frogs', (m) => m.frog(500, 1000, 200, 130, 3.4, 1), 'bitten', null],
  ['snakes', (m) => m.snake(640, 1000, -200), 'bitten', null],
  ['chasing wasps', (m) => m.hunter('wasp', 680, 960), 'stung', null],
  ['charging grumblins', (m) => m.chaser(760, 1000, -400), 'bitten', null],
];

/** Creatures leave an egg alone at its start or its latest flag, so this one has already passed a flag elsewhere. */
const exposed = (add: (m: LevelMap) => LevelMap, x = 500) => { const s = new Simulation(flat((m) => add(m).check(1500, 1000), x)); s.checkpoint = 0; return s; };

describe.each(CASES)('%s', (_n, add, reason, noise) => {
  it('catch a careless egg, for the right reason', () => {
    const s = run(exposed(add), 8);
    expect(s.status).toBe('lost'); expect(s.reason).toBe(reason);
    if (noise) expect(s.happenings.some((h) => h.kind === 'noise' && h.what === noise)).toBe(true);
  });
  it('give the player time to react', () => expect(run(exposed(add), 8).time).toBeGreaterThan(0.35));
  it('leave an egg well away in peace', () => expect(run(exposed(add, 2300), 6).status).toBe('running'));
});
it.each([['bats', (m: LevelMap) => m.bat(500, 740)], ['snakes', (m: LevelMap) => m.snake(640, 1000, -200)], ['wasps', (m: LevelMap) => m.hunter('wasp', 680, 900)], ['grumblins', (m: LevelMap) => m.chaser(760, 1000, -400)]])('%s leave an egg at its flag alone', (_n, add) => {
  const s = new Simulation(flat((m) => add(m).check(500, 1000), 1500)); s.checkpoint = 0; s.respawn(); expect(run(s, 8).status).toBe('running');
});

it('a roof of ink stops arrows and beams, and ink that is not there does not', () => {
  const roof = [[{ x: 420, y: 900 }, { x: 580, y: 900 }]];
  for (const add of [(m: LevelMap) => m.shooter(500, 600, 90, 1.5), (m: LevelMap) => m.laser(500, 600, 90, 420, 1, 1), (m: LevelMap) => m.lightning(500, 600, 1000, 1)]) {
    const level = flat((m) => add(m).peg(420, 900).peg(580, 900)), s = new Simulation(level); s.setInk(roof);
    expect(run(s, 6).status).toBe('running');
    expect(run(new Simulation(level), 6).status).toBe('lost');
  }
});
it('gas gives a moment to get out before the egg faints', () => {
  const l = flat((m) => m.poison(300, 850, 400, 150, 5, 1)), s = run(new Simulation(l), 3);
  expect(s.reason).toBe('poison'); expect(s.time).toBeGreaterThan(1);
  expect(run(new Simulation(l), 3, right).status).toBe('running');
});
it('pistons shove but do not hurt', () => {
  const s = run(new Simulation(flat((m) => m.piston(400, 965, 140))), 4, still);
  expect(s.status).toBe('running'); expect(s.egg.position.x).toBeGreaterThan(560);
});
it('boulders hurt as much as they hit', () => { const hit = (y: number) => run(exposed((m) => m.boulders(500, y, 9, { life: 3 })), 2.5).damage; expect(hit(500)).toBeGreaterThan(0); expect(hit(860)).toBe(0); });
