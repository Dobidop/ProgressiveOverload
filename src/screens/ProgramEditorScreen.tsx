import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  PrimaryButton,
  ReorderButtons,
  Row,
  Screen,
  SectionLabel,
  TextButton,
  TextField,
} from '../components/form';
import {
  createTemplate,
  getActiveProgramId,
  getProgram,
  listTemplates,
  moveTemplate,
  setActiveProgram,
  setProgramArchived,
  updateProgram,
} from '../db/queries';
import type { Program, Template } from '../db/schema';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ProgramEditor'>;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ProgramEditorScreen({ route, navigation }: Props) {
  const { programId } = route.params;
  const [program, setProgram] = useState<Program | undefined>();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>();

  const load = useCallback(async () => {
    const p = await getProgram(programId);
    setProgram(p);
    if (p) {
      setName(p.name);
      setDescription(p.description ?? '');
    }
    setTemplates(await listTemplates(programId));
    setActiveId(await getActiveProgramId());
  }, [programId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const saveName = useCallback(() => {
    void updateProgram(programId, { name: name.trim() || 'Untitled' });
  }, [programId, name]);

  const saveDescription = useCallback(() => {
    void updateProgram(programId, { description: description.trim() || null });
  }, [programId, description]);

  const addTemplate = useCallback(async () => {
    const id = await createTemplate(programId, 'New Day');
    navigation.navigate('TemplateEditor', { templateId: id });
  }, [programId, navigation]);

  const reorder = useCallback(
    async (id: string, dir: -1 | 1) => {
      await moveTemplate(id, dir);
      setTemplates(await listTemplates(programId));
    },
    [programId],
  );

  if (!program) return <Screen />;
  const isActive = activeId === programId;
  const isArchived = program.archivedAt != null;

  return (
    <Screen>
      <TextField label="Name" value={name} onChangeText={setName} onEndEditing={saveName} />
      <TextField
        label="Description"
        value={description}
        onChangeText={setDescription}
        onEndEditing={saveDescription}
        placeholder="Optional"
      />

      <SectionLabel>DAYS (TEMPLATES)</SectionLabel>
      {templates.map((t) => (
        <Row
          key={t.id}
          title={t.name}
          subtitle={[
            t.goalWeekday != null ? WEEKDAYS[t.goalWeekday] : null,
            t.alwaysInclude ? 'every session' : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          right={<ReorderButtons onUp={() => reorder(t.id, -1)} onDown={() => reorder(t.id, 1)} />}
          onPress={() => navigation.navigate('TemplateEditor', { templateId: t.id })}
        />
      ))}
      <PrimaryButton title="+ Add day" onPress={addTemplate} />
      <TextButton
        title="Add from library"
        onPress={() => navigation.navigate('TemplateLibrary', { pickForProgramId: programId })}
      />

      <SectionLabel>PROGRAM</SectionLabel>
      {!isActive && (
        <TextButton
          title="Set as active program"
          onPress={async () => {
            await setActiveProgram(programId);
            setActiveId(programId);
          }}
        />
      )}
      <TextButton
        title={isArchived ? 'Unarchive' : 'Archive'}
        tone={isArchived ? 'accent' : 'muted'}
        onPress={async () => {
          await setProgramArchived(programId, !isArchived);
          await load();
        }}
      />
    </Screen>
  );
}
