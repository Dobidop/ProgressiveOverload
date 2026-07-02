import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DbProvider } from './src/db/DbProvider';
import { SettingsProvider } from './src/settings/SettingsContext';
import { RestTimerProvider } from './src/timers/RestTimerContext';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <DbProvider>
        <SettingsProvider>
          <RestTimerProvider>
            <NavigationContainer>
              <RootNavigator />
            </NavigationContainer>
          </RestTimerProvider>
        </SettingsProvider>
      </DbProvider>
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
