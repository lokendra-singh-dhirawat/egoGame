import { LEVELS } from '../levels';
import type { Level } from '../levels/types';
import { save, type Mode } from './save';

export type ListMode = Exclude<Mode, 'daily'>;

export const MODE_INFO: Record<ListMode, { name: string; blurb: string }> = {
  classic: { name: 'Classic', blurb: 'Guide the egg home. Use less ink for more stars.' },
  challenge: { name: 'Challenge', blurb: 'Very little ink, and only three tries.' },
  perfect: { name: 'Perfect Save', blurb: 'One crack and it is over.' },
};

/** Classic opens level by level; the other modes open once a level is beaten in Classic. */
export function isOpen(mode: ListMode, level: Level): boolean {
  const i = LEVELS.indexOf(level), beaten = save.results.classic;
  return mode === 'classic' ? i === 0 || !!beaten[LEVELS[i - 1].id] || !!beaten[level.id] : !!beaten[level.id];
}
