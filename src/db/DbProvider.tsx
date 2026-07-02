/**
 * Boot gate: applies Drizzle migrations, then runs the idempotent seed, and only
 * renders the app once the database is ready. Shows a spinner / error meanwhile.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import migrations from '../../drizzle/migrations';
import { db } from './client';
import { seedExerciseBank, seedIfEmpty } from './seed';
import { colors, spacing } from '../theme';

export function DbProvider({ children }: { children: ReactNode }) {
  const { success, error } = useMigrations(db, migrations);
  const [seeded, setSeeded] = useState(false);
  const [seedError, setSeedError] = useState<Error | null>(null);

  useEffect(() => {
    if (!success) return;
    seedIfEmpty()
      .then(() => seedExerciseBank())
      .then(() => setSeeded(true))
      .catch((e: unknown) => setSeedError(e instanceof Error ? e : new Error(String(e))));
  }, [success]);

  const err = error ?? seedError;
  if (err) {
    return (
      <View style={styles.center}>
        <Text style={styles.errTitle}>Database error</Text>
        <Text style={styles.errBody}>{err.message}</Text>
      </View>
    );
  }

  if (!success || !seeded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: spacing.xl },
  errTitle: { fontSize: 18, fontWeight: '700', color: colors.accent, marginBottom: spacing.sm },
  errBody: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
