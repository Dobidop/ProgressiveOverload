import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../theme';
import { TabsNavigator } from './TabsNavigator';
import { ActiveWorkoutScreen } from '../screens/ActiveWorkoutScreen';
import { ProgramEditorScreen } from '../screens/ProgramEditorScreen';
import { TemplateEditorScreen } from '../screens/TemplateEditorScreen';
import { SlotEditorScreen } from '../screens/SlotEditorScreen';
import { ExercisePickerScreen } from '../screens/ExercisePickerScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { HistoryScreen } from '../screens/HistoryScreen';
import { TemplateLibraryScreen } from '../screens/TemplateLibraryScreen';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.accent },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Stack.Screen name="Tabs" component={TabsNavigator} options={{ headerShown: false }} />
      <Stack.Screen
        name="ActiveWorkout"
        component={ActiveWorkoutScreen}
        options={({ route }) => ({ title: route.params.templateName })}
      />
      <Stack.Screen
        name="ProgramEditor"
        component={ProgramEditorScreen}
        options={{ title: 'Program' }}
      />
      <Stack.Screen
        name="TemplateEditor"
        component={TemplateEditorScreen}
        options={{ title: 'Day' }}
      />
      <Stack.Screen name="SlotEditor" component={SlotEditorScreen} options={{ title: 'Exercise' }} />
      <Stack.Screen
        name="ExercisePicker"
        component={ExercisePickerScreen}
        options={{ title: 'Add exercise' }}
      />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
      <Stack.Screen name="History" component={HistoryScreen} options={{ title: 'History' }} />
      <Stack.Screen
        name="TemplateLibrary"
        component={TemplateLibraryScreen}
        options={{ title: 'Template Library' }}
      />
    </Stack.Navigator>
  );
}
