/**
 * Progression engine — pure, deterministic, no I/O.
 *
 * Implements the double-progression state machine from docs/design.md §4.
 * Given a slot's config and its performance history, it suggests the weight and
 * per-set rep targets for the next session.
 *
 * Key property: suggestions derive from what was ACTUALLY done last time, never
 * from what was previously suggested. Underperformance is therefore self-correcting
 * and needs no special "failure" path — repeated failure only feeds the stall
 * counter, which triggers a deload.
 */

export interface ProgressionConfig {
  /** Number of working sets, e.g. 3 (or 2 for "16x2" leg raises). */
  sets: number;
  /** Bottom of the range / reset target after a weight jump, e.g. 6 or 8. */
  floorReps: number;
  /** Top of the range. All sets reaching this triggers a weight increase, e.g. 10 or 12. */
  maxReps: number;
  /** Weight added on a weight-increase, e.g. 2.5 or 5. */
  weightIncrement: number;
  /** Seed weight for the very first session. */
  startingWeight: number;
  /** Consecutive stalls at the current weight before a deload. Default 3. */
  deloadAfterStalls: number;
  /** Percentage backed off on a deload. Default 10. */
  deloadPercent: number;
}

/** One past session's working-set result for a single slot (warmups excluded). */
export interface SessionResult {
  weight: number;
  /** Reps per working set; length should equal the slot's `sets`. */
  reps: number[];
}

export type SuggestionReason =
  | 'first-session'
  | 'rep-progression'
  | 'weight-increase'
  | 'deload';

export interface Suggestion {
  weight: number;
  /** Suggested reps per set; length equals `cfg.sets`. */
  targets: number[];
  reason: SuggestionReason;
}

/** Round to the nearest multiple of `increment` (e.g. deloaded weight to a usable plate). */
export function roundToIncrement(value: number, increment: number): number {
  if (increment <= 0) return value;
  return Math.round(value / increment) * increment;
}

function totalReps(r: SessionResult): number {
  return r.reps.reduce((sum, n) => sum + n, 0);
}

/**
 * The trailing block of consecutive most-recent sessions performed at the current
 * (latest) weight — i.e. everything since the last weight change. Oldest-first.
 * `history` must be ordered oldest -> newest.
 */
export function currentWeightBlock(history: SessionResult[]): SessionResult[] {
  if (history.length === 0) return [];
  const currentWeight = history[history.length - 1].weight;
  const block: SessionResult[] = [];
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].weight === currentWeight) block.unshift(history[i]);
    else break;
  }
  return block;
}

/**
 * Number of consecutive most-recent sessions at the current weight that failed to
 * beat the previous session's total reps. The first session at a new weight has
 * nothing to compare against, so a fresh weight always starts at 0 stalls.
 */
export function countTrailingStalls(history: SessionResult[]): number {
  const block = currentWeightBlock(history);
  let stalls = 0;
  for (let i = block.length - 1; i >= 1; i--) {
    if (totalReps(block[i]) <= totalReps(block[i - 1])) stalls++;
    else break;
  }
  return stalls;
}

/**
 * Suggest the next session's weight and per-set rep targets for one slot.
 *
 * @param cfg     the slot's progression config
 * @param history past working-set results for this slot, ordered oldest -> newest
 */
export function suggestSession(cfg: ProgressionConfig, history: SessionResult[]): Suggestion {
  const fill = (v: number): number[] => Array<number>(cfg.sets).fill(v);

  // No history yet — seed from the starting weight at the range floor.
  if (history.length === 0) {
    return { weight: cfg.startingWeight, targets: fill(cfg.floorReps), reason: 'first-session' };
  }

  const last = history[history.length - 1];
  const W = last.weight;

  // Weight-up: every configured set reached the top of the range. We require all
  // `sets` to be present so a partial/incomplete session (e.g. a single logged set
  // at max) can't trigger a spurious weight jump.
  if (last.reps.length >= cfg.sets && last.reps.every((r) => r >= cfg.maxReps)) {
    return { weight: W + cfg.weightIncrement, targets: fill(cfg.floorReps), reason: 'weight-increase' };
  }

  // Deload: too many consecutive stalls at the current weight.
  if (countTrailingStalls(history) >= cfg.deloadAfterStalls) {
    const deloaded = roundToIncrement(W * (1 - cfg.deloadPercent / 100), cfg.weightIncrement);
    return { weight: deloaded, targets: fill(cfg.floorReps), reason: 'deload' };
  }

  // Rep progression: bump the lowest set by 1, breaking ties by rightmost, capped at max.
  const targets = [...last.reps];
  const min = Math.min(...targets);
  const idx = targets.lastIndexOf(min);
  targets[idx] = Math.min(min + 1, cfg.maxReps);
  return { weight: W, targets, reason: 'rep-progression' };
}
