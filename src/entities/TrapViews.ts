import type Phaser from 'phaser';
import type { TrapDef } from '../levels/types';
import { picture, type Ctx } from '../render/bake';
import { CRITTER_PIC, paintCritter, WINGS } from '../render/creatures';
import { paintBob, paintBoulder, paintDrop, paintEmitter, paintJaw, paintLauncher, paintRam, paintSaw, paintSpikes } from '../render/trapart';
import { Beam, Boulders, Chomper, Critter, Dropper, Launcher, Pendulum, Popper, Ram, Saw, type Trap } from '../traps';
import { rad, type Box } from '../utils/geometry';

type G = Phaser.GameObjects.Graphics;
type Pic = Phaser.GameObjects.Image;
/** The picture of one trap. `behind` pictures come out of the ground; `draw` paints whatever changes shape each frame. */
interface View { box: Box; behind: Pic[]; front: Pic[]; draw(g: G, t: number): void }

const around = (x: number, y: number, r: number): Box => ({ x1: x - r, y1: y - r, x2: x + r, y2: y + r });
/** Space a trap can ever fill, for skipping those out of sight. */
function extent(d: TrapDef): Box {
  switch (d.t) {
    case 'launcher': return around(d.x + d.dx / 2, d.y + d.dy / 2, 1500);
    case 'beam': return around(d.x, d.y, d.len + 60);
    case 'pendulum': return around(d.x, d.y, d.len + d.r + 30);
    case 'boulders': return around(d.x, d.y, 4000);
    case 'critter': return around(d.x + d.dx / 2, d.y + d.dy / 2, Math.abs(d.dx) + Math.abs(d.dy) + d.range * 1.8 + 200);
    case 'drop': return around(d.x, d.y, 1500);
    case 'saw': case 'ram': return around(d.x + d.dx / 2, d.y + d.dy / 2, Math.abs(d.dx) + Math.abs(d.dy) + 160);
    default: return around(d.x, d.y, d.h + 120);
  }
}

function lamp(g: G, x: number, y: number, warn: number, t: number, r = 5): void {
  const on = warn > 0 && Math.sin(t * 34) > -0.2;
  if (on) g.fillStyle(0xff4d4d, 0.3 * warn).fillCircle(x, y, r * 3.6);
  g.fillStyle(0x3a1f2c).fillCircle(x, y, r + 1.5).fillStyle(on ? 0xff5a4d : 0x7a3a44).fillCircle(x, y, r);
}
const jag = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

