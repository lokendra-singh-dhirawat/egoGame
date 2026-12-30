import type Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { persist, save } from '../systems/save';
import { Slider } from './Slider';
import { Button } from './widgets';

/** The on/off button and volume bar for music or for sounds, used by the settings screen and the pause menu. */
export function soundRow(scene: Phaser.Scene, x: number, y: number, key: 'music' | 'sound', w: number): Phaser.GameObjects.Container[] {
  const level = key === 'music' ? 'musicVolume' : 'soundVolume';
  const b: Button = new Button(scene, x - w / 2 + 44, y, { icon: key, tone: save[key] ? 'violet' : 'grey', w: 88, h: 80 }, () => { save[key] = !save[key]; b.setTone(save[key] ? 'violet' : 'grey'); persist(); audio.applySettings(); });
  const s = new Slider(scene, x + 56, y, w - 160, save[level], (v, done) => {
    save[level] = v;
    if (!save[key] && v > 0) { save[key] = true; b.setTone('violet'); }
    audio.applySettings();
    if (done) { persist(); if (key === 'sound') audio.play('coin'); }
  });
  return [b.root, s.root];
}
