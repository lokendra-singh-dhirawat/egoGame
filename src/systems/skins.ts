import { totals, type SaveData } from './save';

export type Costume = 'scarf' | 'straw' | 'bee' | 'flower' | 'leafcap' | 'wizard' | 'beanie' | 'headphones' | 'astronaut' | 'crown';
export interface Skin { id: string; name: string; shell: [string, string]; freckle: string; costume: Costume; need: { kind: 'stars' | 'medals' | 'daily'; count: number } }

export const SKINS: Skin[] = [
  { id: 'classic', name: 'Wobbin', shell: ['#ffffff', '#eadfd2'], freckle: '#5cc0b4', costume: 'scarf', need: { kind: 'stars', count: 0 } },
  { id: 'farmer', name: 'Farmhand', shell: ['#fff6e2', '#edcfa2'], freckle: '#c98a58', costume: 'straw', need: { kind: 'stars', count: 6 } },
  { id: 'bee', name: 'Bumble', shell: ['#ffe783', '#f5b838'], freckle: '#7a4f2a', costume: 'bee', need: { kind: 'stars', count: 15 } },
  { id: 'bloom', name: 'Bloom', shell: ['#ffe9f2', '#f7b6cd'], freckle: '#e56f98', costume: 'flower', need: { kind: 'stars', count: 24 } },
  { id: 'scout', name: 'Scout', shell: ['#eef8d8', '#bfdc93'], freckle: '#6ba355', costume: 'leafcap', need: { kind: 'stars', count: 36 } },
  { id: 'wizard', name: 'Hocus', shell: ['#efe6ff', '#c1a8ef'], freckle: '#8459c9', costume: 'wizard', need: { kind: 'stars', count: 48 } },
  { id: 'frosty', name: 'Frosty', shell: ['#eefaff', '#b1d9f4'], freckle: '#5da2d8', costume: 'beanie', need: { kind: 'stars', count: 62 } },
  { id: 'dj', name: 'DJ Yolk', shell: ['#ffe3cf', '#ffa683'], freckle: '#d85f57', costume: 'headphones', need: { kind: 'daily', count: 3 } },
  { id: 'astro', name: 'Eggstronaut', shell: ['#ffffff', '#ccd4e8'], freckle: '#7488c4', costume: 'astronaut', need: { kind: 'medals', count: 10 } },
  { id: 'royal', name: 'Your Yolkness', shell: ['#fff2c2', '#efc458'], freckle: '#c47b2c', costume: 'crown', need: { kind: 'medals', count: 30 } },
];

export const skinById = (id: string): Skin => SKINS.find((s) => s.id === id) ?? SKINS[0];
export const isUnlocked = (skin: Skin, save: SaveData): boolean => totals(save)[skin.need.kind] >= skin.need.count;
export const NEED_LABEL = { stars: 'stars', medals: 'medals', daily: 'daily wins' };
