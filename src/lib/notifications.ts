import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { PlannedReminder } from '@/logic/reminders';

/**
 * Android fixes a channel's sound when the channel is first created, so changing the chime later needs a new id.
 * The sound file is bundled by the expo-notifications config plugin (see app.json).
 */
export const CHANNEL_ID = 'quest-reminders-v1';
const SOUND = 'quest_chime.wav';
/** Android has no hard cap, but keeping the queue short keeps rescheduling fast and predictable. */
const MAX_SCHEDULED = 40;

let configured = false;

/** Safe to call repeatedly; never throws. */
export async function setupNotifications(): Promise<void> {
  if (configured || Platform.OS !== 'android') return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Quest reminders',
      description: 'Streak nudges and quests that are due',
      importance: AndroidImportance.HIGH,
      sound: SOUND,
      vibrationPattern: [0, 180, 90, 180],
      lightColor: '#22E4FF',
      enableVibrate: true,
    });
    configured = true;
  } catch (e) {
    console.warn('[notifications] setup failed:', e);
  }
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export async function getPermission(): Promise<PermissionState> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

/** Shows the Android 13+ permission prompt if it has not been answered yet. */
export async function requestPermission(): Promise<PermissionState> {
  try {
    await setupNotifications(); // Android 13 only prompts once a channel exists
    const p = await Notifications.requestPermissionsAsync();
    return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
  } catch (e) {
    console.warn('[notifications] permission request failed:', e);
    return 'denied';
  }
}

/** Replaces everything that was scheduled with `plan`. Idempotent; failures are logged, never thrown. */
export async function applyReminders(plan: readonly PlannedReminder[]): Promise<number> {
  if (Platform.OS !== 'android') return 0;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (plan.length === 0) return 0;
    await setupNotifications();
    if ((await getPermission()) !== 'granted') return 0;
    let n = 0;
    for (const r of plan.slice(0, MAX_SCHEDULED)) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.key,
        content: { title: r.title, body: r.body, sound: SOUND, color: '#22E4FF' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL_ID },
      });
      n++;
    }
    return n;
  } catch (e) {
    console.warn('[notifications] scheduling failed:', e);
    return 0;
  }
}

/** Fires one immediately so the user can hear the chime (used by the "Test" button). */
export async function sendTestNotification(): Promise<boolean> {
  try {
    await setupNotifications();
    if ((await getPermission()) !== 'granted') return false;
    await Notifications.scheduleNotificationAsync({
      content: { title: '⚔️ Quest Log', body: 'Reminders are working. Your streak is safe… for now.', sound: SOUND, color: '#22E4FF' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: CHANNEL_ID },
    });
    return true;
  } catch (e) {
    console.warn('[notifications] test failed:', e);
    return false;
  }
}
