import { describe, it, expect } from 'vitest';
import { buildSlotHistory, type SlotSetRow } from './history';

const row = (o: Partial<SlotSetRow> & Pick<SlotSetRow, 'sessionId' | 'sessionStartedAt' | 'setIndex' | 'reps'>): SlotSetRow => ({
  weight: 100,
  isWarmup: false,
  ...o,
});

describe('buildSlotHistory', () => {
  it('groups sets by session, oldest session first', () => {
    const rows: SlotSetRow[] = [
      row({ sessionId: 'b', sessionStartedAt: 200, setIndex: 1, reps: 9 }),
      row({ sessionId: 'a', sessionStartedAt: 100, setIndex: 1, reps: 8 }),
      row({ sessionId: 'a', sessionStartedAt: 100, setIndex: 2, reps: 8 }),
      row({ sessionId: 'b', sessionStartedAt: 200, setIndex: 2, reps: 9 }),
    ];
    expect(buildSlotHistory(rows)).toEqual([
      { weight: 100, reps: [8, 8] },
      { weight: 100, reps: [9, 9] },
    ]);
  });

  it('orders reps by setIndex regardless of row order', () => {
    const rows: SlotSetRow[] = [
      row({ sessionId: 'a', sessionStartedAt: 100, setIndex: 3, reps: 7 }),
      row({ sessionId: 'a', sessionStartedAt: 100, setIndex: 1, reps: 9 }),
      row({ sessionId: 'a', sessionStartedAt: 100, setIndex: 2, reps: 8 }),
    ];
    expect(buildSlotHistory(rows)).toEqual([{ weight: 100, reps: [9, 8, 7] }]);
  });

  it('excludes warmup sets and takes weight from the first working set', () => {
    const rows: SlotSetRow[] = [
      row({ sessionId: 'a', sessionStartedAt: 100, setIndex: 0, reps: 5, weight: 40, isWarmup: true }),
      row({ sessionId: 'a', sessionStartedAt: 100, setIndex: 1, reps: 10, weight: 100 }),
    ];
    expect(buildSlotHistory(rows)).toEqual([{ weight: 100, reps: [10] }]);
  });

  it('drops sessions that had only warmups', () => {
    const rows: SlotSetRow[] = [
      row({ sessionId: 'a', sessionStartedAt: 100, setIndex: 0, reps: 5, isWarmup: true }),
    ];
    expect(buildSlotHistory(rows)).toEqual([]);
  });
});
