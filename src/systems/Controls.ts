import Phaser from 'phaser';
import type { Controls as Wish } from '../physics/Simulation';
import type { Pad } from '../ui/Pad';
import type { Pt } from '../utils/geometry';

export interface Finger { id: number; x: number; y: number; isDown: boolean }
type Area = { covers(p: Pt): boolean };

/** Which of the pads have a finger on them. A finger counts if it came down on a pad, and may slide from one to another. */
export function heldPads<P extends Area>(pads: P[], fingers: Finger[], started: Set<number>): Set<P> {
  const held = new Set<P>();
  for (const f of fingers) {
    if (!f.isDown) { started.delete(f.id); continue; }
    if (started.has(f.id)) for (const p of pads) if (p.covers(f)) held.add(p);
  }
  return held;
}

/** Turns fingers and keys into what the egg should do, afresh every frame. */
export class Controls {
  private pads: { left: Pad; right: Pad; hop: Pad } | null = null;
  private readonly started = new Set<number>();
  private readonly keys: Record<'left' | 'right' | 'a' | 'd' | 'space' | 'up' | 'w', Phaser.Input.Keyboard.Key> | null;

  constructor(private readonly scene: Phaser.Scene, private readonly toView: (p: Phaser.Input.Pointer) => Pt) {
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = (scene.input.keyboard?.addKeys({ left: K.LEFT, right: K.RIGHT, a: K.A, d: K.D, space: K.SPACE, up: K.UP, w: K.W }) as typeof this.keys) ?? null;
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.pads && Object.values(this.pads).some((b) => b.covers(toView(p)))) this.started.add(p.id); });
    // Leaving the window loses the key-up, so everything is let go.
    const drop = () => this.release();
    window.addEventListener('blur', drop); scene.game.events.on('hidden', drop); scene.game.events.on('held', drop);
    scene.events.once('shutdown', () => { window.removeEventListener('blur', drop); scene.game.events.off('hidden', drop); scene.game.events.off('held', drop); });
  }

  usePads(pads: { left: Pad; right: Pad; hop: Pad }): void { this.pads = pads; }
  /** Lets go of everything, until it is pressed again. */
  release(): void { this.started.clear(); this.scene.input.keyboard?.resetKeys(); }

  read(dt: number, active = true): Wish {
    const { pads, keys } = this;
    if (!pads) return { move: 0, hop: false };
    const fingers = this.scene.input.manager.pointers.map((p) => ({ id: p.id, isDown: p.isDown, ...this.toView(p) }));
    const held = active ? heldPads(Object.values(pads), fingers, this.started) : new Set<Pad>();
    const left = held.has(pads.left) || (active && !!(keys?.left.isDown || keys?.a.isDown)), right = held.has(pads.right) || (active && !!(keys?.right.isDown || keys?.d.isDown));
    const hop = held.has(pads.hop) || (active && !!(keys?.space.isDown || keys?.up.isDown || keys?.w.isDown));
    pads.left.show(left, dt); pads.right.show(right, dt); pads.hop.show(hop, dt);
    return { move: left === right ? 0 : left ? -1 : 1, hop };
  }
}
