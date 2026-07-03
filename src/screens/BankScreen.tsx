import { Fragment, useCallback, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { PrimaryButton, Row, Screen, SectionLabel, TextField } from '../components/form';
import { colors } from '../theme';
import {
  countLogsUsingExercise,
  countSlotsUsingExercise,
  createExercise,
  deleteExercise,
  deleteExerciseAndHistory,
  hideExercise,
  listExercises,
} from '../db/queries';
import { exrxSearchUrl } from '../data/exerciseBank';
import type { Exercise } from '../db/schema';

// Display order for known categories; anything else falls after these.
const CATEGORY_ORDER = [
  'Chest',
  'Back',
  'Shoulders',
  'Legs (overall)',
  'Legs (quads)',
  'Legs (hams)',
  'Glutes',
  'Calves',
  'Biceps',
  'Triceps',
  'Forearms',
  'Abs',
];

function categoryRank(c: string): number {
  const i = CATEGORY_ORDER.indexOf(c);
  return i === -1 ? CATEGORY_ORDER.length : i;
}

export function BankScreen() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [query, setQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('');

  const load = useCallback(async () => {
    setExercises(await listExercises());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openExrx = useCallback((e: Exercise) => {
    void Linking.openURL(e.exrxUrl ?? exrxSearchUrl(e.name));
  }, []);

  const remove = useCallback(
    async (e: Exercise) => {
      const inUse = await countSlotsUsingExercise(e.id);
      if (inUse > 0) {
        Alert.alert(
          'In use',
          `"${e.name}" is used by ${inUse} exercise slot${inUse === 1 ? '' : 's'}. Remove it from those days first.`,
        );
        return;
      }

      const logs = await countLogsUsingExercise(e.id);
      if (logs > 0) {
        // Has history — let the user preserve it (hide) or wipe it too.
        Alert.alert(
          `Delete "${e.name}"?`,
          `It has ${logs} logged set${logs === 1 ? '' : 's'}. Keep the history (the exercise is hidden but its graphs/history stay), or delete everything?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete history too',
              style: 'destructive',
              onPress: async () => {
                await deleteExerciseAndHistory(e.id);
                await load();
              },
            },
            {
              text: 'Keep history',
              onPress: async () => {
                await hideExercise(e.id);
                await load();
              },
            },
          ],
        );
        return;
      }

      Alert.alert('Delete exercise', `Delete "${e.name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteExercise(e.id);
            await load();
          },
        },
      ]);
    },
    [load],
  );

  const addCustom = useCallback(async () => {
    const name = newName.trim();
    if (!name) return;
    await createExercise({ name, category: newCategory.trim() || null });
    setNewName('');
    setNewCategory('');
    await load();
  }, [newName, newCategory, load]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? exercises.filter((e) => e.name.toLowerCase().includes(q)) : exercises;
    const map = new Map<string, Exercise[]>();
    for (const e of filtered) {
      const key = e.category ?? 'Uncategorized';
      const arr = map.get(key) ?? [];
      arr.push(e);
      map.set(key, arr);
    }
    return [...map.entries()].sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]));
  }, [exercises, query]);

  return (
    <Screen>
      <Text style={styles.h1}>Exercise Bank</Text>
      <TextField
        label="Search"
        placeholder="Filter exercises"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
      />

      {grouped.map(([category, items]) => (
        <Fragment key={category}>
          <SectionLabel>{category.toUpperCase()}</SectionLabel>
          {items.map((e) => (
            <Row
              key={e.id}
              title={e.name}
              subtitle={e.isCustom ? 'custom · tap for exrx' : 'tap for exrx'}
              onPress={() => openExrx(e)}
              right={
                e.isCustom ? (
                  <Pressable hitSlop={8} onPress={() => remove(e)}>
                    <Text style={styles.remove}>✕</Text>
                  </Pressable>
                ) : (
                  <Text style={styles.exrx}>↗</Text>
                )
              }
            />
          ))}
        </Fragment>
      ))}

      <SectionLabel>ADD CUSTOM EXERCISE</SectionLabel>
      <TextField label="Name" value={newName} onChangeText={setNewName} placeholder="e.g. Sled Push" />
      <TextField
        label="Category"
        value={newCategory}
        onChangeText={setNewCategory}
        placeholder="Optional, e.g. Legs (overall)"
      />
      <PrimaryButton title="+ Add custom" onPress={addCustom} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 22, fontWeight: '800', color: colors.text },
  remove: { fontSize: 16, color: '#B91C1C', fontWeight: '700', paddingHorizontal: 4 },
  exrx: { fontSize: 16, color: colors.textMuted },
});
