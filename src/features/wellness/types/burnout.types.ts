export type CalendarEventCategory =
  | 'exam'
  | 'deadline'
  | 'class'
  | 'study'
  | 'meeting'
  | 'personal';

export type CalendarEventSource = 'google' | 'ics' | 'demo';

export interface CalendarEvent {
  id: string;
  title: string;
  startIso: string;
  endIso: string;
  category: CalendarEventCategory;
  source: CalendarEventSource;
}

export type CalendarSource = 'none' | 'google' | 'ics' | 'demo';

export type BurnoutZone = 'Steady' | 'Warming' | 'Strained' | 'Overload';

export type PulseCalibration = 'lighter' | 'spot_on' | 'heavier';

export interface BurnoutDriver {
  id: string;
  label: string;
  detail: string;
  severity: 'low' | 'medium' | 'high';
  citationId: string;
}

export interface PreTaskRecommendation {
  event: CalendarEvent;
  minutesUntil: number;
  urgency: 'calm' | 'prep' | 'high';
  ritualTitle: string;
  ritualSummary: string;
  actionTarget: 'breathe' | 'brew' | 'jar';
  citationId: string;
}

export interface ResearchCitation {
  id: string;
  shortAuthorYear: string;
  title: string;
  year: number;
  doiUrl: string;
  openAlexUrl: string;
  takeaway: string;
}

export interface DailyLoadPoint {
  dateKey: string;
  dayLabel: string;
  scheduledHours: number;
  highStakesCount: number;
  recoveryCount: number;
  burnoutScore: number;
}

export interface BurnoutSnapshot {
  /** Burnout risk score from 0 to 100 */
  score: number;
  zone: BurnoutZone;
  headline: string;
  drivers: BurnoutDriver[];
  nextTask: PreTaskRecommendation | null;
  upcomingEvents: CalendarEvent[];
  dailySeries: DailyLoadPoint[];
  totalScheduledHoursToday: number;
  backToBackCountToday: number;
  lateNightBlocksThisWeek: number;
  recoveryMinutesThisWeek: number;
  calibration: PulseCalibration | null;
}
