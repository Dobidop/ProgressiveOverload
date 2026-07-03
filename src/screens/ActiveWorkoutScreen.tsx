import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';
import { DockedRestTimers } from '../components/DockedRestTimers';
import { useRestTimers } from '../timers/RestTimerContext';
import {
  cancelSession,
  completeSession,
  getLoggedSetsForSession,
  getSessionSlotGroups,
  getSlotHistory,
  logSet,
  type SlotWithExercise,
} from '../db/queries';
import {
  suggestSession,
  type ProgressionConfig,
  type SessionResult,
  type Suggestion,
} from '../domain/progression';
import { computeRampWarmups } from '../domain/warmup';
import { exrxSearchUrl } from '../data/exerciseBank';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ActiveWorkout'>;

interface SetInput {
  weight: string;
  reps: string;
  logged: boolean;
  isWarmup: boolean;
}

interface SlotView {
  slot: SlotWithExercise;
  suggestion: Suggestion;
  prev?: SessionResult;
  inputs: SetInput[];
  /** Set on the first slot of an appended "every session" day, for a section header. */
  groupLabel?: string;
}

function toConfig(slot: SlotWithExercise): ProgressionConfig {
  return {
    sets: slot.sets,
    floorReps: slot.floorReps,
    maxReps: slot.maxReps,
    weightIncrement: slot.weightIncrement,
    startingWeight: slot.startingWeight ?? 0,
    deloadAfterStalls: slot.deloadAfterStalls,
    deloadPercent: slot.deloadPercent,
  };
}

function reasonBanner(s: Suggestion): { text: string; tone: 'up' | 'down' | 'info' } | null {
  switch (s.reason) {
    case 'weight-increase':
      return { text: `⬆ Weight up to ${s.weight} — reset reps`, tone: 'up' };
    case 'deload':
      return { text: `⬇ Deload to ${s.weight} — back off & climb`, tone: 'down' };
    case 'first-session':
      return { text: 'First session — establish your baseline', tone: 'info' };
    default:
      return null;
  }
}

