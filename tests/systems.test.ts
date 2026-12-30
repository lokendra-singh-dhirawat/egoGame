import { describe, expect, it } from 'vitest';
import { freshSave, mergeResult, parseSave, totals } from '../src/systems/save';
import { scoreFor, starsFor } from '../src/systems/scoring';
import { isUnlocked, SKINS } from '../src/systems/skins';
import { makeView } from '../src/utils/view';

const plan = { par: 100, three: 150, two: 220, budget: 370, tight: 165 };
const result = { stars: 2, score: 1500, ink: 200, time: 20, attempts: 2 };

describe('saves', () => {
  it('survive missing, damaged and partial data', () => {
    for (const raw of [null, '', '{oops', '42', '{"version":9}']) expect(parseSave(raw)).toEqual(freshSave());
    const s = parseSave('{"version":1,"music":false,"results":{"classic":{"farm-1":{"stars":3}}}}');
    expect(s.music).toBe(false);
    expect(s.results.perfect).toEqual({});
    expect(totals(s).stars).toBe(3);
  });
  it('keep the best of each measure', () => {
    const { result: r, best } = mergeResult(result, { stars: 3, score: 1400, ink: 250, time: 9, attempts: 1 });
    expect(best).toBe(false);
    expect(r).toEqual({ stars: 3, score: 1500, ink: 200, time: 9, attempts: 3 });
  });
});

it('awards stars by ink used', () => expect([100, 150, 151, 221].map((i) => starsFor(i, plan))).toEqual([3, 3, 2, 1]));
it('scores less ink, less damage and less time more highly', () => {
  const base = scoreFor(200, plan, 0.2, 30);
  expect(scoreFor(100, plan, 0.2, 30)).toBeGreaterThan(base);
  expect(scoreFor(200, plan, 0, 30)).toBeGreaterThan(base);
  expect(scoreFor(200, plan, 0.2, 5)).toBeGreaterThan(base);
});
it('offers only outfits that can be earned', () => {
  expect(SKINS.filter((s) => isUnlocked(s, freshSave())).map((s) => s.id)).toEqual(['classic']);
  for (const s of SKINS) expect(s.need.count).toBeLessThanOrEqual({ stars: 120, medals: 80, daily: 366 }[s.need.kind]);
});
it('fits the playing field and its controls on any screen', () => {
  for (const [w, h] of [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024], [1024, 768], [1920, 1080], [2560, 1080], [600, 600]]) {
    const v = makeView(w, h);
    expect(v.w).toBeGreaterThanOrEqual(v.portrait ? 899.9 : 1179.9);
    expect(v.h).toBeGreaterThanOrEqual(v.portrait ? 1179.9 : 799.9);
  }
});
