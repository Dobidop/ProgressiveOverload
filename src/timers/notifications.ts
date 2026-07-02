/**
 * Local-notification plumbing for the rest timer. The OS owns the scheduled alarm,
 * so the "time's up" alert fires even if the app is backgrounded or killed — no
 * background JS process needed (design.md §2).
 *
 * Expo Go (SDK 53+) removed the native push code that expo-notifications loads,
 * which crashes on import. So we NEVER touch expo-notifications in Expo Go: it's
 * lazily `require`d only in a real/dev build. In Expo Go the timer still works with
 * in-app vibration; scheduled background alerts light up once you use a dev build.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const isExpoGo = Constants.executionEnvironment === 'storeClient';

const CHANNEL_ID = 'rest-timer';

type NotificationsModule = typeof import('expo-notifications');
let mod: NotificationsModule | null = null;

/** Lazily load + configure expo-notifications; returns null in Expo Go. */
function getNotifications(): NotificationsModule | null {
  if (isExpoGo) return null;
  if (!mod) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    mod = require('expo-notifications') as NotificationsModule;
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  }
  return mod;
}

/** Idempotent: sets up the Android channel and ensures permission. No-op in Expo Go. */
export async function ensureNotificationSetup(): Promise<boolean> {
  const N = getNotifications();
  if (!N) return false;
  if (Platform.OS === 'android') {
    // No `sound` key -> the channel uses the system default notification sound.
    // Passing the string 'default' would make it look for a bundled custom file.
    await N.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Rest timer',
      importance: N.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 200, 300],
    });
  }
  const current = await N.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await N.requestPermissionsAsync();
  return requested.granted;
}

/** Schedule the "rest complete" alert `seconds` from now. Returns the id to cancel it. */
export async function scheduleRestNotification(
  label: string,
  seconds: number,
): Promise<string | undefined> {
  const N = getNotifications();
  if (!N || seconds <= 0) return undefined;
  return N.scheduleNotificationAsync({
    content: {
      title: 'Rest complete',
      body: `${label} — time for your next set`,
      sound: true, // default sound; a string would be treated as a custom file name
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL_ID,
    },
  });
}

export async function cancelRestNotification(id: string | undefined): Promise<void> {
  const N = getNotifications();
  if (N && id) await N.cancelScheduledNotificationAsync(id);
}
