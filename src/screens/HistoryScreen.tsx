import { Fragment, useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing } from '../theme';
import {
  getSessionDetail,
  listCompletedSessions,
  type SessionExerciseDetail,
  type SessionSummary,
} from '../db/queries';
import { useUnits } from '../settings/SettingsContext';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const monthKey = (ms: number) => {
  const d = new Date(ms);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
const dayLabel = (ms: number) => {
  const d = new Date(ms);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()}`;
};

export function HistoryScreen() {
  const units = useUnits();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, SessionExerciseDetail[]>>({});

  useFocusEffect(
    useCallback(() => {
      void listCompletedSessions().then(setSessions);
    }, []),
  );

  const toggle = useCallback(
    async (id: string) => {
      if (expandedId === id) {
        setExpandedId(null);
        return;
      }
      setExpandedId(id);
      if (!details[id]) {
        const detail = await getSessionDetail(id);
        setDetails((prev) => ({ ...prev, [id]: detail }));
      }
    },
    [expandedId, details],
  );

  // Group into month sections while preserving newest-first order.
  const sections: { month: string; items: SessionSummary[] }[] = [];
  for (const s of sessions) {
    const key = monthKey(s.completedAt ?? s.startedAt);
    const last = sections[sections.length - 1];
    if (last && last.month === key) last.items.push(s);
    else sections.push({ month: key, items: [s] });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {sessions.length === 0 && <Text style={styles.empty}>No completed workouts yet.</Text>}

        {sections.map((section) => (
          <Fragment key={section.month}>
            <Text style={styles.month}>{section.month.toUpperCase()}</Text>
            {section.items.map((s) => {
              const expanded = expandedId === s.id;
              const detail = details[s.id];
              return (
                <View key={s.id} style={styles.card}>
                  <Pressable style={styles.row} onPress={() => toggle(s.id)}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>
                        {dayLabel(s.completedAt ?? s.startedAt)} · {s.templateName ?? 'Workout'}
                      </Text>
                      <Text style={styles.sub}>
                        {s.setCount} set{s.setCount === 1 ? '' : 's'}
                        {s.durationSec != null ? ` · ${Math.round(s.durationSec / 60)} min` : ''}
                      </Text>
                    </View>
                    <Text style={styles.chevron}>{expanded ? '▾' : '▸'}</Text>
                  </Pressable>

                  {expanded && (
                    <View style={styles.detail}>
                      {detail == null ? (
                        <Text style={styles.sub}>Loading…</Text>
                      ) : detail.length === 0 ? (
                        <Text style={styles.sub}>No sets logged.</Text>
                      ) : (
                        detail.map((ex, i) => (
                          <View key={i} style={styles.exRow}>
                            <Text style={styles.exName}>{ex.exerciseName}</Text>
                            <Text style={styles.exSets}>
                              {ex.sets
                                .filter((set) => !set.isWarmup)
                                .map((set) => `${set.weight}${units}×${set.reps}`)
                                .join('  ')}
                            </Text>
                          </View>
                        ))
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </Fragment>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.sm },
  empty: { color: colors.textMuted, fontSize: 14 },
  month: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 1,
    marginTop: spacing.md,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  sub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  chevron: { fontSize: 16, color: colors.textMuted },
  detail: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  exRow: { gap: 2 },
  exName: { fontSize: 14, fontWeight: '600', color: colors.text },
  exSets: { fontSize: 13, color: colors.textMuted },
});
