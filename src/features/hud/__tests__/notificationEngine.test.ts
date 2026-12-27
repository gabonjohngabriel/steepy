import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_PREFS,
  evaluateDueReminders,
  isWithinQuietHours,
} from '../engine/notificationEngine';

describe('notificationEngine', () => {
  it('handles quiet hours wrapping across midnight', () => {
    const prefs = {
      ...DEFAULT_NOTIFICATION_PREFS,
      quietHoursEnabled: true,
      quietStartHour: 22,
      quietEndHour: 7,
    };
    expect(isWithinQuietHours(new Date('2026-12-27T23:30:00'), prefs)).toBe(true);
    expect(isWithinQuietHours(new Date('2026-12-27T05:15:00'), prefs)).toBe(true);
    expect(isWithinQuietHours(new Date('2026-12-27T14:00:00'), prefs)).toBe(false);
  });

  it('emits due medication, upcoming exam, and burnout break reminders without duplicates', () => {
    const now = new Date('2026-12-27T10:30:00');
    const input = {
      now,
      todayKey: '2026-12-27',
      medicationLogs: [
        {
          id: 'med-1',
          dateKey: '2026-12-27',
          name: 'Losartan',
          dose: '50 mg',
          scheduledTime: '08:00',
          taken: false,
        },
      ],
      taskOrders: [
        {
          eventId: 'ev-1',
          type: 'exam' as const,
          title: 'Biochemistry Midterm',
          due: '2026-12-28T09:00:00',
          moduleId: 'mod-1',
          status: 'open' as const,
        },
      ],
      burnoutScore: 72,
      calm: 38,
      morningCheckInDone: false,
      existingNotifications: [],
      prefs: DEFAULT_NOTIFICATION_PREFS,
    };

    const emitted = evaluateDueReminders(input);
    expect(emitted.some((n) => n.kind === 'medication')).toBe(true);
    expect(emitted.some((n) => n.kind === 'exam_quiz')).toBe(true);
    expect(emitted.some((n) => n.kind === 'burnout_break')).toBe(true);
    expect(emitted.some((n) => n.kind === 'morning_checkin')).toBe(true);

    // Deduplication check
    const secondRun = evaluateDueReminders({
      ...input,
      existingNotifications: emitted,
    });
    expect(secondRun).toHaveLength(0);

    // Quiet hours suppression check
    const quietRun = evaluateDueReminders({
      ...input,
      now: new Date('2026-12-27T23:45:00'),
    });
    expect(quietRun).toHaveLength(0);
  });
});