export function ActiveWorkoutScreen({ route, navigation }: Props) {
  const { sessionId, programId, templateId } = route.params;
  const insets = useSafeAreaInsets();
  const { start: startRest, clearAll: clearRestTimers } = useRestTimers();
  const [loading, setLoading] = useState(true);
  const [views, setViews] = useState<SlotView[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const groups = await getSessionSlotGroups(programId, templateId);
      const built: SlotView[] = [];
      for (const group of groups) {
        for (let i = 0; i < group.slots.length; i++) {
          const slot = group.slots[i];
          const history = await getSlotHistory(slot.id);
          const suggestion = suggestSession(toConfig(slot), history);
          const warmupInputs: SetInput[] =
            slot.warmupScheme === 'ramp'
              ? computeRampWarmups(suggestion.weight, slot.weightIncrement).map((w) => ({
                  weight: String(w.weight),
                  reps: String(w.reps),
                  logged: false,
                  isWarmup: true,
                }))
              : [];
          const workingInputs: SetInput[] = Array.from({ length: slot.sets }, (_, si) => ({
            weight: String(suggestion.weight),
            reps: String(suggestion.targets[si] ?? suggestion.targets[0] ?? ''),
            logged: false,
            isWarmup: false,
          }));
          const inputs: SetInput[] = [...warmupInputs, ...workingInputs];
          built.push({
            slot,
            suggestion,
            prev: history[history.length - 1],
            inputs,
            // Header before the first slot of each appended every-session day.
            groupLabel: group.alwaysInclude && i === 0 ? group.templateName : undefined,
          });
        }
      }

      // Resume: restore any sets already logged in this session.
      const logged = await getLoggedSetsForSession(sessionId);
      if (logged.length > 0) {
        const bySlot = new Map<string, Map<number, (typeof logged)[number]>>();
        for (const r of logged) {
          if (!r.exerciseSlotId) continue;
          const m = bySlot.get(r.exerciseSlotId) ?? new Map();
          m.set(r.setIndex, r);
          bySlot.set(r.exerciseSlotId, m);
        }
        for (const view of built) {
          const m = bySlot.get(view.slot.id);
          if (!m) continue;
          view.inputs = view.inputs.map((inp, i) => {
            const r = m.get(i + 1);
            return r
              ? { weight: String(r.weight), reps: String(r.reps), logged: true, isWarmup: r.isWarmup }
              : inp;
          });
        }
      }

      if (!cancelled) {
        setViews(built);
        // Open the first exercise that still has unlogged sets.
        const firstIncomplete = built.findIndex((v) => !v.inputs.every((i) => i.logged));
        setActiveIndex(firstIncomplete === -1 ? 0 : firstIncomplete);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [programId, templateId]);

  const editInput = useCallback(
    (slotIdx: number, setIdx: number, field: 'weight' | 'reps', value: string) => {
      setViews((prev) =>
        prev.map((v, i) =>
          i !== slotIdx
            ? v
            : {
                ...v,
                inputs: v.inputs.map((inp, j) =>
                  j !== setIdx ? inp : { ...inp, [field]: value },
                ),
              },
        ),
      );
    },
    [],
  );

  const logSetAt = useCallback(
    async (slotIdx: number, setIdx: number) => {
      const v = views[slotIdx];
      // Enforce in-order logging: only the first not-yet-logged set is loggable.
      const nextIdx = v.inputs.findIndex((i) => !i.logged);
      if (setIdx !== nextIdx) return;
      const inp = v.inputs[setIdx];
      const weight = parseFloat(inp.weight);
      const reps = parseInt(inp.reps, 10);
      if (Number.isNaN(weight) || Number.isNaN(reps)) return;

      await logSet({
        sessionId,
        exerciseSlotId: v.slot.id,
        exerciseId: v.slot.exerciseId,
        setIndex: setIdx + 1,
        weight,
        reps,
        isWarmup: inp.isWarmup,
        restDuration: inp.isWarmup ? undefined : v.slot.restSeconds,
      });

      setViews((prev) =>
        prev.map((vv, i) =>
          i !== slotIdx
            ? vv
            : {
                ...vv,
                inputs: vv.inputs.map((x, j) => (j !== setIdx ? x : { ...x, logged: true })),
              },
        ),
      );

      // Rest timer starts after a working set, except the last one (no next set).
      // Warmups never start a rest. Concurrent timers form a superset.
      const lastWorkingIdx = v.inputs.reduce((acc, x, idx) => (x.isWarmup ? acc : idx), -1);
      if (!inp.isWarmup && setIdx !== lastWorkingIdx) {
        startRest(v.slot.id, v.slot.exerciseName, v.slot.restSeconds);
      }
    },
    [views, sessionId, startRest],
  );

  const finish = useCallback(async () => {
    clearRestTimers();
    await completeSession(sessionId);
    navigation.goBack();
  }, [sessionId, navigation, clearRestTimers]);

  const openExrx = useCallback((slot: SlotWithExercise) => {
    void Linking.openURL(slot.exrxUrl ?? exrxSearchUrl(slot.exerciseName));
  }, []);

  const confirmCancel = useCallback(() => {
    Alert.alert(
      'Discard workout?',
      'This deletes everything logged in this session. You can also just go back to keep it in progress and resume later.',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: async () => {
            clearRestTimers();
            await cancelSession(sessionId);
            navigation.goBack();
          },
        },
      ],
    );
  }, [sessionId, navigation, clearRestTimers]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable hitSlop={8} onPress={confirmCancel}>
          <Text style={styles.cancelHeader}>Cancel</Text>
        </Pressable>
      ),
    });
  }, [navigation, confirmCancel]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.list}>
        {views.map((v, slotIdx) => {
          const expanded = slotIdx === activeIndex;
          const done = v.inputs.every((i) => i.logged);
          return (
            <Fragment key={v.slot.id}>
              {v.groupLabel && (
                <Text style={styles.groupHeader}>{v.groupLabel} · every session</Text>
              )}
              <View style={[styles.card, expanded && styles.cardActive]}>
                <Pressable
                  style={styles.cardHeader}
                  onPress={() => setActiveIndex(expanded ? -1 : slotIdx)}
                >
                <Text style={styles.exName}>
                  {done ? '✓ ' : ''}
                  {slotIdx + 1}. {v.slot.exerciseName}
                </Text>
                <Text style={styles.chevron}>{expanded ? '▾' : '▸'}</Text>
              </Pressable>

              {expanded && (
                <View style={styles.body}>
                  {reasonBanner(v.suggestion) && (
                    <Text
                      style={[
                        styles.banner,
                        reasonBanner(v.suggestion)!.tone === 'up' && styles.bannerUp,
                        reasonBanner(v.suggestion)!.tone === 'down' && styles.bannerDown,
                      ]}
                    >
                      {reasonBanner(v.suggestion)!.text}
                    </Text>
                  )}
                  <View style={styles.metaRow}>
                    <Text style={styles.meta}>
                      Target {v.slot.floorReps}–{v.slot.maxReps} reps · rest {v.slot.restSeconds}s
                    </Text>
                    <Pressable hitSlop={8} onPress={() => openExrx(v.slot)}>
                      <Text style={styles.exrxLink}>exrx ↗</Text>
                    </Pressable>
                  </View>

                  <View style={styles.rowHead}>
                    <Text style={[styles.col, styles.colSet]}>Set</Text>
                    <Text style={[styles.col, styles.colPrev]}>Prev</Text>
                    <Text style={[styles.col, styles.colInput]}>Weight</Text>
                    <Text style={[styles.col, styles.colInput]}>Reps</Text>
                    <Text style={[styles.col, styles.colCheck]} />
                  </View>

                  {v.inputs.map((inp, setIdx) => {
                    const nextIdx = v.inputs.findIndex((i) => !i.logged);
                    const isNext = setIdx === nextIdx;
                    const locked = !inp.logged && !isNext; // future set, not yet reachable
                    // Working-set ordinal (warmups don't count) for numbering + Prev alignment.
                    const workingIndex = v.inputs.slice(0, setIdx).filter((x) => !x.isWarmup).length;
                    return (
                      <View key={setIdx} style={[styles.row, isNext && styles.rowActive]}>
                        <Text style={[styles.col, styles.colSet, inp.isWarmup && styles.muted]}>
                          {inp.isWarmup ? 'W' : workingIndex + 1}
                        </Text>
                        <Text style={[styles.col, styles.colPrev, styles.muted]}>
                          {inp.isWarmup ? '–' : (v.prev?.reps[workingIndex] ?? '–')}
                        </Text>
                        <TextInput
                          style={[styles.col, styles.colInput, styles.input, inp.logged && styles.inputLogged]}
                          value={inp.weight}
                          onChangeText={(t) => editInput(slotIdx, setIdx, 'weight', t)}
                          keyboardType="numeric"
                          editable={!inp.logged}
                        />
                        <TextInput
                          style={[styles.col, styles.colInput, styles.input, inp.logged && styles.inputLogged]}
                          value={inp.reps}
                          onChangeText={(t) => editInput(slotIdx, setIdx, 'reps', t)}
                          keyboardType="numeric"
                          editable={!inp.logged}
                        />
                        <Pressable
                          disabled={locked}
                          style={[styles.colCheck, styles.check]}
                          onPress={() => logSetAt(slotIdx, setIdx)}
                        >
                          <Text
                            style={
                              inp.logged
                                ? styles.checkTextDone
                                : locked
                                  ? styles.checkTextLocked
                                  : styles.checkText
                            }
                          >
                            {inp.logged ? '✓' : '○'}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}
              </View>
            </Fragment>
          );
        })}
      </ScrollView>

      <DockedRestTimers />

      <Pressable
        style={[styles.finishBtn, { marginBottom: spacing.md + insets.bottom }]}
        onPress={finish}
      >
        <Text style={styles.finishText}>FINISH WORKOUT</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  list: { padding: spacing.md, gap: spacing.sm },
  groupHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardActive: { borderColor: colors.accentMuted },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  exName: { fontSize: 16, fontWeight: '700', color: colors.text, flex: 1 },
  chevron: { fontSize: 16, color: colors.textMuted },
  body: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.xs },
  banner: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    paddingVertical: spacing.xs,
  },
  bannerUp: { color: '#1B7F3B' },
  bannerDown: { color: colors.accent },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  meta: { fontSize: 12, color: colors.textMuted, flex: 1 },
  exrxLink: { fontSize: 13, color: colors.accent, fontWeight: '600' },
  rowHead: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 8,
  },
  rowActive: { backgroundColor: '#FBEDEB' },
  col: { fontSize: 14, color: colors.text },
  colSet: { width: 34 },
  colPrev: { width: 44, textAlign: 'center' },
  colInput: { flex: 1, marginHorizontal: spacing.xs },
  colCheck: { width: 44, alignItems: 'center' },
  muted: { color: colors.textMuted },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.bg,
    textAlign: 'center',
  },
  inputLogged: { backgroundColor: colors.card, color: colors.textMuted },
  check: {
    height: 34,
    justifyContent: 'center',
    borderRadius: 8,
  },
  checkText: { fontSize: 22, color: colors.accent },
  checkTextDone: { fontSize: 22, color: '#1B7F3B', fontWeight: '800' },
  checkTextLocked: { fontSize: 22, color: colors.border },
  finishBtn: {
    backgroundColor: colors.accent,
    padding: spacing.md,
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: 10,
  },
  finishText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  cancelHeader: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
