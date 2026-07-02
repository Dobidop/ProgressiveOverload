import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../theme';
import { TabsNavigator } from './TabsNavigator';
import { ActiveWorkoutScreen } from '../screens/ActiveWorkoutScreen';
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
    </Stack.Navigator>
  );
}
