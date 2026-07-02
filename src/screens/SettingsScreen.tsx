import { Alert, StyleSheet, Text } from 'react-native';
import { Screen, SectionLabel, Segmented, TextButton } from '../components/form';
import { colors } from '../theme';
import { resetAllData, resetWorkoutHistory } from '../db/queries';
import { useSettings } from '../settings/SettingsContext';

export function SettingsScreen() {
  const { units, setUnits } = useSettings();

  const confirmResetHistory = () => {
    Alert.alert(
      'Reset workout history?',
      'Deletes all logged sessions and sets. Your programs, days and exercises are kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await resetWorkoutHistory();
            Alert.alert('Done', 'Workout history cleared.');
          },
        },
      ],
    );
  };

  const confirmResetAll = () => {
    Alert.alert(
      'Reset ALL data?',
      'Wipes everything — programs, history and custom exercises — and restores the starter program and exercise bank. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Erase everything',
          style: 'destructive',
          onPress: async () => {
            await resetAllData();
            Alert.alert('Done', 'All data reset to a fresh start.');
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <SectionLabel>UNITS</SectionLabel>
      <Segmented
        options={[
          { label: 'kg', value: 'kg' },
          { label: 'lb', value: 'lb' },
        ]}
        value={units}
        onChange={setUnits}
      />
      <Text style={styles.note}>
        Changes the unit label only; existing logged numbers are not converted.
      </Text>

      <SectionLabel>DATA</SectionLabel>
      <TextButton title="Reset workout history" tone="danger" onPress={confirmResetHistory} />
      <TextButton title="Reset all data" tone="danger" onPress={confirmResetAll} />

      <SectionLabel>ABOUT</SectionLabel>
      <Text style={styles.note}>Progressive Overload — v0.1.0</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 12, color: colors.textMuted },
});
