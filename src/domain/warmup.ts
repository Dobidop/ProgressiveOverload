/**
 * Ramp warmup computation (design.md §5). Warmups are always relative to today's
 * working weight, so they're computed on the fly rather than stored.
 */
import { roundToIncrement } from './progression';

export interface WarmupSet {
  weight: number;
  reps: number;
}

/** Default ramp: 40%×5, 60%×3, 80%×2 of the working weight. */
const RAMP: { pct: number; reps: number }[] = [
  { pct: 0.4, reps: 5 },
  { pct: 0.6, reps: 3 },
  { pct: 0.8, reps: 2 },
];

export function computeRampWarmups(workingWeight: number, increment: number): WarmupSet[] {
  if (workingWeight <= 0) return [];
  return RAMP.map((r) => ({
    weight: roundToIncrement(workingWeight * r.pct, increment),
    reps: r.reps,
  })).filter((w) => w.weight > 0);
}
