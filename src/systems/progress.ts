import { LEVELS } from '../levels';
import type { Level } from '../levels/types';
import { save, type Mode } from './save';

export type ListMode = Exclude<Mode, 'daily'>;

export const MODE_INFO: Record<ListMode, { name: string; blurb: string }> = {
  classic: { name: 'Classic', blurb: 'Roll the egg home. Find the gems and be quick for more stars.' },
  challenge: { name: 'Challenge', blurb: 'Very little ink, and only three eggs.' },
  perfect: { name: 'Perfect Save', blurb: 'One crack and it is back to the start.' },
};

/** While developing, http://localhost:5173/?all opens every level. The published game has no such door. */
const ALL_OPEN = import.meta.env.DEV && globalThis.location?.search === '?all';

/** Classic opens level by level; the other modes open once a level is beaten in Classic. */
export function isOpen(mode: ListMode, level: Level): boolean {
  if (ALL_OPEN) return true;
  const i = LEVELS.indexOf(level), beaten = save.results.classic;
  return mode === 'classic' ? i === 0 || !!beaten[LEVELS[i - 1].id] || !!beaten[level.id] : !!beaten[level.id];
}
