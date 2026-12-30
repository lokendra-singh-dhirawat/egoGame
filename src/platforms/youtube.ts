import type { Platform } from '../systems/platform';
import { adBreak, type Quiet } from './adbreak';

/** The parts of YouTube's `ytgame` that the game uses. The page loads it before the game: see vite.config.ts. */
export interface YtGame {
  game: { firstFrameReady(): void; gameReady(): void; loadData(): Promise<string>; saveData(data: string): Promise<void> };
  system: { isAudioEnabled(): boolean; onAudioEnabledChange(f: (on: boolean) => void): void; onPause(f: () => void): void; onResume(f: () => void): void };
  ads: { requestInterstitialAd(): Promise<void> };
  health: { logError(): void; logWarning(): void };
}
export interface YtOptions { quiet: Quiet; mute(on: boolean): void; yt?: YtGame; patience?: number }

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * YouTube Playables. Progress may be kept only in YouTube's own storage, which must have been read before
 * anything is written; YouTube alone decides when the game pauses, resumes and may be heard.
 */
export async function connectYouTube({ quiet, mute, yt = (globalThis as { ytgame?: YtGame }).ytgame, patience = 4000 }: YtOptions): Promise<Partial<Platform>> {
  const box: Record<string, string> = {}, base = { read: (k: string) => box[k] ?? null, sharing: false };
  if (!yt) { console.warn('Playing without YouTube: nothing will be saved.'); return { ...base, write: (k, v) => { box[k] = v; } }; }

  // The page's own loading picture is already on screen.
  yt.game.firstFrameReady();
  mute(!yt.system.isAudioEnabled());
  yt.system.onAudioEnabledChange((on) => mute(!on));

  let loaded = false, sending = false, wanted = false, paused = false;
  /** One save travels at a time, and the newest always goes last. */
  const send = async () => {
    wanted = true;
    if (!loaded || sending) return;
    sending = true;
    while (wanted) {
      wanted = false;
      try { await yt.game.saveData(JSON.stringify(box)); } catch { yt.health.logWarning(); }
    }
    sending = false;
  };
  yt.system.onPause(() => { if (paused) return; paused = true; if (wanted) void send(); quiet.hold(); });
  yt.system.onResume(() => { if (!paused) return; paused = false; quiet.release(); });

  for (let go = 0; go < 3 && !loaded; go++) {
    try {
      const raw = await Promise.race([yt.game.loadData(), wait(patience).then(() => { throw new Error('No answer'); })]);
      loaded = true;
      try { Object.assign(box, JSON.parse(raw || '{}')); } catch { yt.health.logWarning(); }
    } catch { yt.health.logWarning(); if (go < 2) await wait(patience / 8); }
  }
  // If it never loaded, nothing is sent: a fresh save must not take the place of a player's old one.
  return {
    ...base,
    write: (k, v) => { box[k] = v; void send(); },
    ready: () => yt.game.gameReady(),
    // YouTube pauses the game itself while an advert is on screen.
    breakpoint: () => adBreak(quiet, ({ done }) => { yt.ads.requestInterstitialAd().then(done, done); }),
  };
}
