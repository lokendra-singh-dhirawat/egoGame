import { describe, expect, it } from 'vitest';
import { DRIVE, EGG_R } from '../src/physics/constants';
import { Simulation } from '../src/physics/Simulation';
import { air, flat, hop, left, right, run, still } from './kit';

describe('the buttons', () => {
  it('roll the egg forwards and backwards by physics, turning the shell as it goes', () => {
    const f = run(new Simulation(flat()), 1, right), b = run(new Simulation(flat()), 1, left);
    expect(f.egg.position.x).toBeGreaterThan(620); expect(f.egg.angle).toBeGreaterThan(2);
    expect(b.egg.position.x).toBeLessThan(380); expect(b.egg.angle).toBeLessThan(-2);
  });
  it('never move it by leaps', () => {
    const s = new Simulation(flat()); let last = s.egg.position.x;
    for (let i = 0; i < 360; i++) { s.controls = i < 180 ? right : left; s.step(); expect(Math.abs(s.egg.position.x - last)).toBeLessThan(6); last = s.egg.position.x; }
  });
  it('top out at a steady speed, stop when let go and reverse', () => {
    const s = run(new Simulation(flat()), 2, right);
    expect(s.velocity.x).toBeGreaterThan(DRIVE.top * 0.9); expect(s.velocity.x).toBeLessThan(DRIVE.top * 1.05);
    run(s, 1.5, still); expect(s.speed).toBeLessThan(8);
    run(s, 0.6, left); expect(s.velocity.x).toBeLessThan(-150);
  });
  it('hop once for each press, from the ground only', () => {
    const s = run(new Simulation(flat()), 0.3); let top = 1000;
    for (let i = 0; i < 240; i++) { s.controls = hop; s.step(); top = Math.min(top, s.egg.position.y); }
    expect(1000 - EGG_R - top).toBeGreaterThan(60); expect(1000 - EGG_R - top).toBeLessThan(110);
    expect(s.happenings.filter((h) => h.kind === 'hop')).toHaveLength(1);
  });
  it('hold less well on ice, and mud is slow', () => {
    const on = (mat: 'ice' | 'mud') => run(new Simulation(flat((m) => { m.level.solids[0].mat = mat; return m; })), 0.8, right);
    const plain = run(new Simulation(flat()), 0.8, right).egg.position.x;
    expect(on('ice').egg.position.x).toBeLessThan(plain - 40); expect(on('mud').egg.position.x).toBeLessThan(plain - 40);
  });
});

describe('the shell', () => {
  const drop = (h: number, noDamage = false) => run(new Simulation(flat((m) => { m.level.egg.y = 1000 - EGG_R - h; return m; }), noDamage), 2);
  it('breaks on a hard landing, cracks on a firm one and survives a soft one', () => {
    expect(drop(120).damage).toBe(0);
    const firm = drop(300); expect(firm.damage).toBeGreaterThan(0); expect(firm.status).toBe('running');
    expect(run(new Simulation(flat((m) => { m.level.solids[0].mat = 'brick'; m.level.egg.y = 176; return m; })), 2).reason).toBe('broken');
  });
  it('ends a Perfect Save on the first crack', () => expect(drop(300, true).reason).toBe('cracked'));
  it('never passes through a drawn line, however fast it falls', () => {
    const l = air((m) => { m.level.egg.y = -900; return m.peg(300, 700).peg(700, 700); }), s = new Simulation(l);
    s.setInk([[{ x: 300, y: 700 }, { x: 700, y: 700 }]]);
    run(s, 3, still, (x) => x.impacts.length > 0);
    expect(s.egg.position.y).toBeLessThan(700);
  });
});

describe('the nest', () => {
  it('wins only once the egg has settled inside', () => {
    const s = run(new Simulation(flat((m) => m, 2550)), 5, right, (x) => x.egg.position.x > 2790);
    expect(s.status).toBe('running'); run(s, 2); expect(s.status).toBe('won');
  });
  it('does not count an egg beside it', () => expect(run(new Simulation(flat((m) => m, 2650)), 3).status).toBe('running'));
});

