export type AppNotificationKind =
  | 'medication'
  | 'exam_quiz'
  | 'burnout_break'
  | 'morning_checkin';

export interface AppNotificationItem {
  id: string;
  kind: AppNotificationKind;
  title: string;
  body: string;
  /** ISO timestamp */
  createdAt: string;
  read: boolean;
  /** Optional epoch ms until which a reminder is snoozed */
  snoozedUntil?: number;
  actionLabel?: string;
  /** Optional structured payload (e.g., medId, eventId, moduleId) */
  meta?: Record<string, string>;
}

export interface NotificationPreferences {
  inAppEnabled: boolean;
  browserEnabled: boolean;
  quietHoursEnabled: boolean;
  quietStartHour: number;
  quietEndHour: number;
}
