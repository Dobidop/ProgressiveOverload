import { describe, it, expect } from 'vitest';
import {
  buildExerciseSeries,
  buildProgramSeries,
  estimate1RM,
  metricValue,
  programMetricValue,
  type ExerciseSetRow,
} from './series';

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
      // best e1rm session a: 100*(1+10/30)=133.3; session b: 105*1.2=126
      { date: 100, topWeight: 100, volume: 100 * 19, totalReps: 19, e1rm: 133.3 },
      { date: 200, topWeight: 105, volume: 105 * 12, totalReps: 12, e1rm: 126 },
    ]);
  });

  it('excludes warmups and uses the heaviest working set as topWeight', () => {
    const rows: ExerciseSetRow[] = [
      row({ sessionId: 'a', sessionDate: 100, weight: 40, reps: 5, isWarmup: true }),
      row({ sessionId: 'a', sessionDate: 100, weight: 90, reps: 8 }),
      row({ sessionId: 'a', sessionDate: 100, weight: 95, reps: 8 }),
    ];
    expect(buildExerciseSeries(rows)).toEqual([
      // best e1rm: 95*(1+8/30)=120.3
      { date: 100, topWeight: 95, volume: 90 * 8 + 95 * 8, totalReps: 16, e1rm: 120.3 },
    ]);
  });

  it('returns an empty series when there are no working sets', () => {
    expect(buildExerciseSeries([])).toEqual([]);
  });
});

describe('metricValue', () => {
  const p = { date: 1, topWeight: 100, volume: 1900, totalReps: 19, e1rm: 133.3 };
  it('selects the right field', () => {
    expect(metricValue(p, 'weight')).toBe(100);
    expect(metricValue(p, 'volume')).toBe(1900);
    expect(metricValue(p, 'reps')).toBe(19);
    expect(metricValue(p, 'e1rm')).toBe(133.3);
  });
});

describe('estimate1RM (Epley)', () => {
  it('is exact at 1 rep and estimates above', () => {
    expect(estimate1RM(100, 1)).toBe(100);
    expect(estimate1RM(100, 10)).toBeCloseTo(133.333, 2);
    expect(estimate1RM(60, 0)).toBe(0);
  });
});

describe('buildProgramSeries', () => {
  it('aggregates volume, reps and set count across all exercises per session', () => {
    const rows: ExerciseSetRow[] = [
      // session a: squat 100x5 + bench 60x8
      row({ sessionId: 'a', sessionDate: 100, weight: 100, reps: 5 }),
      row({ sessionId: 'a', sessionDate: 100, weight: 60, reps: 8 }),
      // session b (later): squat 105x5
      row({ sessionId: 'b', sessionDate: 200, weight: 105, reps: 5 }),
      // a warmup that must not count
      row({ sessionId: 'b', sessionDate: 200, weight: 40, reps: 5, isWarmup: true }),
    ];
    expect(buildProgramSeries(rows)).toEqual([
      { date: 100, volume: 100 * 5 + 60 * 8, totalReps: 13, setCount: 2 },
      { date: 200, volume: 105 * 5, totalReps: 5, setCount: 1 },
    ]);
  });
});

describe('programMetricValue', () => {
  const p = { date: 1, volume: 980, totalReps: 13, setCount: 2 };
  it('selects the right field', () => {
    expect(programMetricValue(p, 'volume')).toBe(980);
    expect(programMetricValue(p, 'reps')).toBe(13);
    expect(programMetricValue(p, 'sets')).toBe(2);
  });
});
