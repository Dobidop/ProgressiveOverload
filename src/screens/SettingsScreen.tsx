import { Alert, StyleSheet, Text } from 'react-native';
import { Screen, SectionLabel, Segmented, TextButton } from '../components/form';
import { colors } from '../theme';
import { resetAllData, resetWorkoutHistory } from '../db/queries';
import { exportBackup, importBackupFromFile } from '../db/backup';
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

  const onExport = async () => {
    try {
      await exportBackup();
    } catch (e) {
      Alert.alert('Export failed', e instanceof Error ? e.message : String(e));
    }
  };

  const onImport = () => {
    Alert.alert(
      'Import backup?',
      'This replaces ALL current data with the contents of the backup file. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Choose file & restore',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await importBackupFromFile();
              if (result === 'ok') {
                Alert.alert(
                  'Restore complete',
                  'Fully close and reopen the app to load the restored data.',
                );
              }
            } catch (e) {
              Alert.alert('Import failed', e instanceof Error ? e.message : String(e));
            }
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

      <SectionLabel>BACKUP</SectionLabel>
      <TextButton title="Export backup (JSON)" onPress={onExport} />
      <TextButton title="Import backup (restore)" tone="danger" onPress={onImport} />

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
