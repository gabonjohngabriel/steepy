import type {
  BurnoutDriver,
  BurnoutSnapshot,
  BurnoutZone,
  CalendarEvent,
  DailyLoadPoint,
  PreTaskRecommendation,
  PulseCalibration,
  ResearchCitation,
} from '../types/burnout';
import type { BreathingSession, GratitudeNote } from '../types/wellness';

export const BURNOUT_RESEARCH_CITATIONS: Record<string, ResearchCitation> = {
  madigan2020: {
    id: 'madigan2020',
    shortAuthorYear: 'Madigan & Curran (2020)',
    title:
      'Does Burnout Affect Academic Achievement? A Meta-Analysis of over 100,000 Students',
    year: 2020,
    doiUrl: 'https://doi.org/10.1007/s10648-020-09533-1',
    openAlexUrl: 'https://openalex.org/W3019559272',
    takeaway:
      'Across 100,000+ students, sustained academic burnout measurably lowers performance and retention when workload outpaces recovery.',
  },
  liu2023: {
    id: 'liu2023',
    shortAuthorYear: 'Liu et al. (2023)',
    title:
      'Factors associated with academic burnout and its prevalence among university students: a cross-sectional study',
    year: 2023,
    doiUrl: 'https://doi.org/10.1186/s12909-023-04316-y',
    openAlexUrl: 'https://openalex.org/W4372342011',
    takeaway:
      'Heavy academic schedules and disrupted late-night sleep routines are leading predictors of university student burnout.',
  },
  barbayannis2022: {
    id: 'barbayannis2022',
    shortAuthorYear: 'Barbayannis et al. (2022)',
    title:
      'Academic Stress and Mental Well-Being in College Students: Correlations, Affected Groups, and COVID-19',
    year: 2022,
    doiUrl: 'https://doi.org/10.3389/fpsyg.2022.886344',
    openAlexUrl: 'https://openalex.org/W4281400032',
    takeaway:
      'Concentrated academic stress during exams and clustered deadlines strongly correlates with lower mental well-being.',
  },
  albulescu2022: {
    id: 'albulescu2022',
    shortAuthorYear: 'Albulescu et al. (2022)',
    title:
      '"Give me a break!" A systematic review and meta-analysis on the efficacy of micro-breaks for increasing well-being and performance',
    year: 2022,
    doiUrl: 'https://doi.org/10.1371/journal.pone.0272460',
    openAlexUrl: 'https://openalex.org/W4293787697',
    takeaway:
      'Brief micro-breaks of 2–10 minutes between back-to-back tasks significantly restore vigor and reduce cognitive fatigue.',
  },
  fincham2023: {
    id: 'fincham2023',
    shortAuthorYear: 'Fincham et al. (2023)',
    title:
      'Effect of breathwork on stress and mental health: A meta-analysis of randomised-controlled trials',
    year: 2023,
    doiUrl: 'https://doi.org/10.1038/s41598-022-27247-y',
    openAlexUrl: 'https://openalex.org/W4313894187',
    takeaway:
      'Randomized controlled trials confirm that structured breathwork produces significant reductions in stress and anxiety.',
  },
  sighing2026: {
    id: 'sighing2026',
    shortAuthorYear: 'Cyclic Sighing EMI Study (2026)',
    title:
      'Simply breathing anxiety away? A pilot, just-in-time ecological momentary intervention study of one-minute cyclic sighing versus box breathing as tools for acute anxiety reduction and attention promotion in real life',
    year: 2026,
    doiUrl: 'https://doi.org/10.1080/10615806.2026.2659809',
    openAlexUrl: 'https://openalex.org/W7154911959',
    takeaway:
      'Just-in-time 1-minute cyclic sighing rapidly lowers acute pre-task anxiety and sharpens attention in real-world settings.',
  },
};

