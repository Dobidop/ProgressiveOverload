import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, spacing } from '../theme';
import {
  cancelSession,
  createSession,
  getActiveProgram,
  getActiveSession,
  getNextTemplate,
  getSessionSlotGroups,
  listCompletedSessions,
  type ActiveSession,
  type SessionSummary,
} from '../db/queries';
import type { Program, Template } from '../db/schema';
import type { RootStackParamList } from '../navigation/types';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [loading, setLoading] = useState(true);
  const [program, setProgram] = useState<Program | undefined>();
  const [nextTemplate, setNextTemplate] = useState<Template | undefined>();
  const [exerciseCount, setExerciseCount] = useState(0);
  const [alwaysDays, setAlwaysDays] = useState<string[]>([]);
  const [recent, setRecent] = useState<SessionSummary[]>([]);
  const [active, setActive] = useState<ActiveSession | undefined>();

  const load = useCallback(async () => {
    setLoading(true);
    setActive(await getActiveSession());
    const p = await getActiveProgram();
    setProgram(p);
    const t = p ? await getNextTemplate(p.id) : undefined;
    setNextTemplate(t);
    if (p && t) {
      const groups = await getSessionSlotGroups(p.id, t.id);
      setExerciseCount(groups.reduce((n, g) => n + g.slots.length, 0));
      setAlwaysDays(groups.filter((g) => g.alwaysInclude).map((g) => g.templateName));
    } else {
      setExerciseCount(0);
      setAlwaysDays([]);
    }
    setRecent(await listCompletedSessions(3));
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const start = useCallback(async () => {
    if (!program || !nextTemplate) return;
    const sessionId = await createSession(program.id, nextTemplate.id);
    navigation.navigate('ActiveWorkout', {
      sessionId,
      programId: program.id,
      templateId: nextTemplate.id,
      templateName: nextTemplate.name,
    });
  }, [program, nextTemplate, navigation]);

  const resumable = active != null && active.programId != null && active.templateId != null;

  const resume = useCallback(() => {
    if (!active || active.programId == null || active.templateId == null) return;
    navigation.navigate('ActiveWorkout', {
      sessionId: active.id,
      programId: active.programId,
      templateId: active.templateId,
      templateName: active.templateName ?? 'Workout',
    });
  }, [active, navigation]);

  const discard = useCallback(() => {
    if (!active) return;
    Alert.alert('Discard in-progress workout?', 'This deletes everything logged in it.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          await cancelSession(active.id);
          await load();
        },
      },
    ]);
  }, [active, load]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Text style={styles.h1}>Progressive Overload</Text>
          <Pressable hitSlop={8} onPress={() => navigation.navigate('Settings')}>
            <Ionicons name="settings-outline" size={22} color={colors.textMuted} />
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.xl }} />
        ) : resumable ? (
          <View style={styles.card}>
            <Text style={styles.label}>IN PROGRESS</Text>
            <Text style={styles.templateName}>{active?.templateName ?? 'Workout'}</Text>
            <Text style={styles.muted}>You have an unfinished workout.</Text>
            <Pressable style={styles.startBtn} onPress={resume}>
              <Text style={styles.startText}>▶  RESUME WORKOUT</Text>
            </Pressable>
            <Pressable style={styles.discardBtn} onPress={discard}>
              <Text style={styles.discardText}>Discard</Text>
            </Pressable>
          </View>
        ) : !program || !nextTemplate ? (
          <Text style={styles.muted}>No program set up yet.</Text>
        ) : (
          <>
            <Text style={styles.label}>ACTIVE PROGRAM</Text>
            <Text style={styles.programName}>{program.name}</Text>

            <View style={styles.card}>
              <Text style={styles.label}>NEXT UP</Text>
              <Text style={styles.templateName}>{nextTemplate.name}</Text>
              <Text style={styles.muted}>
                {nextTemplate.goalWeekday != null
                  ? `usually ${WEEKDAYS[nextTemplate.goalWeekday]} · `
                  : ''}
                {exerciseCount} exercise{exerciseCount === 1 ? '' : 's'}
              </Text>
              {alwaysDays.length > 0 && (
                <Text style={styles.muted}>+ {alwaysDays.join(', ')} (every session)</Text>
              )}

              <Pressable style={styles.startBtn} onPress={start}>
                <Text style={styles.startText}>▶  START WORKOUT</Text>
              </Pressable>
            </View>
          </>
        )}

        {!loading && recent.length > 0 && (
          <View style={styles.recentSection}>
            <View style={styles.recentHeader}>
              <Text style={styles.label}>RECENT</Text>
              <Pressable hitSlop={8} onPress={() => navigation.navigate('History')}>
                <Text style={styles.seeAll}>See all →</Text>
              </Pressable>
            </View>
            {recent.map((s) => {
              const d = new Date(s.completedAt ?? s.startedAt);
              return (
                <View key={s.id} style={styles.recentRow}>
                  <Text style={styles.recentText}>
                    {WEEKDAYS[d.getDay()]} {d.getDate()} · {s.templateName ?? 'Workout'}
                  </Text>
                  <Text style={styles.muted}>
                    {s.setCount} set{s.setCount === 1 ? '' : 's'}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, padding: spacing.lg, gap: spacing.sm },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  h1: { fontSize: 22, fontWeight: '800', color: colors.text },
  label: { fontSize: 11, fontWeight: '700', color: colors.textMuted, letterSpacing: 1 },
  programName: { fontSize: 18, fontWeight: '600', color: colors.text, marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  templateName: { fontSize: 26, fontWeight: '800', color: colors.text },
  muted: { fontSize: 14, color: colors.textMuted },
  startBtn: {
    marginTop: spacing.lg,
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  startText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  recentSection: { marginTop: spacing.xl, gap: spacing.xs },
  recentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seeAll: { fontSize: 13, color: colors.accent, fontWeight: '600' },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  recentText: { fontSize: 14, color: colors.text },
  discardBtn: { alignItems: 'center', paddingTop: spacing.md },
  discardText: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
});
