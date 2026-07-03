import { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { PrimaryButton, Row, Screen, SectionLabel } from '../components/form';
import {
  addTemplateFromLibrary,
  createLibraryTemplate,
  listLibraryTemplates,
} from '../db/queries';
import type { Template } from '../db/schema';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'TemplateLibrary'>;

export function TemplateLibraryScreen({ route, navigation }: Props) {
  const pickForProgramId = route.params?.pickForProgramId;
  const isPicking = pickForProgramId != null;
  const [templates, setTemplates] = useState<Template[]>([]);

  useEffect(() => {
    navigation.setOptions({ title: isPicking ? 'Add from library' : 'Template Library' });
  }, [navigation, isPicking]);

  const load = useCallback(async () => {
    setTemplates(await listLibraryTemplates());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const createNew = useCallback(async () => {
    const id = await createLibraryTemplate('New Template');
    navigation.navigate('TemplateEditor', { templateId: id });
  }, [navigation]);

  const onPick = useCallback(
    async (id: string) => {
      if (!pickForProgramId) return;
      await addTemplateFromLibrary(pickForProgramId, id);
      navigation.goBack();
    },
    [pickForProgramId, navigation],
  );

  return (
    <Screen>
      {templates.length === 0 ? (
        <Text style={{ color: '#71717A', fontSize: 14 }}>
          {isPicking
            ? 'No reusable templates yet. Create some in Programs → Template Library first.'
            : 'No reusable templates yet. Create one to reuse across programs.'}
        </Text>
      ) : (
        <>
          <SectionLabel>REUSABLE TEMPLATES</SectionLabel>
          {templates.map((t) => (
            <Row
              key={t.id}
              title={t.name}
              subtitle={isPicking ? 'tap to add to program' : 'tap to edit'}
              onPress={() =>
                isPicking ? onPick(t.id) : navigation.navigate('TemplateEditor', { templateId: t.id })
              }
            />
          ))}
        </>
      )}

      {!isPicking && <PrimaryButton title="+ New template" onPress={createNew} />}
    </Screen>
  );
}
