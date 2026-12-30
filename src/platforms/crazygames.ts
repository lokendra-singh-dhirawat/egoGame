import { webPlatform, type Platform } from '../systems/platform';
import { adBreak, type Quiet } from './adbreak';
import { loadScript } from './script';

interface Settings { muteAudio?: boolean }
/** The parts of the CrazyGames SDK, version 3, that the game uses. */
export interface CrazySdk {
  init(): Promise<void>;
  environment: string;
  game: { settings?: Settings; addSettingsChangeListener(f: (s: Settings) => void): void; gameplayStart(): void; gameplayStop(): void; loadingStart(): void; loadingStop(): void; reportGameCompletedPercentage?(n: number): void };
  ad: { requestAd(kind: 'midgame', on: { adStarted(): void; adFinished(): void; adError(e?: unknown): void }): void };
  data: { getItem(key: string): string | null; setItem(key: string, value: string): void };
}
export interface CrazyOptions { quiet: Quiet; mute(on: boolean): void; load?: (src: string) => Promise<void>; sdk?: () => CrazySdk; patience?: number }

/** CrazyGames. Anywhere else, or if its script does not answer, the game plays on as an ordinary web page. */
export async function connectCrazyGames({ quiet, mute, load = loadScript, sdk: find = () => (globalThis as any).CrazyGames.SDK, patience = 8000 }: CrazyOptions): Promise<Partial<Platform>> {
  let sdk: CrazySdk;
  try {
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error('no answer')), patience));
    await Promise.race([load('https://sdk.crazygames.com/crazygames-sdk-v3.js'), late]);
    sdk = find();
    await Promise.race([sdk.init(), late]);
    if (sdk.environment === 'disabled') throw new Error('not on CrazyGames');
  } catch (e) { console.warn(`Playing without CrazyGames: ${(e as Error).message}`); return {}; }
  // Nothing the portal does may stop the game.
  const tell = (f: () => void) => { try { f(); } catch { /* It only wanted to know. */ } };

  tell(() => sdk.game.loadingStart());
  tell(() => { mute(!!sdk.game.settings?.muteAudio); sdk.game.addSettingsChangeListener((s) => mute(!!s.muteAudio)); });
  // The data module works only if "Progress Save" was chosen when submitting; without it, the browser's storage has to do.
  let cloud = true;
  try { sdk.data.getItem('probe'); } catch { cloud = false; console.warn('CrazyGames is not keeping progress: choose Progress Save, data module, in the submission.'); }
  return {
    ...(cloud ? { read: (k: string) => sdk.data.getItem(k), write: (k: string, v: string) => tell(() => sdk.data.setItem(k, v)) } : { read: webPlatform.read, write: webPlatform.write }),
    ready: () => tell(() => sdk.game.loadingStop()),
    gameplayStart: () => tell(() => sdk.game.gameplayStart()),
    gameplayStop: () => tell(() => sdk.game.gameplayStop()),
    progress: (percent) => tell(() => sdk.game.reportGameCompletedPercentage?.(percent)),
    breakpoint: () => adBreak(quiet, ({ started, done }) => sdk.ad.requestAd('midgame', { adStarted: started, adFinished: done, adError: done })),
    sharing: false,
    straightIn: true,
  };
}
