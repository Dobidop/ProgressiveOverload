import { describe, it, expect } from 'vitest';
import { computeRampWarmups } from './warmup';

describe('computeRampWarmups', () => {
  it('computes 40/60/80% ramp rounded to the increment', () => {
    // 100kg, 2.5 increment: 40->40, 60->60, 80->80
    expect(computeRampWarmups(100, 2.5)).toEqual([
      { weight: 40, reps: 5 },
      { weight: 60, reps: 3 },
      { weight: 80, reps: 2 },
    ]);
  });

  it('rounds each ramp weight to the nearest increment', () => {
    // 95kg, 5 increment: 38->40, 57->55, 76->75
    expect(computeRampWarmups(95, 5)).toEqual([
      { weight: 40, reps: 5 },
      { weight: 55, reps: 3 },
      { weight: 75, reps: 2 },
    ]);
  });

  it('drops warmup sets that round to zero (very light working weight)', () => {
    // 5kg, 5 increment: 2->0 (drop), 3->5, 4->5
    expect(computeRampWarmups(5, 5)).toEqual([
      { weight: 5, reps: 3 },
      { weight: 5, reps: 2 },
    ]);
  });

  it('returns nothing for non-positive working weight', () => {
    expect(computeRampWarmups(0, 2.5)).toEqual([]);
  });
});
