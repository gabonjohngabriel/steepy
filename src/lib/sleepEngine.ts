import type {
  MilestoneProgress,
  SleepQuality,
  SleepSettings,
  WellnessMilestoneId,
} from '../types/wellness';

export const DEFAULT_SLEEP_SETTINGS: SleepSettings = {
  bedtimeHour: 23,
  bedtimeMinute: 0,
  wakeHour: 6,
  wakeMinute: 30,
  curfewEnabled: true,
  judgeOverride: false,
};

export const SLEEP_CHECKIN_CALM_DELTA: Record<SleepQuality, number> = {
  rested: 12,
  okay: 6,
  tired: 4,
};

export const SLEEP_CHECKIN_BEANS = 15;

export const EVENING_WIND_DOWN_WINDOW_MIN = 90;

const MINUTES_PER_DAY = 24 * 60;

function toMinuteOfDay(hour: number, minute: number): number {
  const safeHour = ((Math.floor(hour) % 24) + 24) % 24;
  const safeMin = ((Math.floor(minute) % 60) + 60) % 60;
  return safeHour * 60 + safeMin;
}

/**
 * Returns true if the café should be in Bedtime Curfew lock.
 * Handles both overnight windows (e.g. 23:00 -> 06:30) and same-day windows (e.g. 01:00 -> 07:00).
 * Respects judgeOverride (always unlocks) and simulatedBedtime (locks for demos unless judgeOverride is true).
 */
export function isWithinBedtime(
  now: Date,
  settings: SleepSettings,
  simulatedBedtime?: boolean
): boolean {
  if (settings.judgeOverride) {
    return false;
  }
  if (simulatedBedtime) {
    return true;
  }
  if (!settings.curfewEnabled) {
    return false;
  }

  const nowMin = toMinuteOfDay(now.getHours(), now.getMinutes());
  const bedMin = toMinuteOfDay(settings.bedtimeHour, settings.bedtimeMinute);
  const wakeMin = toMinuteOfDay(settings.wakeHour, settings.wakeMinute);

  if (bedMin === wakeMin) {
    return false;
  }

  if (bedMin > wakeMin) {
    // Overnight wrap (e.g., 23:00 -> 06:30)
    return nowMin >= bedMin || nowMin < wakeMin;
  }

  // Same-day window (e.g., 01:00 -> 07:00)
  return nowMin >= bedMin && nowMin < wakeMin;
}

/**
 * Returns minutes remaining until the configured wake time (0..1439).
 */
export function minutesUntilWake(now: Date, settings: SleepSettings): number {
  const nowMin = toMinuteOfDay(now.getHours(), now.getMinutes());
  const wakeMin = toMinuteOfDay(settings.wakeHour, settings.wakeMinute);
  let diff = wakeMin - nowMin;
  if (diff < 0) {
    diff += MINUTES_PER_DAY;
  }
  return diff;
}

/**
 * Returns true when `now` is within 90 minutes before bedtime (nudges decaf teas & Relax Mode).
 * Handles midnight wrap cleanly (e.g. bedtime 00:30, now 23:15 -> true).
 */
