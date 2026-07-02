import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  PrimaryButton,
  ReorderButtons,
  Row,
  Screen,
  SectionLabel,
  Segmented,
  TextButton,
  TextField,
} from '../components/form';
import {
  deleteTemplate,
  getSlotsForTemplate,
  getTemplate,
  moveSlot,
  updateTemplate,
  type SlotWithExercise,
} from '../db/queries';
import type { Template } from '../db/schema';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'TemplateEditor'>;

const WEEKDAY_OPTIONS = [
  { label: 'None', value: -1 },
  { label: 'Sun', value: 0 },
  { label: 'Mon', value: 1 },
  { label: 'Tue', value: 2 },
  { label: 'Wed', value: 3 },
  { label: 'Thu', value: 4 },
  { label: 'Fri', value: 5 },
  { label: 'Sat', value: 6 },
];

export function TemplateEditorScreen({ route, navigation }: Props) {
  const { templateId } = route.params;
  const [template, setTemplate] = useState<Template | undefined>();
  const [name, setName] = useState('');
  const [weekday, setWeekday] = useState(-1);
  const [alwaysInclude, setAlwaysInclude] = useState(false);
  const [slots, setSlots] = useState<SlotWithExercise[]>([]);

  const load = useCallback(async () => {
    const t = await getTemplate(templateId);
    setTemplate(t);
    if (t) {
      setName(t.name);
      setWeekday(t.goalWeekday ?? -1);
      setAlwaysInclude(t.alwaysInclude);
    }
    setSlots(await getSlotsForTemplate(templateId));
  }, [templateId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const reorder = useCallback(
    async (id: string, dir: -1 | 1) => {
      await moveSlot(id, dir);
      setSlots(await getSlotsForTemplate(templateId));
    },
    [templateId],
  );

  if (!template) return <Screen />;

  return (
    <Screen>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        onEndEditing={() => void updateTemplate(templateId, { name: name.trim() || 'Untitled' })}
      />

      <Segmented
        label="Goal weekday (nudge only)"
        options={WEEKDAY_OPTIONS}
        value={weekday}
        onChange={(v) => {
          setWeekday(v);
          void updateTemplate(templateId, { goalWeekday: v === -1 ? null : v });
        }}
      />

      <Segmented
        label="Include in every session"
        options={[
          { label: 'No', value: 0 },
          { label: 'Yes', value: 1 },
        ]}
        value={alwaysInclude ? 1 : 0}
        onChange={(v) => {
          const val = v === 1;
          setAlwaysInclude(val);
          void updateTemplate(templateId, { alwaysInclude: val });
        }}
      />

      <SectionLabel>EXERCISES</SectionLabel>
      {slots.map((s) => (
        <Row
          key={s.id}
          title={s.exerciseName}
          subtitle={`${s.sets}×${s.floorReps}-${s.maxReps} · rest ${s.restSeconds}s`}
          right={<ReorderButtons onUp={() => reorder(s.id, -1)} onDown={() => reorder(s.id, 1)} />}
          onPress={() => navigation.navigate('SlotEditor', { slotId: s.id })}
        />
      ))}
      {slots.length === 0 && <Row title="No exercises yet" />}
      <PrimaryButton
        title="+ Add exercise"
        onPress={() => navigation.navigate('ExercisePicker', { templateId })}
      />

      <SectionLabel>DANGER</SectionLabel>
      <TextButton
        title="Delete this day"
        tone="danger"
        onPress={async () => {
          await deleteTemplate(templateId);
          navigation.goBack();
        }}
      />
    </Screen>
  );
}
