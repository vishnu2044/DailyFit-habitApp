import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { Habit, ReminderSettings } from '../types/models';

const CHANNEL_ID = 'dailyfit_reminders';

export const WATER_REMINDER_TIMES: Array<{ hour: number; minute: number; label: string }> = [
  { hour: 9, minute: 0, label: '9:00 AM' },
  { hour: 11, minute: 30, label: '11:30 AM' },
  { hour: 14, minute: 0, label: '2:00 PM' },
  { hour: 16, minute: 30, label: '4:30 PM' },
  { hour: 19, minute: 0, label: '7:00 PM' },
  { hour: 21, minute: 0, label: '9:00 PM' }
];

async function ensureChannelAndPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'DailyFit Reminders',
      description: 'Daily habit, water, meal, workout, and sleep reminders',
      importance: 4,
      visibility: 1
    });
  } catch {
    // Channel may already exist or not supported on older OS
  }
  const perm = await LocalNotifications.checkPermissions();
  if (perm.display === 'granted') return true;
  const req = await LocalNotifications.requestPermissions();
  return req.display === 'granted';
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    return ensureChannelAndPermission();
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    const res = await window.Notification.requestPermission();
    return res === 'granted';
  }
  return false;
}

export async function syncNativeReminders(reminders: ReminderSettings): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const anyEnabled =
    reminders.wakeEnabled ||
    reminders.waterEnabled ||
    reminders.mealEnabled ||
    reminders.workoutEnabled ||
    reminders.sleepEnabled;

  const idsToCancel = [2001, 2003, 2004, 2005, 2101, 2102, 2103, 2104, 2105, 2106];
  await LocalNotifications.cancel({
    notifications: idsToCancel.map((id) => ({ id }))
  });

  if (!anyEnabled) return;
  const granted = await ensureChannelAndPermission();
  if (!granted) return;

  const notifications: Array<{
    id: number;
    title: string;
    body: string;
    channelId: string;
    schedule: { on: { hour: number; minute: number }; repeats: boolean; allowWhileIdle: boolean };
  }> = [];

  if (reminders.wakeEnabled) {
    notifications.push({
      id: 2001,
      title: 'Wake-up routine',
      body: 'Good morning! Log your wake-up time when ready.',
      channelId: CHANNEL_ID,
      schedule: {
        on: { hour: Math.floor(reminders.wakeMinutes / 60), minute: reminders.wakeMinutes % 60 },
        repeats: true,
        allowWhileIdle: true
      }
    });
  }
  if (reminders.waterEnabled) {
    WATER_REMINDER_TIMES.forEach((slot, idx) => {
      notifications.push({
        id: 2101 + idx,
        title: 'Drink Water',
        body: `Hydration check (${slot.label}) — log a glass of water in DailyFit.`,
        channelId: CHANNEL_ID,
        schedule: {
          on: { hour: slot.hour, minute: slot.minute },
          repeats: true,
          allowWhileIdle: true
        }
      });
    });
  }
  if (reminders.mealEnabled) {
    notifications.push({
      id: 2003,
      title: 'Meal check-in',
      body: 'Record your meals in DailyFit when convenient.',
      channelId: CHANNEL_ID,
      schedule: { on: { hour: 13, minute: 0 }, repeats: true, allowWhileIdle: true }
    });
  }
  if (reminders.workoutEnabled) {
    notifications.push({
      id: 2004,
      title: 'Workout routine',
      body: 'Time for your planned movement or rest check-in.',
      channelId: CHANNEL_ID,
      schedule: {
        on: { hour: Math.floor(reminders.workoutMinutes / 60), minute: reminders.workoutMinutes % 60 },
        repeats: true,
        allowWhileIdle: true
      }
    });
  }
  if (reminders.sleepEnabled) {
    notifications.push({
      id: 2005,
      title: 'Sleep routine',
      body: 'Winding down for sleep.',
      channelId: CHANNEL_ID,
      schedule: {
        on: { hour: Math.floor(reminders.sleepMinutes / 60), minute: reminders.sleepMinutes % 60 },
        repeats: true,
        allowWhileIdle: true
      }
    });
  }

  if (notifications.length > 0) {
    await LocalNotifications.schedule({ notifications });
  }
}

export async function syncHabitNotifications(habits: Habit[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const pending = await LocalNotifications.getPending();
  const habitIds = pending.notifications.filter((n) => n.id >= 5000).map((n) => ({ id: n.id }));
  if (habitIds.length > 0) {
    await LocalNotifications.cancel({ notifications: habitIds });
  }

  const toSchedule = habits.filter(
    (h) => h.is_active && !h.is_archived && h.reminder_enabled && h.reminder_time_minutes != null
  );
  if (toSchedule.length === 0) return;

  const granted = await ensureChannelAndPermission();
  if (!granted) return;

  await LocalNotifications.schedule({
    notifications: toSchedule.map((h) => {
      const mins = h.reminder_time_minutes ?? 8 * 60;
      return {
        id: 5000 + h.id,
        title: h.name,
        body: h.description || 'DailyFit habit reminder',
        channelId: CHANNEL_ID,
        schedule: {
          on: { hour: Math.floor(mins / 60), minute: mins % 60 },
          repeats: true,
          allowWhileIdle: true
        }
      };
    })
  });
}
