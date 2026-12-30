import { distToPath, distToPoly, resample, type Pt } from '../utils/geometry';
import type { Level } from '../levels/types';
import { ANCHOR_GAP, INK_WIDTH, MATERIALS } from './constants';

/**
 * Says, for each stroke, whether it is glued in place. A stroke holds if it touches a
 * sticky surface, or another stroke that holds. The rest fall when the level starts.
 */
export function findAnchored(level: Level, strokes: Pt[][]): boolean[] {
  const sticky = level.solids.filter((s) => MATERIALS[s.mat].sticky);
  const samples = strokes.map((s) => resample(s, 4));
  const held = samples.map((pts) => pts.some((p) => sticky.some((s) => s.parts.some((poly) => distToPoly(p, poly) <= ANCHOR_GAP))));
  for (let changed = true; changed;) {
    changed = false;
    strokes.forEach((_, i) => {
      if (held[i]) return;
      if (strokes.some((other, j) => held[j] && samples[i].some((p) => distToPath(p, other) <= INK_WIDTH))) {
        held[i] = true;
        changed = true;
      }
    });
  }
  return held;
}
