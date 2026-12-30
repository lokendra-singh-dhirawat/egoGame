import { describe, expect, it } from 'vitest';
import { ground, makeLevel, thorns, water, type LevelSpec } from '../src/levels/build';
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