export function isEveningWindDown(now: Date, settings: SleepSettings): boolean {
  const nowMin = toMinuteOfDay(now.getHours(), now.getMinutes());
  const bedMin = toMinuteOfDay(settings.bedtimeHour, settings.bedtimeMinute);
  const minsBeforeBed =
    (bedMin - nowMin + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return minsBeforeBed > 0 && minsBeforeBed <= EVENING_WIND_DOWN_WINDOW_MIN;
}

export function formatMinutesToHoursMins(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export interface MilestoneSnapshot {
  shiftsCompleted: number;
  relaxShiftsCompleted: number;
  breathsCompleted: number;
  notesRead: number;
  sleepCheckInsCount: number;
  bedtimeCurfewEnabled: boolean;
  decorPlacedCount: number;
  totalCupsServed: number;
  claimedMilestones: readonly WellnessMilestoneId[];
  // v5 Steepy Hotel progress fields (optional for backwards compatibility)
  unlockedFloors?: number;
  totalHotelQuizzes?: number;
  hasStudyAndSpa?: boolean;
  hotelStars?: number;
}

export interface MilestoneDefinition {
  id: WellnessMilestoneId;
  category: 'wellness' | 'hotel';
  title: string;
  description: string;
  target: number;
  rewardBeans: number;
  getCurrent: (snapshot: MilestoneSnapshot) => number;
}

export const MILESTONE_DEFINITIONS: readonly MilestoneDefinition[] = [
  // 8 Wellness & Sleep Milestones
  {
    id: 'first_shift',
    category: 'wellness',
    title: 'First Café Shift',
    description: 'Open the café and finish your very first shift.',
    target: 1,
    rewardBeans: 30,
    getCurrent: (s) => s.shiftsCompleted,
  },
  {
    id: 'calm_breather',
    category: 'wellness',
    title: 'Deep Breather',
    description: 'Complete 3 calming breathing breaks to settle your mind.',
    target: 3,
    rewardBeans: 40,
    getCurrent: (s) => s.breathsCompleted,
  },
  {
    id: 'note_reader',
    category: 'wellness',
    title: 'Mindful Reader',
    description: 'Read 3 study or calm & sleep notes during your café visits.',
    target: 3,
    rewardBeans: 35,
    getCurrent: (s) => s.notesRead,
  },
  {
    id: 'bedtime_keeper',
    category: 'wellness',
    title: 'Night Owl Guardian',
    description: 'Keep Bedtime Curfew enabled to protect your nightly rest.',
    target: 1,
    rewardBeans: 25,
    getCurrent: (s) => (s.bedtimeCurfewEnabled ? 1 : 0),
  },
  {
    id: 'morning_check',
    category: 'wellness',
    title: 'Morning Check-In',
    description: 'Log 3 daily sleep quality check-ins.',
    target: 3,
    rewardBeans: 45,
    getCurrent: (s) => s.sleepCheckInsCount,
  },
  {
    id: 'relax_ritual',
    category: 'wellness',
    title: 'Evening Unwind',
    description: 'Complete an untimed Relax Mode wind-down shift.',
    target: 1,
    rewardBeans: 30,
    getCurrent: (s) => s.relaxShiftsCompleted,
  },
  {
    id: 'decor_cozy',
    category: 'wellness',
    title: 'Cozy Decorator',
    description: 'Place 3 decor items around your woodland courtyard.',
    target: 3,
    rewardBeans: 40,
    getCurrent: (s) => s.decorPlacedCount,
  },
  {
    id: 'steady_barista',
    category: 'wellness',
    title: 'Steady Barista',
    description: 'Serve 10 warm cups to your woodland friends.',
    target: 10,
    rewardBeans: 60,
    getCurrent: (s) => s.totalCupsServed,
  },
  // 4 Steepy Hotel Milestones
  {
    id: 'innkeeper_first_floor',
    category: 'hotel',
    title: 'Rising Innkeeper',
    description: 'Expand Steepy Hotel by unlocking Floor 3.',
    target: 3,
    rewardBeans: 50,
    getCurrent: (s) => s.unlockedFloors ?? 2,
  },
  {
    id: 'room_service_scholar',
    category: 'hotel',
    title: 'Room Service Scholar',
    description: 'Answer 3 golden Room Bell study quizzes for staying hotel guests.',
    target: 3,
    rewardBeans: 55,
    getCurrent: (s) => s.totalHotelQuizzes ?? 0,
  },
  {
    id: 'sanctuary_architect',
    category: 'hotel',
    title: 'Sanctuary Architect',
    description: 'Build both a Quiet Study Lounge and a Steam & Breathing Spa.',
    target: 1,
    rewardBeans: 65,
    getCurrent: (s) => (s.hasStudyAndSpa ? 1 : 0),
  },
  {
    id: 'five_star_inn',
    category: 'hotel',
    title: 'Five-Star Woodland Inn',
    description: 'Grow Steepy Hotel into a glowing 5★ sanctuary.',
    target: 5,
    rewardBeans: 100,
    getCurrent: (s) => Math.floor(s.hotelStars ?? 1),
  },
] as const;

export function evaluateMilestones(
  snapshot: MilestoneSnapshot
): MilestoneProgress[] {
  const claimedSet = new Set<WellnessMilestoneId>(snapshot.claimedMilestones);

  return MILESTONE_DEFINITIONS.map((def) => {
    const rawCurrent = Math.max(0, Math.floor(def.getCurrent(snapshot)));
    const current = Math.min(def.target, rawCurrent);
    const completed = rawCurrent >= def.target;
    const claimed = claimedSet.has(def.id);

    return {
      id: def.id,
      category: def.category,
      title: def.title,
      description: def.description,
      current,
      target: def.target,
      rewardBeans: def.rewardBeans,
      completed,
      claimed,
    };
  });
}
