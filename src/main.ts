import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import Phaser from 'phaser';
import './style.css';
import { FONT, GAME_TITLE } from './config';
import { platform } from './systems/platform';
import { drawSolution } from './systems/Drawing';
import { loadSave } from './systems/save';
import type { Level } from './levels/types';
import { DailyScene } from './scenes/DailyScene';
import { GameScene } from './scenes/GameScene';
import { LevelsScene } from './scenes/LevelsScene';
import { MenuScene } from './scenes/MenuScene';
import { SettingsScene } from './scenes/SettingsScene';
import { SkinsScene } from './scenes/SkinsScene';
import { WorldsScene } from './scenes/WorldsScene';
import { pixelRatio } from './utils/view';

async function start(): Promise<void> {
  document.title = GAME_TITLE;
  loadSave();
  // Text is drawn to a canvas, so the font has to be there first; a slow font must not hold up the game.
  await Promise.race([
    Promise.all(['700', '800'].map((w) => document.fonts.load(`${w} 32px ${FONT}`))).catch(() => undefined),
    new Promise((r) => setTimeout(r, 2500)),
  ]);

  const size = () => ({ w: Math.max(1, window.innerWidth), h: Math.max(1, window.innerHeight), r: pixelRatio() });
  const s = size();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#5ec8f2',
    scale: { mode: Phaser.Scale.NONE, width: Math.round(s.w * s.r), height: Math.round(s.h * s.r), zoom: 1 / s.r },
    render: { antialias: true, powerPreference: 'high-performance' },
    input: { activePointers: 2 },
    audio: { noAudio: true },
    banner: false,
    scene: [MenuScene, WorldsScene, LevelsScene, GameScene, DailyScene, SkinsScene, SettingsScene],
  });

  let timer = 0;
  const refit = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const { w, h, r } = size();
      if (Math.round(w * r) === game.scale.width && Math.round(h * r) === game.scale.height) return;
      game.scale.setZoom(1 / r);
      game.scale.resize(Math.round(w * r), Math.round(h * r));
    }, 120);
  };
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);
  game.events.once('ready', () => { document.getElementById('loading')?.remove(); platform.ready(); });
  if (import.meta.env.DEV || import.meta.env.MODE === 'e2e') Object.assign(window, { __game: game, __solution: (l: Level) => drawSolution(l).strokes });
}

void start();
