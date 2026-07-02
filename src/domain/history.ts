/**
 * Pure transform: raw set-log rows for a single slot -> the engine's SessionResult[].
 *
 * Groups by session, drops warmups, orders sets by setIndex, and orders sessions
 * oldest -> newest (what suggestSession expects). A session's weight is taken from
 * its first working set (all working sets of a slot share a weight in this model).
 */
import type { SessionResult } from './progression';

export interface SlotSetRow {
  sessionId: string;
  sessionStartedAt: number; // epoch ms
  setIndex: number;
  weight: number;
  reps: number;
  isWarmup: boolean;
}

export function buildSlotHistory(rows: SlotSetRow[]): SessionResult[] {
  const bySession = new Map<
    string,
    { startedAt: number; sets: { setIndex: number; weight: number; reps: number }[] }
  >();

  for (const r of rows) {
    if (r.isWarmup) continue;
    let group = bySession.get(r.sessionId);
    if (!group) {
      group = { startedAt: r.sessionStartedAt, sets: [] };
      bySession.set(r.sessionId, group);
    }
    group.sets.push({ setIndex: r.setIndex, weight: r.weight, reps: r.reps });
  }

  return [...bySession.values()]
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((g): SessionResult => {
      const ordered = [...g.sets].sort((a, b) => a.setIndex - b.setIndex);
      return { weight: ordered[0]?.weight ?? 0, reps: ordered.map((s) => s.reps) };
    })
    .filter((sr) => sr.reps.length > 0);
}
