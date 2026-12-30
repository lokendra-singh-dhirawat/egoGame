import type Phaser from 'phaser';
import { clamp } from '../utils/geometry';
import { gradient, picture } from '../render/bake';

/** A volume bar with a round knob. Drag it, or tap anywhere along it. */
export class Slider {
  readonly root: Phaser.GameObjects.Container;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly knob: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number, private readonly w: number, private value: number, onChange: (v: number, done: boolean) => void) {
    this.g = scene.add.graphics();
    this.knob = picture(scene, 0, 0, 'knob', 48, 48, (c) => { c.beginPath(); c.arc(24, 26, 19, 0, 7); c.fillStyle = 'rgba(50,25,80,.35)'; c.fill(); c.beginPath(); c.arc(24, 23, 19, 0, 7); c.fillStyle = gradient(c, 4, 42, '#ffffff', '#d9cdf5'); c.fill(); c.strokeStyle = '#513cab'; c.lineWidth = 4; c.stroke(); });
    this.root = scene.add.container(x, y, [this.g, this.knob]).setSize(w + 50, 60).setInteractive({ useHandCursor: true });
    let finger: number | null = null;
    const move = (p: Phaser.Input.Pointer, done: boolean) => {
      const m = this.root.getWorldTransformMatrix(), z = scene.cameras.main.zoom;
      this.set(clamp((p.x / z - m.tx) / (m.scaleX * w) + 0.5, 0, 1));
      onChange(this.value, done);
    };
    this.root.on('pointerdown', (p: Phaser.Input.Pointer) => { finger = p.id; move(p, false); });
    const drag = (p: Phaser.Input.Pointer) => { if (p.id === finger) move(p, false); };
    const drop = (p: Phaser.Input.Pointer) => { if (p.id === finger) { finger = null; move(p, true); } };
    scene.input.on('pointermove', drag); scene.input.on('pointerup', drop); scene.input.on('pointerupoutside', drop);
    this.root.once('destroy', () => { scene.input.off('pointermove', drag); scene.input.off('pointerup', drop); scene.input.off('pointerupoutside', drop); });
    this.set(value);
  }

  private set(v: number): void {
    this.value = v;
    const { w } = this;
    this.g.clear().fillStyle(0xcdbfe4).fillRoundedRect(-w / 2, -8, w, 16, 8);
    if (v > 0.03) this.g.fillStyle(0x7a5fe0).fillRoundedRect(-w / 2, -8, w * v, 16, 8);
    this.knob.setX((v - 0.5) * w);
  }
}
