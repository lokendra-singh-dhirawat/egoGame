import type Phaser from 'phaser';
import type { InkPlan } from '../levels';
import { clamp } from '../utils/geometry';
import { star } from './widgets';

/** A tube of ink with a star at each point where the reward drops. */
export class InkMeter {
  readonly root: Phaser.GameObjects.Container;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly stars: { at: number; lit: Phaser.GameObjects.Image; dim: Phaser.GameObjects.Image }[];
  private shown = 1;
  private goal = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, private readonly len: number, private readonly upright: boolean, plan: InkPlan, budget: number) {
    this.g = scene.add.graphics();
    this.root = scene.add.container(x, y, [this.g]);
    this.stars = [plan.three, plan.two, budget].map((limit, i) => {
      const at = i === 2 ? 0.045 : 1 - limit / budget, d = (at - 0.5) * len;
      const [sx, sy] = upright ? [0, -d] : [d, 0];
      const pair = { at: i === 2 ? 0 : at, lit: star(scene, sx, sy, 34, true), dim: star(scene, sx, sy, 34, false) };
      if (at < 0) { pair.lit.setVisible(false); pair.dim.setVisible(false); pair.at = -1; }
      this.root.add([pair.dim, pair.lit]);
      return pair;
    });
    this.draw();
  }

  set(share: number): void { this.goal = clamp(share, 0, 1); }

  update(dt: number): void {
    if (Math.abs(this.goal - this.shown) < 0.0005) return;
    this.shown += (this.goal - this.shown) * Math.min(1, dt * 14);
    this.draw();
  }

  private draw(): void {
    const { g, len, upright } = this, thick = 34, fill = Math.max(0, this.shown) * (len - 8);
    g.clear();
    const bar = (colour: number, alpha: number, along: number, across: number, r: number, shift = 0) => {
      const start = -len / 2 + shift;
      if (upright) g.fillStyle(colour, alpha).fillRoundedRect(-across / 2, -start - along, across, along, r);
      else g.fillStyle(colour, alpha).fillRoundedRect(start, -across / 2, along, across, r);
    };
    bar(0x46305e, 0.9, len, thick, 17);
    bar(0x8a78b0, 0.55, len - 8, thick - 8, 13, 4);
    if (fill > 14) {
      const low = this.shown < 0.15;
      bar(low ? 0xef6f94 : 0x7a5fe0, 1, fill, thick - 8, 13, 4);
      if (upright) g.fillStyle(0xffffff, 0.35).fillRoundedRect(-9, len / 2 - fill + 2, 6, Math.max(6, fill - 12), 3);
      else g.fillStyle(0xffffff, 0.35).fillRoundedRect(-len / 2 + 10, -9, Math.max(6, fill - 12), 6, 3);
    }
    for (const s of this.stars) if (s.at >= 0) s.lit.setVisible(this.goal >= s.at - 0.001);
  }
}
