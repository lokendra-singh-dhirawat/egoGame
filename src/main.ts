import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import Phaser from 'phaser';
import './style.css';
import { FONT, GAME_TITLE } from './config';
import { audio } from './audio/AudioEngine';
import { connect, type Portal } from './platforms';
import { connectCrazyGames } from './platforms/crazygames';
import { connectYouTube } from './platforms/youtube';
import { drawCurve } from './systems/Drawing';
import { platform, usePlatform } from './systems/platform';
import { loadSave, save } from './systems/save';
import { LEVELS } from './levels';
import { AboutScene } from './scenes/AboutScene';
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
  let game: Phaser.Game | null = null;
  const portal = import.meta.env.VITE_PORTAL as Portal | 'youtube' | 'crazygames' | undefined;
  // The game stops outright while a portal has the screen: no movement, sound, drawing or touch gets through.
  // An advert and a pause may overlap, so the holds are counted.
  let holds = 0;
  const still = () => {
    if (!game?.isRunning) return;
    const on = holds > 0;
    game.input.enabled = !on;
    if (game.input.keyboard) game.input.keyboard.enabled = !on;
    if (on) { game.events.emit('held'); game.loop.sleep(); return; }
    // Fingers may have lifted unseen.
    for (const p of game.input.pointers) p.reset();
    game.loop.wake();
  };
  const quiet = { hold: () => { if (holds++ === 0) { audio.hush(true); still(); } }, release: () => { if (holds > 0 && --holds === 0) { audio.hush(false); still(); } } };
  // The comparison is settled when building, so each portal's code is only in its own build.
  if (import.meta.env.VITE_PORTAL === 'youtube') usePlatform(await connectYouTube({ quiet, mute: (on) => audio.mute(on) }));
  else if (import.meta.env.VITE_PORTAL === 'crazygames') usePlatform(await connectCrazyGames({ quiet, mute: (on) => audio.mute(on) }));
  else if (portal) usePlatform(await connect(portal as Portal, { quiet, gameId: import.meta.env.VITE_PORTAL_GAME_ID }));
  loadSave();
  // Text is drawn to a canvas, so the font has to be there first; a slow font must not hold up the game.
  await Promise.race([
    Promise.all(['700', '800'].map((w) => document.fonts.load(`${w} 32px ${FONT}`))).catch(() => undefined),
    new Promise((r) => setTimeout(r, 2500)),
  ]);

  const size = () => ({ w: Math.max(1, window.innerWidth), h: Math.max(1, window.innerHeight), r: pixelRatio() });
  const s = size();
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#5ec8f2',
    scale: { mode: Phaser.Scale.NONE, width: Math.round(s.w * s.r), height: Math.round(s.h * s.r), zoom: 1 / s.r },
    render: { antialias: true, powerPreference: 'high-performance' },
    input: { activePointers: 4 },
    audio: { noAudio: true },
    banner: false,
  });

  let timer = 0;
  const refit = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const { w, h, r } = size();
      if (!game || !window.innerWidth || !window.innerHeight || (Math.round(w * r) === game.scale.width && Math.round(h * r) === game.scale.height)) return;
      // Phaser leaves the canvas's own size alone when the zoom is 1, and `setZoom` would lay everything out twice.
      game.scale.zoom = 1 / r;
      Object.assign(game.canvas.style, { width: `${w}px`, height: `${h}px` });
      game.scale.resize(Math.round(w * r), Math.round(h * r));
    }, 120);
  };
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);
  const made = game;
  made.events.once('ready', () => {
    for (const [key, scene] of Object.entries({ Menu: MenuScene, Worlds: WorldsScene, Levels: LevelsScene, Game: GameScene, Daily: DailyScene, Skins: SkinsScene, Settings: SettingsScene, About: AboutScene })) made.scene.add(key, scene);
    if (platform.straightIn && !Object.keys(save.results.classic).length) made.scene.start('Game', { mode: 'classic', levelId: LEVELS[0].id });
    else made.scene.start('Menu');
    // Only once the first screen is up and has faded in can anything be pressed.
    const look = () => {
      const [front] = made.scene.getScenes(true);
      if (!front || front.cameras.main.fadeEffect.isRunning) return;
      made.events.off('postrender', look);
      document.getElementById('loading')?.remove();
      platform.ready();
      if (holds) still();
    };
    made.events.on('postrender', look);
  });
  if (import.meta.env.DEV || import.meta.env.MODE === 'e2e') Object.assign(window, { __game: game, __draw: drawCurve });
}

void start();
