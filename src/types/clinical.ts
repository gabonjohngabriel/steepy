export type ClinicalLanguage = 'en' | 'taglish';

export type HealthTrackerId =
  | 'bp'
  | 'glucose'
  | 'weight'
  | 'medications'
  | 'sleep'
  | 'cycle';

export type CyclePhase =
  | 'menstrual'
  | 'follicular'
  | 'ovulation'
  | 'luteal'
  | 'tracking';

export interface CycleCheckIn {
  id: string;
  /** Local calendar day key in YYYY-MM-DD format */
  dateKey: string;
  /** ISO timestamp */
  timestamp: string;
  phase: CyclePhase;
  energyLevel: 'low' | 'steady' | 'high';
  symptomNote?: string;
}

export interface CareAlertState {
  id: string;
  severity: 'urgent' | 'attention';
  metric: 'bp_high' | 'bp_low' | 'glucose_low' | 'glucose_high';
  readingLabel: string;
  title: string;
  calmSummary: string;
  nextSteps: string[];
  citationPmid: string;
  triggeredAt: string;
}

export interface DailyHealthPulse {
  dateKey: string;
  amBpLogged: boolean;
  pmBpLogged: boolean;
  medsTakenToday: number;
  medsScheduledToday: number;
  medsDueNowCount: number;
  readinessDays: number;
  hasLoggedToday: boolean;
  gentleNudge: string;
  activeUrgentFlag: boolean;
}

export type BpBand = 'normal' | 'elevated' | 'stage1' | 'stage2' | 'crisis';

export type GlucoseBand = 'low' | 'normal' | 'prediabetes' | 'diabetes_range';

export interface ClinicalVitalLog {
  id: string;
  /** ISO timestamp */
  timestamp: string;
  /** Local calendar day key in YYYY-MM-DD format */
  dateKey: string;
  slot: 'am' | 'pm';
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  glucoseMgDl?: number;
  glucoseContext?: 'fasting' | 'post_meal' | 'random';
  weightKg?: number;
  heightCm?: number;
  source: 'manual' | 'ocr' | 'demo';
  note?: string;
}

export interface MedicationLog {
  id: string;
  /** Local calendar day key in YYYY-MM-DD format */
  dateKey: string;
  name: string;
  dose?: string;
  /** Scheduled time in HH:MM format */
  scheduledTime: string;
  taken: boolean;
  /** ISO timestamp when marked taken */
  takenAt?: string;
  /** Optional guidance whether to take this medication with food */
  withFood?: boolean;
  /** Optional adult medication safety reminder note */
  safetyNote?: string;
}

export interface ClinicalAttentionFlag {
  id: string;
  severity: 'info' | 'attention' | 'urgent';
  title: string;
  detail: string;
  citationPmid?: string;
}

export interface ClinicalBpMean {
  systolic: number;
  diastolic: number;
  pulse?: number;
  count: number;
  band: BpBand;
}

export interface ClinicalGlucoseMean {
  meanMgDl: number;
  count: number;
  band: GlucoseBand;
}

export interface ClinicalReportSummary {
  language: ClinicalLanguage;
  generatedAt: string;
  periodStartKey: string;
  periodEndKey: string;
  disclaimer: string;
  totalVitalsCount: number;

  // Blood pressure (7-day AM vs PM + control %)
  bpAmMean: ClinicalBpMean | null;
  bpPmMean: ClinicalBpMean | null;
  bpOverallMean: ClinicalBpMean | null;
  bpControlPercent: number | null;

  // Glucose (7-day by context)
  glucoseFastingMean: ClinicalGlucoseMean | null;
  glucosePostMealMean: ClinicalGlucoseMean | null;
  glucoseRandomMean: ClinicalGlucoseMean | null;

  // Anthropometrics
  latestWeightKg: number | null;
  latestHeightCm: number | null;
  bmi: number | null;

  // Medication adherence (7-day)
  medAdherencePercent: number | null;
  medsTakenCount: number;
  medsScheduledCount: number;

  // Sleep & circadian metrics (7-day)
  sleepMeanHours: number | null;
  sleepCurfewAdherencePercent: number | null;
  sleepDaysLogged: number;

  // Burnout & stress metrics (7-day)
  burnoutScore: number;
  burnoutZone: string;
  burnoutDrivers: string[];

  // Recovery & study engagement (7-day)
  breathworkSessionsCount: number;
  breathworkTotalMinutes: number;
  quizAttemptsCount: number;
  quizAccuracyPercent: number | null;

  // Non-diagnostic clinical attention flags
  flags: ClinicalAttentionFlag[];
}

export type WearableProviderId = 'garmin' | 'apple_health' | 'health_connect';

export interface WearableDailyReading {
  /** Local calendar day key in YYYY-MM-DD format */
  dateKey: string;
  provider: WearableProviderId;
  steps: number;
  stepGoal: number;
  sleepHours: number;
  deepSleepHours: number;
  restingHr: number;
  /** ISO timestamp when simulated sync ran */
  syncedAt: string;
  simulated: true;
}

export interface WearableSummary {
  provider: WearableProviderId;
  today: WearableDailyReading | null;
  avgSteps7d: number;
  avgSleepHours7d: number;
  avgRestingHr7d: number;
  daysCount: number;
  lastSyncedAt: string | null;
}

export type RecoveryDifficultyTag =
  | 'fatigue'
  | 'sleep'
  | 'brain_fog'
  | 'mobility'
  | 'stress'
  | 'pain';

export type RecoveryComfortLevel =
  | 'rested'
  | 'steady'
  | 'low_energy'
  | 'sore';

export interface RecoveryMilestoneItem {
  id: string;
  label: string;
  done: boolean;
  isCustom?: boolean;
}

export interface RecoveryCheckIn {
  /** Local calendar day key in YYYY-MM-DD format */
  dateKey: string;
  /** ISO timestamp */
  updatedAt: string;
  comfortLevel: RecoveryComfortLevel;
  milestones: RecoveryMilestoneItem[];
  difficultyNote: string;
  difficultyTags: RecoveryDifficultyTag[];
}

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
