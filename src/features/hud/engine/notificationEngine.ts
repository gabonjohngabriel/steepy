import type  { TaskOrder } from '@/features/wellness/types';
import type  { AppNotificationItem, NotificationPreferences } from '@/features/hud/types';
import type  { MedicationLog } from '@/features/clinical/types';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  inAppEnabled: true,
  browserEnabled: false,
  quietHoursEnabled: true,
  quietStartHour: 22,
  quietEndHour: 7,
};

/**
 * Returns true when `now` falls inside the user's configured quiet hours.
 * Handles ranges that wrap across midnight (e.g. 22 -> 7).
 */
export function isWithinQuietHours(
  now: Date,
  prefs: NotificationPreferences
): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const hour = now.getHours();
  const start = ((prefs.quietStartHour % 24) + 24) % 24;
  const end = ((prefs.quietEndHour % 24) + 24) % 24;
  if (start === end) return false;
  if (start < end) {
    return hour >= start && hour < end;
  }
  return hour >= start || hour < end;
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.Notification !== 'undefined';
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function dispatchBrowserNotification(
  item: AppNotificationItem,
  prefs: NotificationPreferences,
  now: Date = new Date()
): boolean {
  if (!prefs.browserEnabled) return false;
  if (isWithinQuietHours(now, prefs)) return false;
  if (!isBrowserNotificationSupported()) return false;
  if (window.Notification.permission !== 'granted') return false;

  try {
    new window.Notification(item.title, {
      body: item.body,
      tag: item.id,
    });
    return true;
  } catch {
    return false;
  }
}

export interface EvaluateRemindersInput {
  now: Date;
  todayKey: string;
  medicationLogs: readonly MedicationLog[];
  taskOrders: readonly TaskOrder[];
  burnoutScore: number;
  calm: number;
  morningCheckInDone: boolean;
  existingNotifications: readonly AppNotificationItem[];
  prefs: NotificationPreferences;
  availableQuizEventIds?: ReadonlySet<string>;
}

function parseMinutes(hhmm: string): number | null {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

/**
 * Pure reminder evaluator returning newly due non-duplicate notifications.
 * Respects quiet hours and never punishes missed reminders.
 */
export function evaluateDueReminders(
  input: EvaluateRemindersInput
): AppNotificationItem[] {
  const {
    now,
    todayKey,
    medicationLogs,
    taskOrders,
    burnoutScore,
    calm,
    morningCheckInDone,
    existingNotifications,
    prefs,
    availableQuizEventIds,
  } = input;

  if (!prefs.inAppEnabled && !prefs.browserEnabled) return [];
  if (isWithinQuietHours(now, prefs)) return [];

  const existingById = new Map(existingNotifications.map((n) => [n.id, n]));
  const nowMs = now.getTime();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const created: AppNotificationItem[] = [];

  const canEmit = (id: string): boolean => {
    const existing = existingById.get(id);
    if (!existing) return true;
    if (existing.snoozedUntil && existing.snoozedUntil <= nowMs && !existing.read) {
      return false; // Already in inbox; UI surfaces snoozed reminder
    }
    return false;
  };

  // 1. Due medication reminders for today
  for (const med of medicationLogs) {
    if (med.dateKey !== todayKey || med.taken) continue;
    const dueMinutes = parseMinutes(med.scheduledTime);
    if (dueMinutes === null || dueMinutes > nowMinutes) continue;
    const notifId = `med-due-${med.id}-${todayKey}`;
    if (!canEmit(notifId)) continue;
    created.push({
      id: notifId,
      kind: 'medication',
      title: `Time for ${med.name}`,
      body: `${med.dose ? `${med.dose} · ` : ''}Scheduled ${med.scheduledTime}${
        med.withFood ? ' (take with food)' : ''
      }. No guilt if slightly late!`,
      createdAt: now.toISOString(),
      read: false,
      actionLabel: 'Mark Taken',
      meta: { medId: med.id, medName: med.name },
    });
  }

  // 2. Approaching exam/quiz nudges (within 72h)
  const seventyTwoHoursMs = 72 * 3600_000;
  const upcomingQuizTask = taskOrders.find((t) => {
    if (t.status !== 'open') return false;
    if (t.type !== 'exam' && t.type !== 'quiz' && t.type !== 'review') {
      return false;
    }
    const dueMs = new Date(t.due).getTime();
    if (!Number.isFinite(dueMs)) return false;
    return dueMs >= nowMs - 2 * 3600_000 && dueMs <= nowMs + seventyTwoHoursMs;
  });

  if (upcomingQuizTask) {
    const notifId = `exam-nudge-${upcomingQuizTask.eventId}-${todayKey}`;
    if (canEmit(notifId)) {
      const hasLinked =
        availableQuizEventIds?.has(upcomingQuizTask.eventId) ??
        Boolean(upcomingQuizTask.moduleId);
      created.push({
        id: notifId,
        kind: 'exam_quiz',
        title: `Upcoming ${upcomingQuizTask.type}: ${upcomingQuizTask.title}`,
        body: hasLinked
          ? 'Ready for 1 gentle Gemini recall question from your attached module? Skippable anytime.'
          : 'Coming up soon — attach a module file in Schedule to unlock gentle auto-quizzes.',
        createdAt: now.toISOString(),
        read: false,
        actionLabel: hasLinked ? 'Take 1-Q Quiz' : 'Open Schedule',
        meta: {
          eventId: upcomingQuizTask.eventId,
          ...(upcomingQuizTask.moduleId
            ? { moduleId: upcomingQuizTask.moduleId }
            : {}),
        },
      });
    }
  }

  // 3. Burnout / Low-Calm micro-break prompt
  if (burnoutScore >= 65 || calm < 45) {
    const notifId = `burnout-break-${todayKey}-${Math.floor(now.getHours() / 3)}`;
    if (canEmit(notifId)) {
      created.push({
        id: notifId,
        kind: 'burnout_break',
        title: 'Gentle 60s breath break?',
        body: 'Your load looks heavy right now. A 1-minute cyclic sigh restores Calm with zero progress lost.',
        createdAt: now.toISOString(),
        read: false,
        actionLabel: 'Breathe 60s',
      });
    }
  }

  // 4. Morning Recovery Check-In reminder (after 8am)
  if (!morningCheckInDone && now.getHours() >= 8 && now.getHours() < 20) {
    const notifId = `morning-checkin-${todayKey}`;
    if (canEmit(notifId)) {
      created.push({
        id: notifId,
        kind: 'morning_checkin',
        title: 'Good morning — gentle check-in ready',
        body: 'Mark 1 small recovery milestone and note what feels difficult today.',
        createdAt: now.toISOString(),
        read: false,
        actionLabel: 'Open Check-In',
      });
    }
  }

  return created;
}
