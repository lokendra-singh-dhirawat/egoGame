import { platform } from './platform';

export type Mode = 'classic' | 'challenge' | 'perfect' | 'daily';
export interface Result { stars: number; score: number; ink: number; time: number; attempts: number }
export interface SaveData {
  version: 1;
  results: Record<Exclude<Mode, 'daily'>, Record<string, Result>>;
  /** Keyed by date, YYYY-MM-DD. */
  daily: Record<string, Result>;
  skin: string;
  seenSkins: string[];
  music: boolean;
  sound: boolean;
  stats: { launches: number; wins: number; breaks: number; ink: number; seconds: number };
}

const KEY = 'save-the-egg/v1';

export const freshSave = (): SaveData => ({
  version: 1,
  results: { classic: {}, challenge: {}, perfect: {} },
  daily: {}, skin: 'classic', seenSkins: ['classic'], music: true, sound: true,
  stats: { launches: 0, wins: 0, breaks: 0, ink: 0, seconds: 0 },
});

/** Fills in anything missing, so a damaged or older save cannot stop the game from starting. */
export function parseSave(raw: string | null): SaveData {
  const base = freshSave();
  try {
    const d = JSON.parse(raw ?? 'null');
    if (!d || typeof d !== 'object' || d.version !== 1) return base;
    return { ...base, ...d, results: { ...base.results, ...d.results }, stats: { ...base.stats, ...d.stats } };
  } catch {
    return base;
  }
}

export let save: SaveData = freshSave();
export function loadSave(): void { save = parseSave(platform.read(KEY)); }
export function persist(): void { platform.write(KEY, JSON.stringify(save)); }
export function resetSave(): void {
  save = { ...freshSave(), music: save.music, sound: save.sound };
  persist();
}

/** Keeps the best of each measure. Returns whether the score is a new best. */
export function mergeResult(old: Result | undefined, now: Result): { result: Result; best: boolean } {
  if (!old) return { result: now, best: true };
  return {
    best: now.score > old.score,
    result: {
      stars: Math.max(old.stars, now.stars), score: Math.max(old.score, now.score),
      ink: Math.min(old.ink, now.ink), time: Math.min(old.time, now.time), attempts: old.attempts + now.attempts,
    },
  };
}

export function totals(s: SaveData): { stars: number; medals: number; daily: number; levels: number } {
  const all = Object.values(s.results.classic);
  return {
    stars: all.reduce((n, r) => n + r.stars, 0),
    levels: all.length,
    medals: Object.keys(s.results.challenge).length + Object.keys(s.results.perfect).length,
    daily: Object.keys(s.daily).length,
  };
}
