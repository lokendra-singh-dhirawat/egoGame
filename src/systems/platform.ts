/**
 * The game's only contact with the site hosting it. A portal build swaps this object through `usePlatform`
 * (see src/platforms/); nothing else in the game knows which portal it is on.
 */
export interface Platform {
  read(key: string): string | null;
  write(key: string, value: string): void;
  /** The game has loaded and can be played. */
  ready(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  /** A natural pause between levels, where a portal may show an ad. Resolves when play may go on. */
  breakpoint(): Promise<void>;
  /** Whether the game may offer to share a result. */
  sharing: boolean;
  /** Whether someone new goes straight to the first level, past the menu. */
  straightIn: boolean;
  /** How much of the game has been finished, 0 to 100. */
  progress(percent: number): void;
}

export const webPlatform: Platform = {
  read(key) { try { return localStorage.getItem(key); } catch { return null; } },
  write(key, value) { try { localStorage.setItem(key, value); } catch { /* Private browsing: progress lasts for this visit. */ } },
  ready() {},
  gameplayStart() {},
  gameplayStop() {},
  async breakpoint() {},
  sharing: true,
  straightIn: false,
  progress() {},
};

export let platform: Platform = webPlatform;
export function usePlatform(p: Partial<Platform>): void { platform = { ...platform, ...p }; }
