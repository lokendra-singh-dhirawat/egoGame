import { describe, expect, it } from 'vitest';
import { block, ground, makeLevel, thorns, water, type LevelSpec } from '../src/levels/build';
import { outcome } from '../src/levels/daily';
import { Simulation } from '../src/physics/Simulation';
import { Drawing } from '../src/systems/Drawing';

const level = (spec: Partial<LevelSpec>) => makeLevel('test', 'farm', { name: '', tip: '', egg: [450, 100], nest: [100, 700], solution: [], ...spec });
const post = ground([[0, 300], [60, 300]], 'wood');
const line = (x1: number, y1: number, x2: number, y2: number) => [{ x: x1, y: y1 }, { x: x2, y: y2 }];

describe('egg', () => {
  it('never passes through a drawn line, however fast it falls', () => {
    for (let i = 0; i < 40; i++) {
      const sim = new Simulation(level({ egg: [200 + i * 3.7, -350 + i * 7], solids: [post] }), [line(55, 600 - i, 700, 600 - i)]);
      while (sim.status === 'running' && sim.time < 3) { sim.step(); expect(sim.egg.position.y).toBeLessThan(606); }
    }
  });
  it('breaks on a hard landing, chips on a firm one and survives a soft one', () => {
    const drop = (h: number, mat: 'rock' | 'hay') => outcome(level({ egg: [450, 700 - h], solids: [ground([[300, 700], [600, 700]], mat)] }), []);
    expect(drop(400, 'rock').reason).toBe('broken');
    expect(drop(90, 'rock').damage).toBeGreaterThan(0);
    expect(drop(90, 'rock').damage).toBeLessThan(1);
    expect(drop(400, 'hay').damage).toBe(0);
  });
  it('fails a Perfect Save on the first crack', () => {
    const sim = new Simulation(level({ egg: [450, 610], solids: [ground([[300, 700], [600, 700]], 'rock')] }), [], true);
    while (sim.status === 'running') sim.step();
    expect(sim.reason).toBe('cracked');
  });
  it('is lost to water, thorns, falling off the map and getting stuck', () => {
    expect(outcome(level({ hazards: [water(300, 600, 500)] }), []).reason).toBe('water');
    expect(outcome(level({ hazards: [thorns(450, 400, 40)] }), []).reason).toBe('thorns');
    expect(outcome(level({}), []).reason).toBe('lost');
    expect(outcome(level({ egg: [450, 660], solids: [ground([[300, 700], [600, 700]])] }), []).reason).toBe('stuck');
  });
});

describe('nest', () => {
  const floor = ground([[0, 700], [900, 700]], 'hay');
  it('wins only once the egg has settled inside', () => {
    const sim = new Simulation(level({ egg: [450, 600], nest: [450, 700], solids: [floor] }), []);
    let touched = 0;
    while (sim.status === 'running') { sim.step(); if (!touched && sim.impacts.some((i) => i.surface === 'nest')) touched = sim.time; }
    expect(sim.status).toBe('won');
    expect(sim.time - touched).toBeGreaterThan(0.4);
  });
  it('does not count an egg beside or underneath it', () => {
    expect(outcome(level({ egg: [560, 650], nest: [450, 700], solids: [floor] }), []).status).toBe('lost');
    expect(outcome(level({ egg: [450, 650], nest: [450, 500], solids: [floor] }), []).status).toBe('lost');
  });
});

describe('ink', () => {
  it('stays put when it touches wood and falls when it does not', () => {
    const l = level({ egg: [800, 100], solids: [post] });
    expect(new Simulation(l, [line(55, 400, 300, 400)]).loose).toHaveLength(0);
    const sim = new Simulation(l, [line(200, 400, 300, 400)]);
    for (let i = 0; i < 60; i++) sim.step();
    expect(sim.loose[0].body.position.y).toBeGreaterThan(480);
  });
  it('holds through another line that holds, but not on ice', () => {
    expect(new Simulation(level({ solids: [post] }), [line(55, 400, 300, 400), line(300, 402, 300, 500)]).loose).toHaveLength(0);
    expect(new Simulation(level({ solids: [ground([[0, 300], [60, 300]], 'ice')] }), [line(66, 400, 300, 400)]).loose).toHaveLength(1);
  });

  const pen = (budget = 1000) => new Drawing(level({ solids: [post] }), budget);
  const draw = (d: Drawing, x1: number, y1: number, x2: number, y2: number) => { d.begin({ x: x1, y: y1 }); d.move({ x: x2, y: y2 }); d.end(); };
  it('runs out at the budget', () => {
    const d = pen(120);
    draw(d, 200, 500, 700, 500);
    expect(d.used).toBeGreaterThan(110);
    expect(d.used).toBeLessThanOrEqual(120.01);
  });
  it('stops at solid ground and carries on beyond it', () => {
    const d = new Drawing(level({ solids: [ground([[300, 300], [400, 300]])] }), 1000);
    draw(d, 200, 500, 600, 500);
    expect(d.strokes).toHaveLength(2);
    expect(d.anchored()).toEqual([true, true]);
  });
  it('can be undone, erased and cleared, with the ink returned', () => {
    const d = pen();
    draw(d, 200, 500, 400, 500); draw(d, 200, 600, 400, 600);
    expect(d.eraseAt({ x: 300, y: 505 })).toBe(true);
    expect(d.strokes).toHaveLength(1);
    d.undo();
    expect(d.strokes).toHaveLength(2);
    d.clear();
    expect(d.remaining).toBe(1000);
    d.undo(); d.undo();
    expect(d.strokes).toHaveLength(1);
  });
});