export interface BurnoutEngineInput {
  events: readonly CalendarEvent[];
  breathingSessions: readonly BreathingSession[];
  gratitudeNotes: readonly GratitudeNote[];
  totalCupsServed: number;
  calibration: PulseCalibration | null;
  now?: Date;
}

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getLocalDayBounds(date: Date): { startMs: number; endMs: number } {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0);
  return { startMs: start.getTime(), endMs: end.getTime() };
}

function isLateNightEvent(start: Date, end: Date): boolean {
  const startHour = start.getHours() + start.getMinutes() / 60;
  const endHour = end.getHours() + end.getMinutes() / 60;
  const crossesMidnight =
    start.getFullYear() !== end.getFullYear() ||
    start.getMonth() !== end.getMonth() ||
    start.getDate() !== end.getDate();

  return startHour >= 21 || startHour < 7 || endHour >= 21.5 || crossesMidnight;
}

interface ParsedEvent {
  event: CalendarEvent;
  start: Date;
  end: Date;
  startMs: number;
  endMs: number;
}

function parseValidEvents(events: readonly CalendarEvent[]): ParsedEvent[] {
  const parsed: ParsedEvent[] = [];
  for (const event of events) {
    const start = new Date(event.startIso);
    const end = new Date(event.endIso);
    const startMs = start.getTime();
    const endMs = end.getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      continue;
    }
    parsed.push({ event, start, end, startMs, endMs });
  }
  return parsed.sort((a, b) => a.startMs - b.startMs);
}

function getDayEvents(
  parsedEvents: readonly ParsedEvent[],
  dayDate: Date
): ParsedEvent[] {
  const { startMs, endMs } = getLocalDayBounds(dayDate);
  return parsedEvents.filter((item) => item.endMs > startMs && item.startMs < endMs);
}

function computeDayScheduledHours(
  dayEvents: readonly ParsedEvent[],
  dayDate: Date
): number {
  const { startMs, endMs } = getLocalDayBounds(dayDate);
  let totalMs = 0;
  for (const item of dayEvents) {
    const clampedStart = Math.max(item.startMs, startMs);
    const clampedEnd = Math.min(item.endMs, endMs);
    if (clampedEnd > clampedStart) {
      totalMs += clampedEnd - clampedStart;
    }
  }
  return Math.min(24, Math.round((totalMs / (60 * 60 * 1000)) * 10) / 10);
}

function computeBackToBackCount(dayEvents: readonly ParsedEvent[]): number {
  if (dayEvents.length < 2) return 0;
  let count = 0;
  for (let i = 1; i < dayEvents.length; i += 1) {
    const prev = dayEvents[i - 1];
    const curr = dayEvents[i];
    const gapMinutes = (curr.startMs - prev.endMs) / (60 * 1000);
    if (gapMinutes < 15) {
      count += 1;
    }
  }
  return count;
}

function mapScoreToZone(score: number): BurnoutZone {
  if (score >= 80) return 'Overload';
  if (score >= 60) return 'Strained';
  if (score >= 35) return 'Warming';
  return 'Steady';
}

function getCalibrationDelta(calibration: PulseCalibration | null): number {
  if (calibration === 'lighter') return -12;
  if (calibration === 'heavier') return 12;
  return 0;
}

function computeDailyHoursContribution(hours: number): number {
  if (hours > 8) {
    return Math.min(30, 24 + Math.round((hours - 8) * 2));
  }
  if (hours > 6) {
    return 14 + Math.round((hours - 6) * 5);
  }
  if (hours > 4) {
    return 7 + Math.round((hours - 4) * 3.5);
  }
  return Math.round(hours * 1.5);
}

