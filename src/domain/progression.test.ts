import { describe, it, expect } from 'vitest';
import {
  suggestSession,
  countTrailingStalls,
  currentWeightBlock,
  roundToIncrement,
  type ProgressionConfig,
  type SessionResult,
} from './progression';

/** A slot matching the design-doc worked example: 3 sets, climb 6 -> 10, +5 weight. */
const cfg = (overrides: Partial<ProgressionConfig> = {}): ProgressionConfig => ({
  sets: 3,
  floorReps: 6,
  maxReps: 10,
  weightIncrement: 5,
  startingWeight: 40,
  deloadAfterStalls: 3,
  deloadPercent: 10,
  ...overrides,
});

const at = (weight: number, reps: number[]): SessionResult => ({ weight, reps });

describe('roundToIncrement', () => {
  it('rounds to the nearest multiple', () => {
    expect(roundToIncrement(90, 5)).toBe(90);
    expect(roundToIncrement(94.5, 2.5)).toBe(95);
    expect(roundToIncrement(91, 5)).toBe(90);
  });
  it('is a no-op for non-positive increments', () => {
    expect(roundToIncrement(93.7, 0)).toBe(93.7);
  });
});

describe('first session', () => {
  it('seeds startingWeight at the floor across all sets', () => {
    expect(suggestSession(cfg(), [])).toEqual({
      weight: 40,
      targets: [6, 6, 6],
      reason: 'first-session',
    });
  });
});

describe('rep-progression ladder (lowest set, rightmost tie)', () => {
  // Reproduces the design-doc §4 worked example exactly, maxReps = 10.
  const ladder: Array<[number[], number[]]> = [
    [[8, 8, 8], [8, 8, 9]],
    [[8, 8, 9], [8, 9, 9]],
    [[8, 9, 9], [9, 9, 9]],
    [[9, 9, 9], [9, 9, 10]],
    [[9, 9, 10], [9, 10, 10]],
    [[9, 10, 10], [10, 10, 10]],
  ];

  it.each(ladder)('%j -> %j', (last, expected) => {
    const s = suggestSession(cfg(), [at(100, last)]);
    expect(s.weight).toBe(100);
    expect(s.targets).toEqual(expected);
    expect(s.reason).toBe('rep-progression');
  });

  it('caps a bumped set at maxReps', () => {
    const s = suggestSession(cfg({ maxReps: 10 }), [at(100, [10, 10, 9])]);
    expect(s.targets).toEqual([10, 10, 10]);
  });
});

describe('weight increase', () => {
  it('adds the increment and resets to the floor when all sets hit max', () => {
    const s = suggestSession(cfg(), [at(100, [10, 10, 10])]);
    expect(s).toEqual({ weight: 105, targets: [6, 6, 6], reason: 'weight-increase' });
  });

  it('does not trigger if any set is below max', () => {
    const s = suggestSession(cfg(), [at(100, [10, 10, 9])]);
    expect(s.reason).toBe('rep-progression');
    expect(s.weight).toBe(100);
  });

  it('does not trigger from a partial session with fewer sets than configured', () => {
    // Only one set was logged (at max) — must NOT jump the weight off incomplete data.
    const s = suggestSession(cfg({ sets: 3, maxReps: 10 }), [at(100, [10])]);
    expect(s.reason).toBe('rep-progression');
    expect(s.weight).toBe(100);
  });
});

describe('failure is self-correcting', () => {
  it('climbs from the actual result, not the previous suggestion', () => {
    // Was suggested 9-9-10 but only managed 9-9-8.
    const s = suggestSession(cfg(), [at(100, [9, 9, 8])]);
    // Lowest set (8, rightmost) gets the bump.
    expect(s.targets).toEqual([9, 9, 9]);
    expect(s.weight).toBe(100);
    expect(s.reason).toBe('rep-progression');
  });
});

describe('stall counting', () => {
  it('counts only the current-weight block', () => {
    const history = [
      at(95, [10, 10, 10]), // different (older) weight — ignored
      at(100, [8, 8, 8]),
      at(100, [8, 8, 8]), // stall (no improvement)
      at(100, [8, 8, 8]), // stall
    ];
    expect(currentWeightBlock(history).length).toBe(3);
    expect(countTrailingStalls(history)).toBe(2);
  });

  it('resets the streak when a session improves', () => {
    const history = [
      at(100, [8, 8, 8]),
      at(100, [8, 8, 8]), // stall
      at(100, [8, 8, 9]), // improvement — breaks the streak
    ];
    expect(countTrailingStalls(history)).toBe(0);
  });

  it('a fresh weight starts at zero stalls', () => {
    expect(countTrailingStalls([at(100, [6, 6, 6])])).toBe(0);
  });
});

describe('deload', () => {
  it('backs off by deloadPercent (rounded) after enough stalls', () => {
    const history = [
      at(100, [8, 8, 8]),
      at(100, [8, 8, 8]), // stall 1
      at(100, [8, 8, 8]), // stall 2
      at(100, [8, 8, 8]), // stall 3 -> triggers deload
    ];
    const s = suggestSession(cfg(), history);
    // 100 * 0.9 = 90, already a multiple of 5.
    expect(s).toEqual({ weight: 90, targets: [6, 6, 6], reason: 'deload' });
  });

  it('rounds the deloaded weight to the increment', () => {
    const history = [
      at(95, [8, 8, 8]),
      at(95, [8, 8, 8]),
      at(95, [8, 8, 8]),
      at(95, [8, 8, 8]),
    ];
    // 95 * 0.9 = 85.5 -> nearest 5 = 85.
    const s = suggestSession(cfg(), history);
    expect(s.reason).toBe('deload');
    expect(s.weight).toBe(85);
  });

  it('does not deload before the threshold is reached', () => {
    const history = [
      at(100, [8, 8, 8]),
      at(100, [8, 8, 8]), // stall 1
      at(100, [8, 8, 8]), // stall 2 (threshold is 3)
    ];
    const s = suggestSession(cfg(), history);
    expect(s.reason).toBe('rep-progression');
  });
});

describe('full end-to-end climb', () => {
  it('progresses 6-6-6 up to a weight jump by feeding suggestions back as actuals', () => {
    const c = cfg({ floorReps: 6, maxReps: 8, startingWeight: 50, weightIncrement: 5 });
    const history: SessionResult[] = [];
    let last = suggestSession(c, history); // first-session: 50 @ 6-6-6
    expect(last).toEqual({ weight: 50, targets: [6, 6, 6], reason: 'first-session' });

    // Simulate the lifter hitting every suggested target exactly, until a weight jump.
    const reasons: string[] = [];
    for (let i = 0; i < 12; i++) {
      history.push(at(last.weight, last.targets));
      last = suggestSession(c, history);
      reasons.push(last.reason);
      if (last.reason === 'weight-increase') break;
    }

    expect(last.reason).toBe('weight-increase');
    expect(last.weight).toBe(55);
    expect(last.targets).toEqual([6, 6, 6]);
  });
});
