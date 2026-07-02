import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { colors } from '../theme';
import { HomeScreen } from '../screens/HomeScreen';
import { ProgramsScreen } from '../screens/ProgramsScreen';
import { GraphsScreen } from '../screens/GraphsScreen';
import { BankScreen } from '../screens/BankScreen';

/** Bottom-tab param list. History is a sub-screen, not a tab (docs/wireframes.md). */
export type RootTabParamList = {
  Home: undefined;
  Programs: undefined;
  Graphs: undefined;
  Bank: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const ICONS: Record<keyof RootTabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'home-outline',
  Programs: 'barbell-outline',
  Graphs: 'stats-chart-outline',
  Bank: 'library-outline',
};

export function RootNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={ICONS[route.name]} color={color} size={size} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Programs" component={ProgramsScreen} />
      <Tab.Screen name="Graphs" component={GraphsScreen} />
      <Tab.Screen name="Bank" component={BankScreen} />
    </Tab.Navigator>
  );
}