function buildHeadline(
  zone: BurnoutZone,
  highStakes48h: number,
  backToBackCountToday: number,
  lateNightBlocksThisWeek: number
): string {
  if (zone === 'Overload') {
    if (highStakes48h >= 2) {
      return 'High-stakes exam and deadline clustering is pushing your schedule into Overload — protect micro-breaks now.';
    }
    return 'Sustained schedule density and late blocks are in the Overload zone — step back for a restorative pause.';
  }
  if (zone === 'Strained') {
    if (backToBackCountToday >= 2) {
      return 'Back-to-back blocks are tightening your margin today — weave a short breath or tea reset between sessions.';
    }
    if (lateNightBlocksThisWeek >= 2) {
      return 'Late-night work blocks are eroding recovery — lighten tonight’s wind-down where you can.';
    }
    return 'Your calendar load is elevated — small, deliberate pauses will keep focus steady.';
  }
  if (zone === 'Warming') {
    return 'Schedule intensity is warming up — a few timed micro-breaks will keep pressure from compounding.';
  }
  return 'Your calendar pace looks steady today — a gentle tea pause helps maintain this rhythm.';
}

function buildNextTaskRecommendation(
  upcomingEvents: readonly ParsedEvent[],
  nowMs: number,
  backToBackCountToday: number,
  score: number
): PreTaskRecommendation | null {
  const next = upcomingEvents[0];
  if (!next) return null;

  const minutesUntil = Math.max(1, Math.round((next.startMs - nowMs) / (60 * 1000)));
  const isHighStakes =
    next.event.category === 'exam' || next.event.category === 'deadline';

  if (isHighStakes && minutesUntil <= 90) {
    return {
      event: next.event,
      minutesUntil,
      urgency: 'high',
      ritualTitle: '1-Minute Pre-Task Cyclic Sigh',
      ritualSummary: `${next.event.title} starts in ${minutesUntil} min. Two quick inhales through the nose and a slow exhale can rapidly lower acute pre-task anxiety.`,
      actionTarget: 'breathe',
      citationId: 'sighing2026',
    };
  }

  if (isHighStakes) {
    return {
      event: next.event,
      minutesUntil,
      urgency: 'prep',
      ritualTitle: 'Guided Breath Reset Before Focus',
      ritualSummary: `${next.event.title} is coming up in ${minutesUntil} min. A brief guided breathing session steadies focus before high-stakes work.`,
      actionTarget: 'breathe',
      citationId: 'fincham2023',
    };
  }

  if (minutesUntil <= 60 || backToBackCountToday >= 2) {
    return {
      event: next.event,
      minutesUntil,
      urgency: 'prep',
      ritualTitle: '5-Minute Tea Micro-Break',
      ritualSummary: `${next.event.title} begins in ${minutesUntil} min. Step away from screens and steep a warm cup to restore cognitive vigor.`,
      actionTarget: 'brew',
      citationId: 'albulescu2022',
    };
  }

  if (score >= 60) {
    return {
      event: next.event,
      minutesUntil,
      urgency: 'prep',
      ritualTitle: 'Unload Clutter in the Worry Jar',
      ritualSummary: `Before ${next.event.title} in ${minutesUntil} min, park any lingering mental tabs in the jar so your mind enters clear.`,
      actionTarget: 'jar',
      citationId: 'barbayannis2022',
    };
  }

  return {
    event: next.event,
    minutesUntil,
    urgency: 'calm',
    ritualTitle: 'Gentle Steep Before Next Block',
    ritualSummary: `You have ${minutesUntil} min before ${next.event.title}. Enjoy an unhurried cup to keep your day feeling grounded.`,
    actionTarget: 'brew',
    citationId: 'albulescu2022',
  };
}