describe('the world', () => {
  it('falling off the map loses the egg', () => expect(run(new Simulation(air()), 4).reason).toBe('lost'));
  it('spikes, thorns and lava end the trip', () => {
    expect(run(new Simulation(flat((m) => m.spikes(700, 760, 1000))), 3, right).reason).toBe('spikes');
    expect(run(new Simulation(flat((m) => m.thorns(720, 960, 30))), 3, right).reason).toBe('thorns');
    expect(run(new Simulation(air((m) => m.lava(0, 3000, 900))), 3).reason).toBe('lava');
  });
  it('water floats the egg and its current carries it', () => {
    const s = run(new Simulation(air((m) => m.water(0, 3000, 700, 1200, 170))), 4);
    expect(s.afloat).toBe(true); expect(Math.abs(s.egg.position.y - 700)).toBeLessThan(30); expect(s.egg.position.x).toBeGreaterThan(700);
  });
  it('springs, geysers and wind push it', () => {
    expect(run(new Simulation(flat((m) => m.spring(500, 1000, 900))), 3, still, (s) => s.egg.position.y < 750).egg.position.y).toBeLessThan(750);
    expect(run(new Simulation(flat((m) => m.geyser(500, 700, 1000))), 3, still, (s) => s.egg.position.y < 740).egg.position.y).toBeLessThan(740);
    expect(run(new Simulation(flat((m) => m.zone('wind', 0, 800, 3000, 200, 900, 0))), 2).egg.position.x).toBeGreaterThan(600);
  });
  it('a moving platform carries the egg along', () => {
    const s = run(new Simulation(air((m) => m.mover(500, 537, 200, 400, 0, 6))), 3);
    expect(s.status).toBe('running'); expect(s.egg.position.x).toBeGreaterThan(780);
  });
  it('crumbling floors give way after a moment', () => {
    const s = run(new Simulation(air((m) => m.crumble(500, 500))), 0.4); expect(s.grounded).toBe(true);
    run(s, 0.8); expect(s.egg.position.y).toBeGreaterThan(520);
  });
  it('plates and keys open their own doors only', () => {
    const s = run(new Simulation(flat((m) => m.plate(500, 1000, 1).door(800, 1000, 200, 'plate', 1).door(1000, 1000, 200, 'plate', 2).key(560, 976, 3).door(1200, 1000, 200, 'key', 3))), 1, right);
    expect(s.doors.map((d) => d.open > 0)).toEqual([true, false, true]); expect(s.keys[0]).toBe(true);
  });
  it('fast eggs smash crates', () => expect(run(new Simulation(flat((m) => m.crate(900, 1000))), 3, right).crates[0].gone).toBe(true));
  it('collects each find once', () => {
    const s = run(new Simulation(flat((m) => m.coin([600, 976]).gem(700, 976).bottle(800, 976))), 2, right);
    expect([s.coins, s.gems, s.bottles]).toEqual([[true], [true], [true]]); expect(s.happenings.filter((h) => ['coin', 'gem', 'bottle'].includes(h.kind))).toHaveLength(3);
  });
  it('a flag brings a lost egg back whole, keeping its finds', () => {
    const s = run(new Simulation(flat((m) => m.gem(600, 976).check(800, 1000).spikes(1000, 1060, 1000))), 4, right);
    expect(s.reason).toBe('spikes'); s.respawn();
    expect(s.status).toBe('running'); expect(s.egg.position.x).toBe(800); expect(s.damage).toBe(0); expect(s.gems[0]).toBe(true); expect(s.deaths).toBe(1);
    expect(run(s, 1).status).toBe('running');
  });
  it('a copy carries on by itself, exactly alike', () => {
    const s = run(new Simulation(flat((m) => m.boulders(900, 700, 1))), 1, right), c = s.clone(), at = { ...s.egg.position };
    run(c, 1, right); expect(s.egg.position).toMatchObject(at); run(s, 1, right); expect(s.egg.position).toMatchObject({ x: c.egg.position.x, y: c.egg.position.y });
  });
});
