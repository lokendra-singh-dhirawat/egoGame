import type { InkPlan } from '../levels';

export function starsFor(ink: number, plan: InkPlan): 1 | 2 | 3 {
  return ink <= plan.three ? 3 : ink <= plan.two ? 2 : 1;
}

/** Up to 3,000 points: finishing, saving ink, a clean shell and a quick mind. */
export function scoreFor(ink: number, plan: InkPlan, damage: number, seconds: number): number {
  const thrift = Math.max(0, 1 - ink / plan.budget);
  return 1000 + Math.round(1000 * thrift) + Math.round(damage === 0 ? 700 : 400 * (1 - damage)) + Math.max(0, 300 - Math.round(seconds) * 5);
}
