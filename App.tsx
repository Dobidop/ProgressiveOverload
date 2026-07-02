import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DbProvider } from './src/db/DbProvider';
import { RestTimerProvider } from './src/timers/RestTimerContext';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <DbProvider>
        <RestTimerProvider>
          <NavigationContainer>
            <RootNavigator />
          </NavigationContainer>
        </RestTimerProvider>
      </DbProvider>
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
