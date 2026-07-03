import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing } from '../theme';
import { Segmented } from '../components/form';
import { LineChart } from '../components/LineChart';
import {
  getExerciseSeries,
  getProgramSeries,
  listExercisesWithHistory,
  listProgramsWithHistory,
} from '../db/queries';
import type { Exercise, Program } from '../db/schema';
import {
  metricValue,
  programMetricValue,
  type Metric,
  type ProgramMetric,
  type ProgramPoint,
  type SeriesPoint,
} from '../domain/series';
import { useUnits } from '../settings/SettingsContext';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

type Mode = 'exercise' | 'program';
const MODE_OPTIONS: { label: string; value: Mode }[] = [
  { label: 'By exercise', value: 'exercise' },
  { label: 'By program', value: 'program' },
];
const EX_METRICS: { label: string; value: Metric }[] = [
  { label: 'Weight', value: 'weight' },
  { label: '1RM', value: 'e1rm' },
  { label: 'Volume', value: 'volume' },
  { label: 'Reps', value: 'reps' },
];
const PROG_METRICS: { label: string; value: ProgramMetric }[] = [
  { label: 'Volume', value: 'volume' },
  { label: 'Reps', value: 'reps' },
  { label: 'Sets', value: 'sets' },
];

function fmtExercise(metric: Metric, v: number, unit: string): string {
  if (metric === 'weight' || metric === 'e1rm') return `${Math.round(v * 10) / 10} ${unit}`;
  if (metric === 'volume') return `${Math.round(v)} ${unit}·reps`;
  return `${v} reps`;
}
function fmtProgram(metric: ProgramMetric, v: number, unit: string): string {
  if (metric === 'volume') return `${Math.round(v)} ${unit}·reps`;
  if (metric === 'reps') return `${v} reps`;
  return `${v} set${v === 1 ? '' : 's'}`;
}

export function GraphsScreen() {
  const units = useUnits();
  const [mode, setMode] = useState<Mode>('exercise');

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [exId, setExId] = useState<string | undefined>();
  const [exMetric, setExMetric] = useState<Metric>('weight');
  const [exSeries, setExSeries] = useState<SeriesPoint[]>([]);

  const [programs, setPrograms] = useState<Program[]>([]);
  const [progId, setProgId] = useState<string | undefined>();
  const [progMetric, setProgMetric] = useState<ProgramMetric>('volume');
  const [progSeries, setProgSeries] = useState<ProgramPoint[]>([]);

  useFocusEffect(
    useCallback(() => {
      void listExercisesWithHistory().then((list) => {
        setExercises(list);
        setExId((prev) => (prev && list.some((e) => e.id === prev) ? prev : list[0]?.id));
      });
      void listProgramsWithHistory().then((list) => {
        setPrograms(list);
        setProgId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0]?.id));
      });
    }, []),
  );

  useEffect(() => {
    if (!exId) return setExSeries([]);
    void getExerciseSeries(exId).then(setExSeries);
  }, [exId]);

  useEffect(() => {
    if (!progId) return setProgSeries([]);
    void getProgramSeries(progId).then(setProgSeries);
  }, [progId]);

  const isEx = mode === 'exercise';
  const items = isEx
    ? exercises.map((e) => ({ id: e.id, name: e.name }))
    : programs.map((p) => ({ id: p.id, name: p.name }));
  const selectedId = isEx ? exId : progId;
  const setSelectedId = isEx ? setExId : setProgId;

  const valued = isEx
    ? exSeries.map((p) => ({ date: p.date, value: metricValue(p, exMetric) }))
    : progSeries.map((p) => ({ date: p.date, value: programMetricValue(p, progMetric) }));
  const points = valued.map((v) => ({ value: v.value, label: fmtDate(v.date) }));
  const fmt = (v: number) => (isEx ? fmtExercise(exMetric, v, units) : fmtProgram(progMetric, v, units));
  const first = valued[0]?.value;
  const last = valued[valued.length - 1]?.value;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.h1}>Graphs</Text>
        <Segmented options={MODE_OPTIONS} value={mode} onChange={setMode} />

        {items.length === 0 ? (
          <Text style={styles.empty}>
            {isEx
              ? 'Log a workout to see per-exercise progress.'
              : 'Complete a workout to see program trends.'}
          </Text>
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {items.map((it) => {
                const active = it.id === selectedId;
                return (
                  <Pressable
                    key={it.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSelectedId(it.id)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{it.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {isEx ? (
              <Segmented options={EX_METRICS} value={exMetric} onChange={setExMetric} />
            ) : (
              <Segmented options={PROG_METRICS} value={progMetric} onChange={setProgMetric} />
            )}

            <View style={styles.card}>
              <LineChart points={points} formatY={(n) => String(Math.round(n))} />
            </View>

            {first != null && last != null && (
              <Text style={styles.summary}>
                {fmt(first)} → {fmt(last)}
                {first > 0
                  ? `  (${last >= first ? '+' : ''}${Math.round(((last - first) / first) * 100)}%)`
                  : ''}
                {`  · ${valued.length} session${valued.length === 1 ? '' : 's'}`}
              </Text>
            )}

            <Text style={styles.section}>RECENT SESSIONS</Text>
            {[...valued]
              .reverse()
              .slice(0, 8)
              .map((p, i) => (
                <View key={i} style={styles.recentRow}>
                  <Text style={styles.recentDate}>{fmtDate(p.date)}</Text>
                  <Text style={styles.recentVal}>{fmt(p.value)}</Text>
                </View>
              ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.md },
  h1: { fontSize: 22, fontWeight: '800', color: colors.text },
  empty: { color: colors.textMuted, fontSize: 14, marginTop: spacing.lg },
  chips: { gap: spacing.xs, paddingRight: spacing.lg },
  chip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 13, color: colors.text },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  summary: { fontSize: 13, color: colors.text, fontWeight: '600' },
  section: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 1,
    marginTop: spacing.sm,
  },
  recentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  recentDate: { fontSize: 14, color: colors.textMuted },
  recentVal: { fontSize: 14, color: colors.text, fontWeight: '600' },
});
