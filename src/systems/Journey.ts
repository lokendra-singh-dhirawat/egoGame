import type { Level } from '../levels/types';
import { clamp, dist, type Pt } from '../utils/geometry';

/** How far along the road home the egg has come: 0 at the start, 1 in the nest. Never goes back. */
export class Journey {
  share = 0;
  private readonly road: Pt[];
  private readonly at: number[] = [0];
  private leg = 0;
  constructor(level: Level) {
    this.road = [level.egg, ...level.route];
    for (let i = 1; i < this.road.length; i++) this.at.push(this.at[i - 1] + dist(this.road[i - 1], this.road[i]));
  }
  /** Where along the bar a point of the route falls. */
  shareOf(routeIndex: number): number { return this.at[routeIndex + 1] / this.at[this.at.length - 1]; }
  update(p: Pt): number {
    const total = this.at[this.at.length - 1];
    // Looks a few legs ahead only, so that a road doubling back overhead does not count too soon.
    for (let i = this.leg; i < Math.min(this.leg + 3, this.road.length - 1); i++) {
      const a = this.road[i], b = this.road[i + 1], len = dist(a, b) || 1, t = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (len * len), 0, 1);
      if (dist(p, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }) > 220) continue;
      const s = (this.at[i] + len * t) / total;
      if (s > this.share) { this.share = s; this.leg = i; }
    }
    return this.share;
  }
}