export function trapView(scene: Phaser.Scene, trap: Trap): View {
  const pic = (name: string, w: number, h: number, paint: (c: Ctx) => void) => picture(scene, 0, 0, name, w, h, paint, 2);
  const box = extent(trap.def as TrapDef), none = () => undefined;

  if (trap instanceof Launcher) {
    const d = trap.def, art = pic(`launcher-${d.shot}`, 80, 80, (c) => paintLauncher(c, d.shot)), base = art.scale;
    art.setRotation(rad(d.angle));
    return { box, behind: [], front: [art], draw(g, t) {
      const { at } = trap, a = rad(d.angle), cos = Math.cos(a), sin = Math.sin(a);
      art.setPosition(at.x - cos * 26, at.y - sin * 26).setScale(base * (1 + trap.warn * 0.14 * Math.abs(Math.sin(t * 20))));
      lamp(g, at.x - cos * 34, at.y - sin * 34, trap.warn, t);
      for (const s of trap.shots) {
        if (s.age < 0) continue;
        const v = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v;
        if (d.shot === 'arrow') {
          const q = s.stuck ? Math.sin(t * 60) * Math.max(0, 0.3 - s.stuck) * 14 : 0, bx = s.x - ux * 42, by = s.y - uy * 42 + q;
          g.lineStyle(7, 0x33283c).lineBetween(bx, by, s.x, s.y).lineStyle(4, 0xe2b377).lineBetween(bx, by, s.x, s.y);
          g.fillStyle(0x33283c).fillTriangle(s.x + ux * 10, s.y + uy * 10, s.x - ux * 9 - uy * 9, s.y - uy * 9 + ux * 9, s.x - ux * 9 + uy * 9, s.y - uy * 9 - ux * 9);
          g.fillStyle(0xe8edf8).fillTriangle(s.x + ux * 7, s.y + uy * 7, s.x - ux * 7 - uy * 6, s.y - uy * 7 + ux * 6, s.x - ux * 7 + uy * 6, s.y - uy * 7 - ux * 6);
          g.lineStyle(6, 0xff6b6b).lineBetween(bx - uy * 6, by + ux * 6, bx + ux * 10, by + uy * 10).lineBetween(bx + uy * 6, by - ux * 6, bx + ux * 10, by + uy * 10);
        } else {
          const [edge, body, lit, r] = d.shot === 'seed' ? [0x3d5a2a, 0xe98ad0, 0xffd6f4, 10] : [0xc93a22, 0xff9a3c, 0xffe9a0, 14];
          for (let k = 4; k > 0; k--) g.fillStyle(body, 0.36 - k * 0.07).fillCircle(s.x - s.vx * k * 0.022, s.y - s.vy * k * 0.022, r - k * 1.6);
          g.fillStyle(edge).fillCircle(s.x, s.y, r).fillStyle(body).fillCircle(s.x, s.y, r - 3).fillStyle(lit).fillCircle(s.x - 3, s.y - 3, r * 0.3);
        }
      }
    } };
  }
  if (trap instanceof Beam) {
    const d = trap.def, bolt = d.style === 'lightning', art = pic('emitter', 50, 50, paintEmitter).setPosition(d.x, d.y).setVisible(!bolt);
    return { box, behind: [], front: [art], draw(g, t) {
      const e = trap.end, hot = bolt ? 0xbfe4ff : 0xff3f5e;
      if (bolt) { for (const [dx, dy, r] of [[-46, 0, 30], [0, -12, 40], [46, 0, 30], [18, 12, 28], [-20, 12, 28]]) g.fillStyle(trap.warn > 0.2 && Math.sin(t * 40) > 0 ? 0x9fb4e8 : 0x4a4f78, 0.95).fillCircle(d.x + dx, d.y + dy, r); }
      else lamp(g, d.x, d.y, trap.on ? 1 : trap.warn, t, 6);
      if (trap.warn > 0) { const n = Math.max(1, Math.round(Math.hypot(e.x - d.x, e.y - d.y) / 26)); g.fillStyle(hot, 0.25 + trap.warn * 0.5); for (let i = 1; i < n; i++) g.fillCircle(d.x + ((e.x - d.x) * i) / n, d.y + ((e.y - d.y) * i) / n, 2.5); }
      if (!trap.on) return;
      if (bolt) {
        for (const [w, col, al] of [[20, 0x7fb8ff, 0.3], [9, 0xd5ecff, 0.8], [4, 0xffffff, 1]]) { g.lineStyle(w, col, al).beginPath().moveTo(d.x, d.y); const n = Math.ceil((e.y - d.y) / 46), s = Math.floor(t * 24); for (let i = 1; i < n; i++) g.lineTo(d.x + jag(i * 3.7 + s) * 20, d.y + ((e.y - d.y) * i) / n); g.lineTo(e.x, e.y).strokePath(); }
        g.fillStyle(0xe8f5ff, 0.7).fillEllipse(e.x, e.y, 90, 22);
        return;
      }
      const w = 1 + Math.sin(t * 50) * 0.18;
      g.lineStyle(20 * w, hot, 0.22).lineBetween(d.x, d.y, e.x, e.y).lineStyle(10 * w, hot, 0.65).lineBetween(d.x, d.y, e.x, e.y).lineStyle(4, 0xffe3e8).lineBetween(d.x, d.y, e.x, e.y);
      g.fillStyle(hot, 0.35).fillCircle(e.x, e.y, 16 + Math.random() * 6).fillStyle(0xffffff, 0.9).fillCircle(e.x, e.y, 5);
      for (let i = 0; i < 3; i++) g.fillStyle(0xffd27a, 0.9).fillCircle(e.x + (Math.random() - 0.5) * 34, e.y + (Math.random() - 0.5) * 34, 2.5);
    } };
  }
  if (trap instanceof Popper) {
    const d = trap.def, a = rad(d.angle), fire = d.style === 'fire', w = d.w + 14;
    const art = fire ? null : pic(`popper-${d.style}-${w}x${d.h}`, w, d.h + 12, (c) => paintSpikes(c, w, d.h + 12, d.style === 'thorn')).setOrigin(0.5, 1).setPosition(d.x - Math.cos(a) * 8, d.y - Math.sin(a) * 8).setRotation(a + Math.PI / 2), full = art?.scaleY ?? 1;
    return { box, behind: art ? [art] : [], front: [], draw(g, t) {
      const shake = trap.warn > 0 ? Math.sin(t * 60) * 2.5 : 0;
      art?.setVisible(trap.k > 0.02 || trap.warn > 0).setScale(art.scaleX, full * Math.max(trap.k, trap.warn > 0 ? 0.12 : 0.02)).setX(d.x - Math.cos(a) * 8 + shake);
      // A patch of disturbed soil, or a grate, gives the place away while nothing shows.
      if (fire) g.fillStyle(0x2c2233).fillRoundedRect(d.x - 30, d.y - 7, 60, 10, 4).fillStyle(0xff8a3c, 0.5 + trap.warn * 0.5).fillRect(d.x - 22, d.y - 5, 44, 4);
      else g.fillStyle(d.style === 'spike' ? 0x4a546e : 0x5a3b34, 0.95).fillEllipse(d.x, d.y + 1, w + 12, 11).fillStyle(0x1f1624, 0.8).fillEllipse(d.x, d.y + 1, w - 4, 6);
      if (trap.warn > 0 && d.style === 'thorn') for (let i = 0; i < 4; i++) g.fillStyle(0xb48a6a, 0.8).fillCircle(d.x + jag(i + Math.floor(t * 14)) * 28, d.y - 5 - Math.abs(jag(i * 3 + Math.floor(t * 14))) * 13, 3.5);
      const h = fire ? d.h * trap.k + trap.warn * 16 : 0;
      if (h > 3) for (const [k, col, al] of [[1, 0xff5a2e, 0.85], [0.74, 0xff9a3c, 0.95], [0.44, 0xffe58a, 1]]) for (let i = -1; i <= 1; i++) { const x = d.x + i * 13 * k, tip = h * k * (1 - Math.abs(i) * 0.28) * (0.9 + 0.14 * Math.sin(t * 22 + i * 2)); g.fillStyle(col, al).fillTriangle(x - 15 * k, d.y, x + 15 * k, d.y, x + Math.sin(t * 17 + i) * 7, d.y - tip); g.fillCircle(x, d.y - 7 * k, 13 * k); }
    } };
  }
  if (trap instanceof Chomper) {
    const d = trap.def, s = d.r / 38, up = pic('jaw-up', 96, 66, (c) => paintJaw(c, false)).setOrigin(12 / 96, 48 / 66), low = pic('jaw-low', 96, 66, (c) => paintJaw(c, true)).setOrigin(12 / 96, 48 / 66), k = up.scale * s, flip = d.flip ? -1 : 1;
    up.setScale(k, k); low.setScale(k, -k * 0.86);
    return { box, behind: [], front: [low, up], draw(g, t) {
      const h = trap.head, sleepy = trap.state === 'asleep', sway = Math.sin(t * (sleepy ? 1.3 : 5) + d.x) * (sleepy ? 4 : 3) + (trap.state === 'waking' ? Math.sin(t * 50) * 3 : 0), x = h.x + sway, y = h.y + (sleepy ? 10 * flip : 0);
      for (const [w, col] of [[15, 0x2f5a33], [9, 0x5da24c]]) { g.lineStyle(w, col).beginPath().moveTo(d.x, d.y); for (let i = 1; i <= 8; i++) { const u = i / 8; g.lineTo(d.x + Math.sin(u * Math.PI) * 14 + sway * u, d.y + (y - d.y) * u); } g.strokePath(); }
      for (const side of [-1, 1]) g.fillStyle(0x3f8442).fillEllipse(d.x + side * 24, d.y - 7 * flip, 46, 16).fillStyle(0x79c465).fillEllipse(d.x + side * 24, d.y - 9 * flip, 34, 8);
      const gape = trap.gape * 0.62 + (trap.state === 'waking' ? 0.14 + 0.05 * Math.sin(t * 40) : 0), hx = x - 36 * s;
      up.setPosition(hx, y).setRotation(-gape - 0.08); low.setPosition(hx, y + 2).setRotation(gape + 0.08);
      if (gape > 0.2) g.fillStyle(0x4d1430).fillCircle(x - 8 * s, y, 24 * s);
      if (sleepy) for (let i = 0; i < 2; i++) { const u = (t * 0.5 + i / 2) % 1; g.lineStyle(3, 0xffffff, 0.8 * (1 - u)); const zx = x + 30 + u * 18, zy = y - 34 - u * 34, z = 5 + u * 5; g.beginPath().moveTo(zx, zy).lineTo(zx + z, zy).lineTo(zx, zy + z).lineTo(zx + z, zy + z).strokePath(); }
    } };
  }
  if (trap instanceof Pendulum) {
    const d = trap.def, size = d.r * 2 + 40, art = pic(`bob-${d.style}-${d.r}`, size, size, (c) => paintBob(c, d.style, d.r));
    return { box, behind: [], front: [art], draw(g) {
      const { at } = trap, [edge, body] = d.style === 'vine' ? [0x2f5a33, 0x6fb352] : d.style === 'log' ? [0x5a3a26, 0xd9a866] : [0x33283c, 0x8f9bb8];
      g.lineStyle(10, edge).lineBetween(d.x, d.y, at.x, at.y).lineStyle(5, body).lineBetween(d.x, d.y, at.x, at.y).fillStyle(edge).fillCircle(d.x, d.y, 12).fillStyle(0xffd166).fillCircle(d.x, d.y, 6);
      if (d.style === 'vine') for (let i = 1; i < 8; i++) g.fillStyle(0xff8fa8).fillCircle(d.x + ((at.x - d.x) * i) / 8 + (i % 2 ? 6 : -6), d.y + ((at.y - d.y) * i) / 8, 4);
      art.setPosition(at.x, at.y).setRotation(-trap.angle);
    } };
  }
  if (trap instanceof Saw) {
    const d = trap.def, size = d.r * 2 + 24, art = pic(`saw-${d.style}-${d.r}`, size, size, (c) => paintSaw(c, d.style, d.r));
    return { box, behind: [], front: [art], draw(_g, t) { art.setPosition(trap.at.x, trap.at.y).setRotation(t * (d.style === 'gear' ? 3 : 11)); } };
  }
  if (trap instanceof Ram) {
    const d = trap.def, art = pic(`ram-${d.style}-${d.w}x${d.h}`, d.w + 28, d.h + 36, (c) => paintRam(c, d));
    return { box, behind: d.style === 'piston' ? [art] : [], front: d.style === 'piston' ? [] : [art], draw(g, t) {
      const { at } = trap, shake = at.warn ? Math.sin(t * 70) * 2.5 : 0;
      if (d.style !== 'piston' && d.style !== 'stone') g.lineStyle(20, d.style === 'ice' ? 0x5a9bd6 : 0x3f475e).lineBetween(d.x, d.y - d.h / 2 - 60, at.x, at.y - d.h / 2).lineStyle(10, d.style === 'ice' ? 0xcdeeff : 0x9aa6c2).lineBetween(d.x, d.y - d.h / 2 - 60, at.x, at.y - d.h / 2).fillStyle(0x3f475e).fillRoundedRect(d.x - 40, d.y - d.h / 2 - 78, 80, 24, 8);
      if (at.warn && d.style !== 'piston') lamp(g, d.x, d.y - d.h / 2 - 66, 1, t);
      art.setPosition(at.x + (d.dy ? shake : 0), at.y + (d.dx ? shake : 0));
    } };
  }
  if (trap instanceof Dropper) {
    const d = trap.def, w = d.r * 2 + 24, art = pic(`drop-${d.kind}-${d.r}`, w, w + 16, (c) => paintDrop(c, d.kind, d.r));
    return { box, behind: [], front: [art], draw(g, t) {
      const shake = trap.state === 'shaking' ? Math.sin(t * 70) * 4 : 0;
      art.setVisible(trap.state !== 'gone').setPosition(trap.at.x + shake, trap.at.y + 8);
      if (d.kind !== 'icicle' && (trap.state === 'hanging' || trap.state === 'shaking')) g.lineStyle(5, 0x4a3a30).lineBetween(d.x + shake, d.y - d.r, d.x, d.y - d.r - 60);
      if (trap.state === 'shaking') for (let i = 0; i < 4; i++) g.fillStyle(0xe6d6c4, 0.8).fillCircle(d.x + jag(i + Math.floor(t * 20)) * d.r, d.y + d.r + Math.abs(jag(i * 5 + Math.floor(t * 20))) * 26, 3);
    } };
  }
  if (trap instanceof Boulders) {
    const d = trap.def, size = d.r * 2 + 12, pool = Array.from({ length: Math.ceil(d.life / d.every) + 1 }, () => pic(`boulder-${d.look}-${d.r}`, size, size, (c) => paintBoulder(c, d.look, d.r)).setVisible(false));
    return { box, behind: [], front: pool, draw(g, t) {
      pool.forEach((p, i) => { const b = trap.live[i]?.body; p.setVisible(!!b); if (b) p.setPosition(b.position.x, b.position.y).setRotation(b.angle); });
      if (trap.warn > 0) { lamp(g, d.x, d.y - d.r - 14, trap.warn, t, 7); for (let i = 0; i < 4; i++) g.fillStyle(0xffffff, 0.5).fillCircle(d.x + jag(i + Math.floor(t * 16)) * d.r, d.y + d.r * 0.6, 5); }
    } };
  }
  if (trap instanceof Critter) {
    const d = trap.def, art = pic(`critter-${d.kind}`, CRITTER_PIC, CRITTER_PIC, (c) => paintCritter(c, d.kind)), wings = WINGS[d.kind], unit = art.scale;
    const size = d.kind === 'grumblin' || d.kind === 'hawk' ? d.r / 24 : d.kind === 'swarm' ? d.r / 26 : d.r / 20;
    return { box, behind: [], front: [art], draw(g, t) {
      const { at, facing, mood } = trap, flying = !!wings || d.kind === 'swarm' || d.kind === 'ghost', hang = d.brain === 'swoop' && mood === 'calm' && d.kind === 'bat';
      const x = at.x, y = at.y + (flying && !hang ? Math.sin(t * 6 + d.x) * 4 : 0) + (mood === 'alert' ? Math.sin(t * 50) * 2 : 0);
      if (wings) for (const s of [-1, 1]) {
        const beat = hang ? 0.15 : Math.sin(t * wings.beat) * 0.7 + 0.3, len = wings.len * size;
        g.fillStyle(0x3b2a3f, wings.len > 30 ? 1 : 0.35).fillEllipse(x + s * len * 0.62 - facing * 4, y - 12 * size - beat * len * 0.5, len + 4, wings.wide * size + 4).fillStyle(wings.tint, wings.len > 30 ? 1 : 0.8).fillEllipse(x + s * len * 0.62 - facing * 4, y - 12 * size - beat * len * 0.5, len, wings.wide * size);
      }
      if (d.brain === 'strike') {
        // A burrow, with the body stretched out of it behind the head.
        const wig = Math.sin(t * 9) * 5;
        g.fillStyle(0x3a2a26).fillEllipse(d.x, d.y + 18, 64, 20);
        for (const [w, col] of [[21, 0x3c5a24], [14, 0x8fc04a]]) g.lineStyle(w, col).beginPath().moveTo(d.x, d.y + 18).lineTo(d.x + (x - d.x) * 0.4, d.y - 2 + (mood === 'alert' ? wig : 0)).lineTo(x - facing * 8, y).strokePath();
      }
      if (mood === 'alert') { g.fillStyle(0x3b2a3f).fillRoundedRect(x - 5, y - d.r - 42, 10, 20, 4).fillCircle(x, y - d.r - 14, 5.5).fillStyle(0xffd84d).fillRoundedRect(x - 3, y - d.r - 40, 6, 16, 3).fillCircle(x, y - d.r - 14, 3.5); }
      const run = d.brain === 'pace' || d.kind === 'beetle' ? Math.abs(Math.sin(t * 13)) * 3 : 0, stretch = d.brain === 'hop' ? (mood === 'attack' ? 1.14 : mood === 'alert' ? 0.84 : 1) : 1;
      art.setPosition(x, y - run + (d.kind === 'frog' ? 1 : 0)).setScale(unit * size * facing, unit * size * stretch * (hang ? -1 : 1)).setRotation(d.kind === 'swarm' ? Math.sin(t * 7) * 0.4 : 0);
    } };
  }
  return { box, behind: [], front: [], draw: none };
}
