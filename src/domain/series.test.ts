import { describe, it, expect } from 'vitest';
import { buildExerciseSeries, metricValue, type ExerciseSetRow } from './series';

const row = (o: Partial<ExerciseSetRow> & Pick<ExerciseSetRow, 'sessionId' | 'sessionDate' | 'weight' | 'reps'>): ExerciseSetRow => ({
  isWarmup: false,
  ...o,
});

describe('buildExerciseSeries', () => {
  it('aggregates top weight, volume and total reps per session, oldest first', () => {
    const rows: ExerciseSetRow[] = [
      row({ sessionId: 'b', sessionDate: 200, weight: 105, reps: 6 }),
      row({ sessionId: 'a', sessionDate: 100, weight: 100, reps: 10 }),
      row({ sessionId: 'a', sessionDate: 100, weight: 100, reps: 9 }),
      row({ sessionId: 'b', sessionDate: 200, weight: 105, reps: 6 }),
    ];
    expect(buildExerciseSeries(rows)).toEqual([
      { date: 100, topWeight: 100, volume: 100 * 19, totalReps: 19 },
      { date: 200, topWeight: 105, volume: 105 * 12, totalReps: 12 },
    ]);
  });

  it('excludes warmups and uses the heaviest working set as topWeight', () => {
    const rows: ExerciseSetRow[] = [
      row({ sessionId: 'a', sessionDate: 100, weight: 40, reps: 5, isWarmup: true }),
      row({ sessionId: 'a', sessionDate: 100, weight: 90, reps: 8 }),
      row({ sessionId: 'a', sessionDate: 100, weight: 95, reps: 8 }),
    ];
    expect(buildExerciseSeries(rows)).toEqual([
      { date: 100, topWeight: 95, volume: 90 * 8 + 95 * 8, totalReps: 16 },
    ]);
  });

  it('returns an empty series when there are no working sets', () => {
    expect(buildExerciseSeries([])).toEqual([]);
  });
});

describe('metricValue', () => {
  const p = { date: 1, topWeight: 100, volume: 1900, totalReps: 19 };
  it('selects the right field', () => {
    expect(metricValue(p, 'weight')).toBe(100);
    expect(metricValue(p, 'volume')).toBe(1900);
    expect(metricValue(p, 'reps')).toBe(19);
  });
});
