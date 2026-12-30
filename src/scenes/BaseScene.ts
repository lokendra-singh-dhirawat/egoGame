import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { makeView, type View } from '../utils/view';

/** Shared by every screen: fits the camera to the window, and fades between scenes. */
export abstract class BaseScene<D extends object = object> extends Phaser.Scene {
  protected view!: View;
  protected args!: D;
  private leaving = false;

  create(data: D): void {
    this.args = data ?? ({} as D);
    this.leaving = false;
    this.fitView();
    this.cameras.main.fadeIn(180, 60, 40, 90);
    this.input.on('pointerup', () => audio.unlock());
    const resize = () => { this.fitView(); this.onResize(); };
    this.scale.on('resize', resize);
    this.events.once('shutdown', () => this.scale.off('resize', resize));
    this.build();
  }

  protected abstract build(): void;

  /** Menus hold no state worth keeping, so they are simply rebuilt. */
  protected onResize(): void { this.scene.restart(this.args); }

  protected go(key: string, data: object = {}): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(150, 60, 40, 90);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(key, data));
  }

  private fitView(): void {
    this.view = makeView(this.scale.width, this.scale.height);
    this.cameras.main.setOrigin(0, 0).setZoom(this.view.zoom);
  }
}
