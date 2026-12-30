import { describe, expect, it } from 'vitest';
import { hintDots } from '../src/entities/InkView';
import { INK_TANK } from '../src/physics/constants';
import { Simulation } from '../src/physics/Simulation';
import { Drawing, drawCurve, INK_RULES } from '../src/systems/Drawing';
import type { Pt } from '../src/utils/geometry';
import { air, flat, run } from './kit';

const line = (...p: [number, number][]): Pt[] => p.map(([x, y]) => ({ x, y }));
const pegs = () => air((m) => m.peg(300, 700).peg(700, 700));

describe('drawing', () => {
  it('costs its length in ink, stops when the tank is dry, and trickles back', () => {
    const d = new Drawing(air()); drawCurve(d, line([100, 100], [400, 100]));
    expect(INK_TANK - d.ink).toBeGreaterThan(280); expect(INK_TANK - d.ink).toBeLessThan(305);
    drawCurve(d, line([100, 200], [2900, 200])); expect(d.ink).toBeLessThan(6);
    const low = d.ink; d.refill(5); expect(d.ink).toBeCloseTo(low + 5 * INK_RULES.normal.trickle);
    d.topUp(Infinity); expect(d.ink).toBe(INK_TANK);
  });
  it('lifts at solid ground and carries on beyond it', () => {
    const d = new Drawing(air((m) => m.box(400, 50, 500, 150))); drawCurve(d, line([200, 100], [700, 100]));
    expect(d.strokes).toHaveLength(2); expect(d.strokes[0].at(-1)!.x).toBeLessThanOrEqual(400); expect(d.strokes[1][0].x).toBeGreaterThanOrEqual(500);
  });
  it('is refused on the egg, in the nest, on lava and off the map', () => {
    const l = flat((m) => m.lava(1000, 1200, 990)), d = new Drawing(l);
    expect(d.blocked(l.egg, l.egg)).toBe(true); expect(d.blocked({ x: 2800, y: 980 })).toBe(true); expect(d.blocked({ x: 1100, y: 1040 })).toBe(true); expect(d.blocked({ x: -5, y: 500 })).toBe(true); expect(d.blocked({ x: 900, y: 500 }, l.egg)).toBe(false);
  });
  it('can be undone, erased and cancelled, with the ink returned', () => {
    const d = new Drawing(air()); drawCurve(d, line([100, 100], [300, 100])); d.undo(); expect(d.strokes).toHaveLength(0); expect(d.ink).toBeCloseTo(INK_TANK, 0);
    drawCurve(d, line([100, 100], [300, 100])); expect(d.eraseAt({ x: 200, y: 300 })).toBe(false); expect(d.eraseAt({ x: 200, y: 110 })).toBe(true); expect(d.strokes).toHaveLength(0);
    d.begin({ x: 100, y: 100 }); d.move({ x: 300, y: 100 }); d.cancel(); expect(d.strokes).toHaveLength(0); expect(d.ink).toBeCloseTo(INK_TANK, 0);
  });
  it('ignores a mere tap', () => { const d = new Drawing(air()); d.begin({ x: 100, y: 100 }); d.end(); expect(d.strokes).toHaveLength(0); expect(d.ink).toBe(INK_TANK); });
});

describe('ink in the world', () => {
  it('stays put when stuck to wood and falls when it is not', () => {
    const s = new Simulation(pegs()); s.setInk([line([300, 700], [700, 700])]); expect(s.loose).toHaveLength(0);
    s.setInk([line([300, 700], [700, 700]), line([900, 300], [1000, 300])]); expect(s.loose).toHaveLength(1); run(s, 0.5); expect(s.loose[0].body.position.y).toBeGreaterThan(350);
  });
  it('is erased where it has fallen to, not where it was drawn', () => {
    const s = new Simulation(flat()), d = new Drawing(flat()); drawCurve(d, line([900, 500], [1100, 560])); s.setInk(d.strokes); run(s, 2.5);
    const { position: now } = s.loose[0].body, under = (l: Pt[], p: Pt) => s.asDrawn(l, p);
    expect(now.y).toBeGreaterThan(800); expect(d.eraseAt({ x: 1000, y: 530 }, under)).toBe(false); expect(d.eraseAt({ x: now.x, y: now.y }, under)).toBe(true); expect(d.strokes).toHaveLength(0);
  });
  it('holds through another line that holds, but does not stick to ice', () => {
    const s = new Simulation(pegs()); s.setInk([line([300, 700], [700, 700]), line([500, 700], [500, 600])]); expect(s.loose).toHaveLength(0);
    const ice = new Simulation(air((m) => m.box(800, 600, 1000, 640, 'ice'))); ice.setInk([line([900, 595], [900, 500])]); expect(ice.loose).toHaveLength(1);
  });
  it('catches the egg while it is still under the finger, and vanishes when erased', () => {
    const under = line([300, 700], [700, 700]), s = new Simulation(pegs()); s.setWet(under); run(s, 2); expect(s.egg.position.y).toBeLessThan(700);
    s.setWet(null); run(s, 1); expect(s.egg.position.y).toBeGreaterThan(720);
  });
});

describe('hints', () => {
  it('dot the whole line, even a straight one with only two points', () => {
    const dots = hintDots([{ x: 0, y: 0 }, { x: 160, y: 0 }]);
    expect(dots).toHaveLength(11); expect(dots[10]).toEqual({ x: 160, y: 0 });
    expect(hintDots([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 22 }])).toEqual([{ x: 0, y: 0 }, { x: 10, y: 6 }, { x: 10, y: 22 }]);
  });
});
