import type { Level } from '../levels/types';
import type { View } from '../utils/view';
import { clamp, type Box, type Pt } from '../utils/geometry';

/** Screen space taken up by buttons and meters, in logical units. */
export interface Insets { top: number; right: number; bottom: number; left: number }
export const ZOOMS = [1, 0.74, 1.35];

/** Drawing this close to the edge slides the view along, at up to so many world units a second. */
const EDGE = { x: 130, y: 90 }, SLIDE = 640;
const LOOK = 230, SKY = 220, CELLAR = 260;
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Decides which part of the level is on screen. Knows nothing about rendering, so it can be tested on its own. */
export class Follow {
  /** World point in the middle of the free part of the screen. */
  x = 0;
  y = 0;
  /** Logical screen units per world unit. */
  scale: number;
  private ahead: Pt = { x: 0, y: 0 };
  private rush = 0;
  private pick = 0;
  private wanted: number;
  /** Whether the hand has been away from the edges since it began to draw. Starting beside an edge is no wish to go there. */
  private clear = { x: false, y: false };
  readonly base: number;

  constructor(private readonly level: Pick<Level, 'w' | 'h'>, private readonly view: Pick<View, 'w' | 'h' | 'portrait'>, private readonly insets: Insets) {
    this.base = view.portrait ? 1.25 : 1.2;
    this.scale = this.wanted = this.fit(this.base);
  }

  /** 0 is normal, 1 wide, 2 close. */
  setZoom(step: number): void { this.pick = clamp(step, 0, ZOOMS.length - 1); }

  /** Never so far out that the level's edges come into view. */
  private fit(s: number): number { return Math.max(s, this.view.w / this.level.w); }
  private get middle(): Pt { const { view: v, insets: i } = this; return { x: (i.left + v.w - i.right) / 2, y: (i.top + v.h - i.bottom) / 2 }; }

  jump(p: Pt): void { this.x = p.x; this.y = p.y; this.ahead = { x: 0, y: 0 }; this.rush = 0; this.clampIn(); }

  /** `hand` is where on the screen a line is being drawn. The picture holds still under it, unless the egg is about to leave. */
  update(dt: number, egg: Pt, v: Pt, hand: Pt | null = null): void {
    const speed = Math.hypot(v.x, v.y);
    this.rush += (clamp((speed - 260) / 500, 0, 1) - this.rush) * ease(speed > 400 ? 2.2 : 1.1, dt);
    if (!hand) this.clear = { x: false, y: false };
    else if (this.sees(egg, 90)) { this.slide(dt, egg, hand); return; }
    this.wanted = this.fit(this.base * (this.pick === 1 && this.view.portrait ? 0.66 : ZOOMS[this.pick]) * (1 - 0.2 * this.rush));
    this.scale += (this.wanted - this.scale) * ease(2.6, dt);
    const goal = { x: clamp(v.x * 0.62, -LOOK, LOOK), y: clamp(v.y * 0.26, -70, 170) };
    this.ahead.x += (goal.x - this.ahead.x) * ease(1.9, dt);
    this.ahead.y += (goal.y - this.ahead.y) * ease(2.6, dt);
    this.x += (egg.x + this.ahead.x - this.x) * ease(6, dt);
    this.y += (egg.y + this.ahead.y - this.y) * ease(5, dt);
    // However fast it goes, the egg stays on screen.
    const room = { x: (this.view.w - this.insets.left - this.insets.right) / 2 / this.scale - 70, y: (this.view.h - this.insets.top - this.insets.bottom) / 2 / this.scale - 50 };
    this.x = clamp(this.x, egg.x - room.x, egg.x + room.x);
    this.y = clamp(this.y, egg.y - room.y, egg.y + room.y);
    this.clampIn();
  }

  /** Drawing towards the edge of the screen brings more of the level into view, as far as the egg can stay in sight. */
  private slide(dt: number, egg: Pt, hand: Pt): void {
    const { view, insets, scale } = this;
    const push = (axis: 'x' | 'y', lo: number, hi: number) => {
      const edge = EDGE[axis], near = Math.min(1, (lo + edge - hand[axis]) / edge), far = Math.min(1, (hand[axis] - hi + edge) / edge);
      if (near <= 0 && far <= 0) { this.clear[axis] = true; return; }
      if (!this.clear[axis]) return;
      const room = Math.max(0, (hi - lo) / 2 - 100) / scale, want = this[axis] + (Math.max(0, far) - Math.max(0, near)) * SLIDE * dt;
      this[axis] = clamp(want, Math.min(this[axis], egg[axis] - room), Math.max(this[axis], egg[axis] + room));
    };
    push('x', insets.left, view.w - insets.right); push('y', insets.top, view.h - insets.bottom);
    this.clampIn();
  }

  private clampIn(): void {
    const { view, level, scale } = this, m = this.middle;
    const within = (at: number, before: number, after: number, lo: number, hi: number) => (hi - lo < before + after ? (lo + hi + before - after) / 2 : clamp(at, lo + before, hi - after));
    this.x = within(this.x, m.x / scale, (view.w - m.x) / scale, 0, level.w);
    this.y = within(this.y, m.y / scale, (view.h - m.y) / scale, -SKY, level.h + CELLAR);
  }

  /** Where to put the world's container on screen. */
  get offset(): Pt { const m = this.middle; return { x: m.x - this.x * this.scale, y: m.y - this.y * this.scale }; }
  toWorld(p: Pt): Pt { const o = this.offset; return { x: (p.x - o.x) / this.scale, y: (p.y - o.y) / this.scale }; }
  toScreen(p: Pt): Pt { const o = this.offset; return { x: p.x * this.scale + o.x, y: p.y * this.scale + o.y }; }
  get box(): Box { const a = this.toWorld({ x: 0, y: 0 }), b = this.toWorld({ x: this.view.w, y: this.view.h }); return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }; }
  /** Whether a point is in the free part of the screen, at least `pad` units from its edge. */
  sees(p: Pt, pad = 0): boolean { const s = this.toScreen(p), { insets: i, view: v } = this; return s.x > i.left + pad && s.x < v.w - i.right - pad && s.y > i.top + pad && s.y < v.h - i.bottom - pad; }
  /** How far across and down the level the view is, 0 to 1, for the parallax. */
  get share(): Pt { const b = this.box, k = (a: number, size: number, all: number) => (all > size ? clamp(a / (all - size), 0, 1) : 0.5); return { x: k(b.x1, b.x2 - b.x1, this.level.w), y: k(b.y1 + SKY, b.y2 - b.y1, this.level.h + SKY + CELLAR) }; }
}
