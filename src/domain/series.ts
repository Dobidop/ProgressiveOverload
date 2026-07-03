/**
 * Pure transform: a single exercise's completed-session set-logs -> per-session
 * metric points for the graphs. Warmups excluded; points ordered oldest -> newest.
 */
export interface ExerciseSetRow {
  sessionId: string;
  sessionDate: number; // epoch ms
  weight: number;
  reps: number;
  isWarmup: boolean;
}

export interface SeriesPoint {
  date: number;
  /** Heaviest working-set weight in the session. */
  topWeight: number;
  /** Sum of weight × reps across working sets. */
  volume: number;
  /** Sum of working-set reps. */
  totalReps: number;
}

export type Metric = 'weight' | 'volume' | 'reps';

export function metricValue(p: SeriesPoint, metric: Metric): number {
  switch (metric) {
    case 'weight':
      return p.topWeight;
    case 'volume':
      return p.volume;
    case 'reps':
      return p.totalReps;
  }
}

// --- Program-level series (aggregated across all exercises per session) ----

export interface ProgramPoint {
  date: number;
  /** Σ weight × reps across all working sets in the session. */
  volume: number;
  /** Σ working-set reps in the session. */
  totalReps: number;
  /** Number of working sets in the session. */
  setCount: number;
}

export type ProgramMetric = 'volume' | 'reps' | 'sets';

export function programMetricValue(p: ProgramPoint, metric: ProgramMetric): number {
  switch (metric) {
    case 'volume':
      return p.volume;
    case 'reps':
      return p.totalReps;
    case 'sets':
      return p.setCount;
  }
}

export function buildProgramSeries(rows: ExerciseSetRow[]): ProgramPoint[] {
  const bySession = new Map<
    string,
    { date: number; volume: number; reps: number; sets: number }
  >();

  for (const r of rows) {
    if (r.isWarmup) continue;
    let g = bySession.get(r.sessionId);
    if (!g) {
      g = { date: r.sessionDate, volume: 0, reps: 0, sets: 0 };
      bySession.set(r.sessionId, g);
    }
    g.volume += r.weight * r.reps;
    g.reps += r.reps;
    g.sets += 1;
  }

  return [...bySession.values()]
    .sort((a, b) => a.date - b.date)
    .map((g) => ({ date: g.date, volume: g.volume, totalReps: g.reps, setCount: g.sets }));
}

export function buildExerciseSeries(rows: ExerciseSetRow[]): SeriesPoint[] {
  const bySession = new Map<
    string,
    { date: number; top: number; volume: number; reps: number }
  >();

  for (const r of rows) {
    if (r.isWarmup) continue;
    let g = bySession.get(r.sessionId);
    if (!g) {
      g = { date: r.sessionDate, top: 0, volume: 0, reps: 0 };
      bySession.set(r.sessionId, g);
    }
    g.top = Math.max(g.top, r.weight);
    g.volume += r.weight * r.reps;
    g.reps += r.reps;
  }

  return [...bySession.values()]
    .sort((a, b) => a.date - b.date)
    .map((g) => ({ date: g.date, topWeight: g.top, volume: g.volume, totalReps: g.reps }));
}
