import { useEffect } from 'react';
import { evaluateDueReminders, type AppNotificationItem, type NotificationPreferences } from '@/features/hud';
import type { MedicationLog, RecoveryCheckIn } from '@/features/clinical';
import type { TaskOrder } from '@/features/wellness';
import { setAmbienceMode, type AmbienceMode } from '@/shared/utils/sound';

export interface UseAppTimersOptions {
  setNow: (date: Date) => void;
  refreshCalm: () => void;
  owlToast: string | null;
  clearOwlToast: () => void;
  ambienceMode: AmbienceMode;
  soundEnabled: boolean;
  showTitleScreen: boolean;
  morningRitualOpen: boolean;
  now: Date;
  todayKey: string;
  medicationLogs: readonly MedicationLog[];
  taskOrders: readonly TaskOrder[];
  calm: number;
  recoveryCheckIns: readonly RecoveryCheckIn[];
  notifications: readonly AppNotificationItem[];
  notificationPrefs: NotificationPreferences;
  pushNotification: (item: AppNotificationItem) => boolean;
  onNewToastNotification: (id: string) => void;
}

export function useAppTimers({
  setNow,
  refreshCalm,
  owlToast,
  clearOwlToast,
  ambienceMode,
  soundEnabled,
  showTitleScreen,
  morningRitualOpen,
  now,
  todayKey,
  medicationLogs,
  taskOrders,
  calm,
  recoveryCheckIns,
  notifications,
  notificationPrefs,
  pushNotification,
  onNewToastNotification,
}: UseAppTimersOptions): void {
  // Periodic wall-clock tick for bedtime & reminder evaluation
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, [setNow]);

  // Keep offline ambience audio in sync with settings
  useEffect(() => {
    setAmbienceMode(ambienceMode, soundEnabled);
  }, [ambienceMode, soundEnabled]);

  // Calm eases toward its load-based target; refresh once now and every minute.
  useEffect(() => {
    refreshCalm();
    const id = window.setInterval(() => refreshCalm(), 60_000);
    return () => window.clearInterval(id);
  }, [refreshCalm]);

  // Auto-dismiss fleeting Owl toast
  useEffect(() => {
    if (!owlToast) return;
    const id = window.setTimeout(clearOwlToast, 5500);
    return () => window.clearTimeout(id);
  }, [owlToast, clearOwlToast]);

  // Background Reminder & Upcoming-Exam Auto-Quiz Evaluator
  useEffect(() => {
    if (showTitleScreen || morningRitualOpen) return;
    const due = evaluateDueReminders({
      now,
      todayKey,
      medicationLogs,
      taskOrders,
      burnoutScore: 40,
      calm,
      morningCheckInDone: recoveryCheckIns.some((r) => r.dateKey === todayKey),
      existingNotifications: notifications,
      prefs: notificationPrefs,
    });
    if (due.length > 0) {
      const first = due[0];
      const added = pushNotification(first);
      if (added) onNewToastNotification(first.id);
    }
  }, [
    now,
    showTitleScreen,
    morningRitualOpen,
    todayKey,
    medicationLogs,
    taskOrders,
    calm,
    recoveryCheckIns,
    notifications,
    notificationPrefs,
    pushNotification,
    onNewToastNotification,
  ]);
}
