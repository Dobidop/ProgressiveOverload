import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme';
import { remainingSec, useRestTimers, type RestTimer } from '../timers/RestTimerContext';

function mmss(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function DockedRestTimers() {
  const { timers, nowMs, addTime, togglePause, dismiss } = useRestTimers();
  if (timers.length === 0) return null;

  const isSuperset = timers.length > 1;

  return (
    <View style={styles.dock}>
      {isSuperset && <Text style={styles.supersetLabel}>SUPERSET (auto)</Text>}
      {timers.map((t) => (
        <TimerRow
          key={t.id}
          timer={t}
          nowMs={nowMs}
          onAdd={() => addTime(t.id, -15)}
          onToggle={() => togglePause(t.id)}
          onDismiss={() => dismiss(t.id)}
        />
      ))}
    </View>
  );
}

function TimerRow({
  timer,
  nowMs,
  onAdd,
  onToggle,
  onDismiss,
}: {
  timer: RestTimer;
  nowMs: number;
  onAdd: () => void;
  onToggle: () => void;
  onDismiss: () => void;
}) {
  const remaining = remainingSec(timer, nowMs);
  const done = remaining <= 0 && timer.pausedRemainingSec == null;
  const paused = timer.pausedRemainingSec != null;

  return (
    <View style={styles.row}>
      <View style={styles.info}>
        <Text style={[styles.time, done && styles.timeDone]}>
          {done ? 'Rest done' : mmss(remaining)}
        </Text>
        <Text style={styles.label} numberOfLines={1}>
          {timer.label}
          {paused ? ' · paused' : ''}
        </Text>
      </View>

      {done ? (
        <Pressable style={[styles.btn, styles.btnPrimary]} onPress={onDismiss}>
          <Text style={styles.btnPrimaryText}>Dismiss</Text>
        </Pressable>
      ) : (
        <View style={styles.controls}>
          <Pressable style={styles.btn} onPress={onAdd}>
            <Text style={styles.btnText}>−15s</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={onToggle}>
            <Text style={styles.btnText}>{paused ? 'Resume' : 'Pause'}</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={onDismiss}>
            <Text style={styles.btnText}>Skip</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    backgroundColor: '#1F2937',
    marginHorizontal: spacing.md,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  supersetLabel: { color: '#9CA3AF', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  info: { flex: 1, marginRight: spacing.sm },
  time: { color: '#fff', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  timeDone: { color: '#34D399', fontSize: 18 },
  label: { color: '#9CA3AF', fontSize: 12 },
  controls: { flexDirection: 'row', gap: spacing.xs },
  btn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 8,
    backgroundColor: '#374151',
  },
  btnText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  btnPrimary: { backgroundColor: colors.accent },
  btnPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
