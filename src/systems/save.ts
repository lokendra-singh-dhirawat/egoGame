import { platform } from './platform';

export type Mode = 'classic' | 'challenge' | 'perfect' | 'daily';
/** `rev` tells which set of maps a result comes from; those saved before the redesign have none. */
export interface Result { stars: number; score: number; ink: number; time: number; attempts: number; rev?: number; goals?: number; gems?: number; coins?: number }
export const MAPS_REV = 2;
export interface SaveData {
  version: 1;
  results: Record<Exclude<Mode, 'daily'>, Record<string, Result>>;
  /** Keyed by date, YYYY-MM-DD. */
  daily: Record<string, Result>;
  skin: string;
  seenSkins: string[];
  music: boolean;
  sound: boolean;
  /** 0 to 1. */
  musicVolume: number;
  soundVolume: number;
  /** How far the camera stands back; see ZOOMS. */
  zoom: number;
  stats: { launches: number; wins: number; breaks: number; ink: number; seconds: number };
}

/** Keeps the game's first name, so that saves made before the change still load. */
const KEY = 'save-the-egg/v1';

export const freshSave = (): SaveData => ({
  version: 1,
  results: { classic: {}, challenge: {}, perfect: {} },
  daily: {}, skin: 'classic', seenSkins: ['classic'], music: true, sound: true, musicVolume: 0.7, soundVolume: 0.8, zoom: 0,
  stats: { launches: 0, wins: 0, breaks: 0, ink: 0, seconds: 0 },
});

/** Fills in anything missing, so a damaged or older save cannot stop the game from starting. */
export function parseSave(raw: string | null): SaveData {
  const base = freshSave();
  try {
    const d = JSON.parse(raw ?? 'null');
    if (!d || typeof d !== 'object' || d.version !== 1) return base;
    const vol = (v: unknown, or: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : or);
    return { ...base, ...d, results: { ...base.results, ...d.results }, stats: { ...base.stats, ...d.stats }, musicVolume: vol(d.musicVolume, base.musicVolume), soundVolume: vol(d.soundVolume, base.soundVolume), zoom: [0, 1, 2].includes(d.zoom) ? d.zoom : 0 };
  } catch {
    return base;
  }
}

export let save: SaveData = freshSave();
export function loadSave(): void { save = parseSave(platform.read(KEY)); }
export function persist(): void { platform.write(KEY, JSON.stringify(save)); }
export function resetSave(): void {
  save = { ...freshSave(), music: save.music, sound: save.sound, musicVolume: save.musicVolume, soundVolume: save.soundVolume, zoom: save.zoom };
  persist();
}

/**
 * Keeps the best of each measure. Stars and scores won on the maps before the redesign are kept, but their
 * times and ink are not, because they measured a different road. Returns whether the score is a new best.
 */
export function mergeResult(old: Result | undefined, now: Result): { result: Result; best: boolean } {
  if (!old) return { result: now, best: true };
  const same = old.rev === now.rev, goals = (old.goals ?? 0) | (now.goals ?? 0);
  return {
    best: now.score > old.score,
    result: {
      ...now, goals, stars: Math.max(old.stars, now.stars, [1, 2, 4].filter((g) => goals & g).length), score: Math.max(old.score, now.score),
      ink: same ? Math.min(old.ink, now.ink) : now.ink, time: same ? Math.min(old.time, now.time) : now.time,
      gems: Math.max(old.gems ?? 0, now.gems ?? 0), coins: Math.max(old.coins ?? 0, now.coins ?? 0), attempts: old.attempts + now.attempts,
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
