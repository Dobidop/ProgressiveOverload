import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, spacing } from '../theme';
import { PrimaryButton, Row } from '../components/form';
import { createProgram, getActiveProgramId, listPrograms } from '../db/queries';
import type { Program } from '../db/schema';
import type { RootStackParamList } from '../navigation/types';

export function ProgramsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>();

  const load = useCallback(async () => {
    setPrograms(await listPrograms());
    setActiveId(await getActiveProgramId());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const create = useCallback(async () => {
    const id = await createProgram('New Program');
    navigation.navigate('ProgramEditor', { programId: id });
  }, [navigation]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.h1}>Programs</Text>
      </View>
      <View style={styles.list}>
        {programs.map((p) => (
          <Row
            key={p.id}
            title={p.name}
            subtitle={
              p.archivedAt != null ? 'archived' : p.id === activeId ? 'active' : undefined
            }
            right={p.id === activeId ? <Text style={styles.activeDot}>●</Text> : undefined}
            onPress={() => navigation.navigate('ProgramEditor', { programId: p.id })}
          />
        ))}
        {programs.length === 0 && <Text style={styles.empty}>No programs yet.</Text>}

        <Row
          title="Template Library"
          subtitle="reusable days to add to any program"
          right={<Text style={styles.chevron}>›</Text>}
          onPress={() => navigation.navigate('TemplateLibrary')}
        />
      </View>
      <View style={styles.footer}>
        <PrimaryButton title="+ New program" onPress={create} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  h1: { fontSize: 22, fontWeight: '800', color: colors.text },
  list: { flex: 1, padding: spacing.lg, gap: spacing.sm },
  empty: { color: colors.textMuted, fontSize: 14 },
  chevron: { fontSize: 18, color: colors.textMuted },
  activeDot: { color: colors.accent, fontSize: 12 },
  footer: { padding: spacing.lg },
});