export function computeBurnoutSnapshot(
  params: BurnoutEngineInput
): BurnoutSnapshot {
  const now = params.now ?? new Date();
  const nowMs = now.getTime();
  const parsedEvents = parseValidEvents(params.events);

  const todayEvents = getDayEvents(parsedEvents, now);
  const totalScheduledHoursToday = computeDayScheduledHours(todayEvents, now);
  const backToBackCountToday = computeBackToBackCount(todayEvents);

  const weekStartMs = nowMs - 6 * 24 * 60 * 60 * 1000;
  const weekEndMs = nowMs + 2 * 24 * 60 * 60 * 1000;
  const lateNightBlocksThisWeek = parsedEvents.filter(
    (item) =>
      item.startMs >= weekStartMs &&
      item.startMs <= weekEndMs &&
      isLateNightEvent(item.start, item.end)
  ).length;

  const highStakes48hEndMs = nowMs + 48 * 60 * 60 * 1000;
  const highStakes48hStartMs = nowMs - 2 * 60 * 60 * 1000;
  const highStakes48hCount = parsedEvents.filter(
    (item) =>
      (item.event.category === 'exam' || item.event.category === 'deadline') &&
      item.startMs >= highStakes48hStartMs &&
      item.startMs <= highStakes48hEndMs
  ).length;

  // Recovery minutes over the last 7 days
  const sevenDaysAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  const breathingSecondsThisWeek = params.breathingSessions.reduce((sum, s) => {
    const ts = new Date(s.timestamp).getTime();
    if (!Number.isNaN(ts) && ts >= sevenDaysAgoMs && ts <= nowMs + 60 * 1000) {
      return sum + Math.max(0, s.durationSec);
    }
    return sum;
  }, 0);

  const gratitudeCountThisWeek = params.gratitudeNotes.filter((n) => {
    const ts = new Date(n.timestamp).getTime();
    return !Number.isNaN(ts) && ts >= sevenDaysAgoMs && ts <= nowMs + 60 * 1000;
  }).length;

  const cupPauseMinutes = Math.min(20, Math.max(0, params.totalCupsServed) * 2);
  const recoveryMinutesThisWeek = Math.round(
    breathingSecondsThisWeek / 60 + gratitudeCountThisWeek * 2 + cupPauseMinutes
  );

  // Score calculation (0..100)
  const baseScore = parsedEvents.length === 0 ? 10 : 14;
  const hoursContribution = computeDailyHoursContribution(totalScheduledHoursToday);
  const backToBackContribution = Math.min(24, backToBackCountToday * 9);
  const lateNightContribution = Math.min(22, lateNightBlocksThisWeek * 8);
  const highStakesContribution = Math.min(28, highStakes48hCount * 10);
  const recoveryOffset = Math.min(24, Math.round(recoveryMinutesThisWeek * 1.0));
  const calibrationDelta = getCalibrationDelta(params.calibration);

  const rawScore =
    baseScore +
    hoursContribution +
    backToBackContribution +
    lateNightContribution +
    highStakesContribution -
    recoveryOffset +
    calibrationDelta;

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const zone = mapScoreToZone(score);
  const headline = buildHeadline(
    zone,
    highStakes48hCount,
    backToBackCountToday,
    lateNightBlocksThisWeek
  );

  // Drivers
  const drivers: BurnoutDriver[] = [];

  if (highStakes48hCount > 0) {
    drivers.push({
      id: 'high-stakes-cluster',
      label: 'Exam & Deadline Cluster',
      detail: `${highStakes48hCount} high-stakes ${highStakes48hCount === 1 ? 'milestone' : 'milestones'} within the next 48 hours.`,
      severity: highStakes48hCount >= 3 ? 'high' : highStakes48hCount >= 2 ? 'medium' : 'low',
      citationId: 'barbayannis2022',
    });
  }

  if (backToBackCountToday > 0) {
    drivers.push({
      id: 'back-to-back-density',
      label: 'Back-to-Back Transitions',
      detail: `${backToBackCountToday} tight ${backToBackCountToday === 1 ? 'transition' : 'transitions'} (<15 min buffer) on today's schedule.`,
      severity: backToBackCountToday >= 3 ? 'high' : backToBackCountToday >= 2 ? 'medium' : 'low',
      citationId: 'albulescu2022',
    });
  }

  if (lateNightBlocksThisWeek > 0) {
    drivers.push({
      id: 'late-night-blocks',
      label: 'Late-Night Schedule Load',
      detail: `${lateNightBlocksThisWeek} ${lateNightBlocksThisWeek === 1 ? 'block' : 'blocks'} running after 9:00 PM or before 7:00 AM this week.`,
      severity: lateNightBlocksThisWeek >= 3 ? 'high' : lateNightBlocksThisWeek >= 2 ? 'medium' : 'low',
      citationId: 'liu2023',
    });
  }

  if (totalScheduledHoursToday > 6) {
    drivers.push({
      id: 'heavy-daily-hours',
      label: 'Heavy Daily Hours',
      detail: `${totalScheduledHoursToday.toFixed(1)} hours scheduled today, leaving slim recovery margin.`,
      severity: totalScheduledHoursToday > 8 ? 'high' : 'medium',
      citationId: 'madigan2020',
    });
  }

  if (recoveryMinutesThisWeek < 6 && parsedEvents.length > 0) {
    drivers.push({
      id: 'low-recovery-pauses',
      label: 'Low Recovery Pauses',
      detail: `Only ${recoveryMinutesThisWeek} min of logged breathing, reflection, or tea pauses this week.`,
      severity: score >= 60 ? 'high' : 'medium',
      citationId: 'fincham2023',
    });
  }

  if (drivers.length === 0) {
    drivers.push({
      id: 'steady-pace',
      label: 'Balanced Schedule Rhythm',
      detail: 'No back-to-back crunches or late-night spikes detected right now.',
      severity: 'low',
      citationId: 'albulescu2022',
    });
  }

  const severityOrder: Record<BurnoutDriver['severity'], number> = {
    high: 0,
    medium: 1,
    low: 2,
  };
  drivers.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  // Upcoming events strictly after now
  const upcomingParsed = parsedEvents.filter((item) => item.startMs > nowMs);
  const upcomingEvents = upcomingParsed.slice(0, 8).map((item) => item.event);
  const nextTask = buildNextTaskRecommendation(
    upcomingParsed,
    nowMs,
    backToBackCountToday,
    score
  );

  // 7-day dailySeries (past 6 days + today)
  const dailySeries: DailyLoadPoint[] = [];
  for (let daysAgo = 6; daysAgo >= 0; daysAgo -= 1) {
    const dayDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - daysAgo,
      12,
      0,
      0,
      0
    );
    const dateKey = toLocalDateKey(dayDate);
    const dayLabel = SHORT_WEEKDAYS[dayDate.getDay()];
    const dayEvents = getDayEvents(parsedEvents, dayDate);
    const scheduledHours = computeDayScheduledHours(dayEvents, dayDate);
    const dayBackToBack = computeBackToBackCount(dayEvents);
    const dayLateNight = dayEvents.filter((item) =>
      isLateNightEvent(item.start, item.end)
    ).length;
    const highStakesCount = dayEvents.filter(
      (item) => item.event.category === 'exam' || item.event.category === 'deadline'
    ).length;

    const dayBreathingCount = params.breathingSessions.filter(
      (s) => toLocalDateKey(new Date(s.timestamp)) === dateKey
    ).length;
    const dayNotesCount = params.gratitudeNotes.filter(
      (n) => toLocalDateKey(new Date(n.timestamp)) === dateKey
    ).length;
    const recoveryCount = dayBreathingCount + dayNotesCount;

    const dayRaw =
      (dayEvents.length === 0 ? 10 : 14) +
      computeDailyHoursContribution(scheduledHours) +
      Math.min(24, dayBackToBack * 9) +
      Math.min(18, dayLateNight * 10) +
      Math.min(24, highStakesCount * 11) -
      Math.min(18, recoveryCount * 6) +
      (daysAgo === 0 ? calibrationDelta : 0);

    const burnoutScore = Math.max(0, Math.min(100, Math.round(dayRaw)));

    dailySeries.push({
      dateKey,
      dayLabel,
      scheduledHours,
      highStakesCount,
      recoveryCount,
      burnoutScore,
    });
  }

  return {
    score,
    zone,
    headline,
    drivers,
    nextTask,
    upcomingEvents,
    dailySeries,
    totalScheduledHoursToday,
    backToBackCountToday,
    lateNightBlocksThisWeek,
    recoveryMinutesThisWeek,
    calibration: params.calibration,
  };
}
