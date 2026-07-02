import { useCallback, useEffect, useMemo, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  PrimaryButton,
  Row,
  Screen,
  SectionLabel,
  TextField,
} from '../components/form';
import { createExercise, createSlot, listExercises } from '../db/queries';
import type { Exercise } from '../db/schema';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ExercisePicker'>;

export function ExercisePickerScreen({ route, navigation }: Props) {
  const { templateId } = route.params;
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [query, setQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('');

  useEffect(() => {
    void (async () => setExercises(await listExercises()))();
  }, []);

  const pick = useCallback(
    async (exerciseId: string) => {
      const slotId = await createSlot(templateId, exerciseId);
      // Replace so Back from the slot editor returns to the template, not the picker.
      navigation.replace('SlotEditor', { slotId });
    },
    [templateId, navigation],
  );

  const addCustom = useCallback(async () => {
    const name = newName.trim();
    if (!name) return;
    const exerciseId = await createExercise({
      name,
      category: newCategory.trim() || null,
    });
    await pick(exerciseId);
  }, [newName, newCategory, pick]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? exercises.filter((e) => e.name.toLowerCase().includes(q))
      : exercises;
    const map = new Map<string, Exercise[]>();
    for (const e of filtered) {
      const key = e.category ?? 'Uncategorized';
      const arr = map.get(key) ?? [];
      arr.push(e);
      map.set(key, arr);
    }
    return [...map.entries()];
  }, [exercises, query]);

  return (
    <Screen>
      <TextField
        label="Search"
        placeholder="Filter exercises"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
      />

      {grouped.map(([category, items]) => (
        <Section key={category} category={category} items={items} onPick={pick} />
      ))}

      <SectionLabel>ADD CUSTOM EXERCISE</SectionLabel>
      <TextField label="Name" value={newName} onChangeText={setNewName} placeholder="e.g. Leg Raise" />
      <TextField
        label="Category"
        value={newCategory}
        onChangeText={setNewCategory}
        placeholder="Optional, e.g. Abs"
      />
      <PrimaryButton title="+ Create & add" onPress={addCustom} />
    </Screen>
  );
}

function Section({
  category,
  items,
  onPick,
}: {
  category: string;
  items: Exercise[];
  onPick: (id: string) => void;
}) {
  return (
    <>
      <SectionLabel>{category.toUpperCase()}</SectionLabel>
      {items.map((e) => (
        <Row
          key={e.id}
          title={e.name}
          subtitle={e.isCustom ? 'custom' : undefined}
          onPress={() => onPick(e.id)}
        />
      ))}
    </>
  );
}
