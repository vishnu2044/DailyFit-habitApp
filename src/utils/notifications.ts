import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { ReminderSettings } from '../types/models';

export async function requestNotificationPermission(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    const status = await LocalNotifications.requestPermissions();
    return status.display === 'granted';
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    const res = await window.Notification.requestPermission();
    return res === 'granted';
  }
  return false;
}

export async function syncNativeReminders(reminders: ReminderSettings): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const idsToCancel = [2001, 2002, 2003, 2004, 2005];
  await LocalNotifications.cancel({
    notifications: idsToCancel.map((id) => ({ id }))
  });

  const notifications: Array<{
    id: number;
    title: string;
    body: string;
    schedule: { on: { hour: number; minute: number }; repeats: boolean };
  }> = [];

  if (reminders.wakeEnabled) {
    notifications.push({
      id: 2001,
      title: 'Wake-up routine',
      body: 'Good morning! Log your wake-up time when ready.',
      schedule: {
        on: { hour: Math.floor(reminders.wakeMinutes / 60), minute: reminders.wakeMinutes % 60 },
        repeats: true
      }
    });
  }
  if (reminders.waterEnabled) {
    notifications.push({
      id: 2002,
      title: 'Hydration check',
      body: 'Remember to log your water intake in DailyFit.',
      schedule: { on: { hour: 11, minute: 0 }, repeats: true }
    });
  }
  if (reminders.mealEnabled) {
    notifications.push({
      id: 2003,
      title: 'Meal check-in',
      body: 'Record your meals in DailyFit when convenient.',
      schedule: { on: { hour: 13, minute: 0 }, repeats: true }
    });
  }
  if (reminders.workoutEnabled) {
    notifications.push({
      id: 2004,
      title: 'Workout routine',
      body: 'Time for your planned movement or rest check-in.',
      schedule: {
        on: { hour: Math.floor(reminders.workoutMinutes / 60), minute: reminders.workoutMinutes % 60 },
        repeats: true
      }
    });
  }
  if (reminders.sleepEnabled) {
    notifications.push({
      id: 2005,
      title: 'Sleep routine',
      body: 'Winding down for sleep.',
      schedule: {
        on: { hour: Math.floor(reminders.sleepMinutes / 60), minute: reminders.sleepMinutes % 60 },
        repeats: true
      }
    });
  }

  if (notifications.length > 0) {
    await LocalNotifications.schedule({ notifications });
  }
}

