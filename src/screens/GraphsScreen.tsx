import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing } from '../theme';
import { Segmented } from '../components/form';
import { LineChart } from '../components/LineChart';
import { getExerciseSeries, listExercisesWithHistory } from '../db/queries';
import type { Exercise } from '../db/schema';
import { metricValue, type Metric, type SeriesPoint } from '../domain/series';
import { useUnits } from '../settings/SettingsContext';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

const METRIC_OPTIONS: { label: string; value: Metric }[] = [
  { label: 'Weight', value: 'weight' },
  { label: 'Volume', value: 'volume' },
  { label: 'Reps', value: 'reps' },
];

function fmtValue(metric: Metric, v: number, unit: string): string {
  if (metric === 'weight') return `${Math.round(v * 10) / 10} ${unit}`;
  if (metric === 'volume') return `${Math.round(v)} ${unit}·reps`;
  return `${v} reps`;
}

export function GraphsScreen() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [metric, setMetric] = useState<Metric>('weight');
  const [series, setSeries] = useState<SeriesPoint[]>([]);
  const units = useUnits();

  const loadExercises = useCallback(async () => {
    const list = await listExercisesWithHistory();
    setExercises(list);
    setSelectedId((prev) => (prev && list.some((e) => e.id === prev) ? prev : list[0]?.id));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadExercises();
    }, [loadExercises]),
  );

  useEffect(() => {
    if (!selectedId) {
      setSeries([]);
      return;
    }
    void getExerciseSeries(selectedId).then(setSeries);
  }, [selectedId]);

  const points = series.map((p) => ({ value: metricValue(p, metric), label: fmtDate(p.date) }));
  const first = points[0]?.value;
  const last = points[points.length - 1]?.value;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.h1}>Graphs</Text>

        {exercises.length === 0 ? (
          <Text style={styles.empty}>Log a workout to see your progress here.</Text>
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {exercises.map((e) => {
                const active = e.id === selectedId;
                return (
                  <Pressable
                    key={e.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSelectedId(e.id)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{e.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Segmented options={METRIC_OPTIONS} value={metric} onChange={setMetric} />

            <View style={styles.card}>
              <LineChart points={points} formatY={(n) => String(Math.round(n))} />
            </View>

            {first != null && last != null && (
              <Text style={styles.summary}>
                {fmtValue(metric, first, units)} → {fmtValue(metric, last, units)}
                {first > 0 ? `  (${last >= first ? '+' : ''}${Math.round(((last - first) / first) * 100)}%)` : ''}
                {`  · ${points.length} session${points.length === 1 ? '' : 's'}`}
              </Text>
            )}

            <Text style={styles.section}>RECENT SESSIONS</Text>
            {[...series]
              .reverse()
              .slice(0, 8)
              .map((p, i) => (
                <View key={i} style={styles.recentRow}>
                  <Text style={styles.recentDate}>{fmtDate(p.date)}</Text>
                  <Text style={styles.recentVal}>
                    {fmtValue(metric, metricValue(p, metric), units)}
                  </Text>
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
