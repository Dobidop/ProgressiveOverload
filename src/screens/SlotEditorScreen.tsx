import { useCallback, useEffect, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Screen,
  SectionLabel,
  Segmented,
  TextButton,
  TextField,
} from '../components/form';
import { deleteSlot, getSlotWithExercise, updateSlot } from '../db/queries';
import type { SlotWithExercise, SlotPatch } from '../db/queries';
import type { WarmupScheme } from '../db/schema';
import { useUnits } from '../settings/SettingsContext';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'SlotEditor'>;

type FormKeys =
  | 'sets'
  | 'floorReps'
  | 'maxReps'
  | 'restSeconds'
  | 'weightIncrement'
  | 'startingWeight'
  | 'deloadAfterStalls'
  | 'deloadPercent'
  | 'notes';

type Form = Record<FormKeys, string>;

const empty: Form = {
  sets: '',
  floorReps: '',
  maxReps: '',
  restSeconds: '',
  weightIncrement: '',
  startingWeight: '',
  deloadAfterStalls: '',
  deloadPercent: '',
  notes: '',
};

export function SlotEditorScreen({ route, navigation }: Props) {
  const { slotId } = route.params;
  const units = useUnits();
  const [slot, setSlot] = useState<SlotWithExercise | undefined>();
  const [form, setForm] = useState<Form>(empty);
  const [warmup, setWarmup] = useState<WarmupScheme>('none');

  useEffect(() => {
    (async () => {
      const s = await getSlotWithExercise(slotId);
      if (!s) return;
      setSlot(s);
      navigation.setOptions({ title: s.exerciseName });
      setForm({
        sets: String(s.sets),
        floorReps: String(s.floorReps),
        maxReps: String(s.maxReps),
        restSeconds: String(s.restSeconds),
        weightIncrement: String(s.weightIncrement),
        startingWeight: s.startingWeight != null ? String(s.startingWeight) : '',
        deloadAfterStalls: String(s.deloadAfterStalls),
        deloadPercent: String(s.deloadPercent),
        notes: s.notes ?? '',
      });
      setWarmup(s.warmupScheme);
    })();
  }, [slotId, navigation]);

  const set = useCallback(
    (k: FormKeys) => (v: string) => setForm((f) => ({ ...f, [k]: v })),
    [],
  );

  const commit = useCallback(
    (patch: SlotPatch) => {
      void updateSlot(slotId, patch);
    },
    [slotId],
  );

  const commitInt = (k: Exclude<FormKeys, 'notes' | 'startingWeight'>, min = 0) => () => {
    const n = parseInt(form[k], 10);
    if (!Number.isNaN(n) && n >= min) commit({ [k]: n } as SlotPatch);
  };
  const commitFloat = (k: 'weightIncrement' | 'deloadPercent', min = 0) => () => {
    const n = parseFloat(form[k]);
    if (!Number.isNaN(n) && n >= min) commit({ [k]: n } as SlotPatch);
  };

  if (!slot) return <Screen />;

  return (
    <Screen>
      <SectionLabel>SETS & REPS</SectionLabel>
      <TextField
        label="Sets"
        value={form.sets}
        onChangeText={set('sets')}
        onEndEditing={commitInt('sets', 1)}
        keyboardType="numeric"
      />
      <TextField
        label="Floor reps (reset target after a weight jump)"
        value={form.floorReps}
        onChangeText={set('floorReps')}
        onEndEditing={commitInt('floorReps', 1)}
        keyboardType="numeric"
      />
      <TextField
        label="Max reps (all sets here → weight up)"
        value={form.maxReps}
        onChangeText={set('maxReps')}
        onEndEditing={commitInt('maxReps', 1)}
        keyboardType="numeric"
      />

      <SectionLabel>LOADING</SectionLabel>
      <TextField
        label="Rest"
        suffix="sec"
        value={form.restSeconds}
        onChangeText={set('restSeconds')}
        onEndEditing={commitInt('restSeconds', 0)}
        keyboardType="numeric"
      />
      <TextField
        label="Weight increment"
        suffix={units}
        value={form.weightIncrement}
        onChangeText={set('weightIncrement')}
        onEndEditing={commitFloat('weightIncrement', 0)}
        keyboardType="numeric"
      />
      <TextField
        label="Starting weight (first session)"
        suffix={units}
        placeholder="Optional"
        value={form.startingWeight}
        onChangeText={set('startingWeight')}
        onEndEditing={() => {
          const t = form.startingWeight.trim();
          if (t === '') return commit({ startingWeight: null });
          const n = parseFloat(t);
          if (!Number.isNaN(n)) commit({ startingWeight: n });
        }}
        keyboardType="numeric"
      />

      <SectionLabel>WARMUP</SectionLabel>
      <Segmented
        options={[
          { label: 'None', value: 'none' },
          { label: 'Ramp', value: 'ramp' },
        ]}
        value={warmup === 'ramp' ? 'ramp' : 'none'}
        onChange={(v) => {
          setWarmup(v);
          commit({ warmupScheme: v });
        }}
      />

      <SectionLabel>DELOAD</SectionLabel>
      <TextField
        label="After N stalls"
        value={form.deloadAfterStalls}
        onChangeText={set('deloadAfterStalls')}
        onEndEditing={commitInt('deloadAfterStalls', 1)}
        keyboardType="numeric"
      />
      <TextField
        label="Back off"
        suffix="%"
        value={form.deloadPercent}
        onChangeText={set('deloadPercent')}
        onEndEditing={commitFloat('deloadPercent', 0)}
        keyboardType="numeric"
      />

      <SectionLabel>NOTES</SectionLabel>
      <TextField
        label="Notes"
        placeholder="Optional"
        value={form.notes}
        onChangeText={set('notes')}
        onEndEditing={() => commit({ notes: form.notes.trim() || null })}
      />

      <SectionLabel>DANGER</SectionLabel>
      <TextButton
        title="Remove exercise from day"
        tone="danger"
        onPress={async () => {
          await deleteSlot(slotId);
          navigation.goBack();
        }}
      />
    </Screen>
  );
}