describe('water, lava and fire', () => {
  const floor = ground([[300, 700], [600, 700]], 'rock');
  const tank = { x1: 300, x2: 600, y: 600, bottom: 700, liquid: 'water' as const, flow: 0, rise: { to: 400, speed: 100, key: 0 } };
  const play = (spec: Partial<LevelSpec>, seconds: number, ink: { x: number; y: number }[][] = []) => {
    const sim = new Simulation(level(spec), ink);
    let top = Infinity;
    while (sim.status === 'running' && sim.time < seconds) { sim.step(); top = Math.min(top, sim.egg.position.y); }
    return { sim, top };
  };

  it('a key raises the water, which carries the egg up', () => {
    const { sim } = play({ egg: [450, 450], solids: [floor], basins: [tank], keys: [{ x: 450, y: 540 }] }, 5);
    expect(sim.keys[0].taken).toBe(true);
    expect(sim.basins[0].y).toBe(400);
    expect(Math.abs(sim.egg.position.y - 400)).toBeLessThan(40);
    const dry = play({ egg: [450, 450], solids: [floor], basins: [tank], keys: [{ x: 800, y: 100 }] }, 3).sim;
    expect(dry.basins[0].y).toBe(600);
  });
  it('a current carries the egg along', () => {
    expect(play({ egg: [350, 570], solids: [floor], basins: [{ ...tank, flow: 130, rise: undefined }] }, 1.5).sim.egg.position.x).toBeGreaterThan(450);
  });
  it('a nest stays locked until the right key is found', () => {
    const nest = { egg: [450, 600] as [number, number], nest: [450, 700] as [number, number], solids: [floor] };
    expect(play({ ...nest, keys: [{ x: 800, y: 100 }] }, 9).sim.reason).toBe('locked');
    expect(play({ ...nest, keys: [{ x: 450, y: 640, wrong: true }, { x: 800, y: 100 }] }, 9).sim.reason).toBe('locked');
    expect(play({ ...nest, keys: [{ x: 450, y: 640 }, { x: 800, y: 100, wrong: true }] }, 9).sim.status).toBe('won');
  });
  it('lava ends the trip at once', () => {
    expect(play({ basins: [{ ...tank, liquid: 'lava', rise: undefined }] }, 5).sim.reason).toBe('lava');
  });
  it('a geyser lifts the egg', () => {
    expect(play({ egg: [450, 660], solids: [floor], geysers: [{ x: 450, y: 700, w: 110, h: 400, on: 4, off: 2, delay: 0.2 }] }, 3).top).toBeLessThan(400);
  });
  it('TNT throws the egg, unless a line that holds stands between them', () => {
    const near = { egg: [450, 665] as [number, number], solids: [floor], tnt: [{ x: 350, y: 678, at: 0.1 }] };
    expect(play(near, 2).top).toBeLessThan(625);
    expect(play(near, 2, [line(400, 696, 400, 560)]).top).toBeGreaterThan(640);
    expect(play({ ...near, egg: [396, 665] }, 2).sim.reason).toBe('blast');
  });
  it('TNT brings down bricks but not wood', () => {
    const { sim } = play({ egg: [580, 665], solids: [floor, block(400, 640, 30, 120, 'brick'), block(300, 640, 30, 120, 'wood')], tnt: [{ x: 350, y: 678, at: 0.1 }] }, 1.5);
    expect([...sim.blown]).toEqual([1]);
  });
  it('lava bombs burn the egg, unless it has a roof', () => {
    const under = { egg: [450, 665] as [number, number], solids: [floor, post], volcanoes: [{ x: 450, y: 300, first: 0.1, every: 0.5, shots: [[0, 0]] as [number, number][] }] };
    expect(play(under, 3).sim.reason).toBe('lava');
    expect(play(under, 2, [line(55, 500, 600, 500)]).sim.status).toBe('running');
  });
});

describe('drawing while the egg is moving', () => {
  const fall = (each: (s: Simulation) => void) => {
    const sim = new Simulation(level({ egg: [450, 100], solids: [post] }), []);
    let low = 0;
    while (sim.status === 'running' && sim.time < 1.5) { sim.step(); if (Math.round(sim.time * 120) === 24) each(sim); low = Math.max(low, sim.egg.position.y); }
    return low;
  };
  it('a finished line catches him', () => {
    expect(fall(() => {})).toBeGreaterThan(700);
    expect(fall((s) => s.addInk([line(55, 400, 700, 400)]))).toBeLessThan(406);
  });
  it('so does one still under the finger, if it is glued to something', () => {
    expect(fall((s) => s.setWet(line(55, 400, 700, 400)))).toBeLessThan(406);
    expect(fall((s) => s.setWet(line(300, 400, 700, 400)))).toBeGreaterThan(700);
  });
});
