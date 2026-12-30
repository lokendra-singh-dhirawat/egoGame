/**
 * The game's only contact with the site hosting it. A portal build (CrazyGames, GamePix,
 * YouTube Playables...) replaces this object through `usePlatform`; nothing else changes.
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
}

export let platform: Platform = {
  read(key) { try { return localStorage.getItem(key); } catch { return null; } },
  write(key, value) { try { localStorage.setItem(key, value); } catch { /* Private browsing: progress lasts for this visit. */ } },
  ready() {},
  gameplayStart() {},
  gameplayStop() {},
  async breakpoint() {},
};

export function usePlatform(p: Partial<Platform>): void { platform = { ...platform, ...p }; }
