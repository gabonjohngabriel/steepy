import type { DailySleepHoursBucket, StudyQaCard } from './quiz';
import type {
  CameraFocusMode,
  DayCycleMode,
  DayCyclePhase,
  DrinkBaseId,
  LightingMode,
  PlayerProfile,
  VisitorId,
} from '@/shared/types';

export type {
  CameraFocusMode,
  DayCycleMode,
  DayCyclePhase,
  DrinkBaseId,
  LightingMode,
  PlayerProfile,
  VisitorId,
};

export type MoodWeather = 'sunny' | 'breezy' | 'cloudy' | 'rainy' | 'stormy';

export type CareHabitId =
  | 'hydrated'
  | 'ate_meal'
  | 'moved'
  | 'screen_break'
  | 'outside';

export type CheckInSlot = 'am' | 'pm';

export interface DailyCheckIn {
  id: string;
  /** Local calendar day key in YYYY-MM-DD format */
  dateKey: string;
  slot: CheckInSlot;
  /** ISO timestamp */
  timestamp: string;
  mood: MoodWeather;
  stress: 1 | 2 | 3 | 4 | 5;
  energy: 1 | 2 | 3 | 4 | 5;
  sleepHours: number;
  sleepQuality: 1 | 2 | 3 | 4 | 5;
  habits: CareHabitId[];
  note?: string;
}

export interface GratitudeNote {
  id: string;
  timestamp: string;
  kind: 'gratitude' | 'worry';
  text: string;
}

export interface BreathingSession {
  id: string;
  timestamp: string;
  cyclesCompleted: number;
  durationSec: number;
}

export type {
  DrinkModifierId,
  DrinkRecipe,
  ShiftMode,
  CustomerPhase,
  PatienceTier,
  VisitorProfileInfo,
  BrewQuality,
  VisitorOrder,
  ActiveGuestOrder,
  ShiftSummary,
} from '@/features/cafe';

export type StudyNoteCategory = 'study' | 'calm' | 'sleep';

export interface StudyNote {
  id: string;
  title: string;
  content: string;
  category: StudyNoteCategory;
  tags: string[];
  qaCards?: StudyQaCard[];
  createdAt: string;
  updatedAt: string;
  readCount: number;
}

export interface SleepSettings {
  bedtimeHour: number;
  bedtimeMinute: number;
  wakeHour: number;
  wakeMinute: number;
  curfewEnabled: boolean;
  judgeOverride: boolean;
}

export type SleepQuality = 'rested' | 'okay' | 'tired';

export interface SleepCheckIn {
  /** Local calendar day key in YYYY-MM-DD format */
  dateKey: string;
  quality: SleepQuality;
  hoursBucket?: DailySleepHoursBucket;
  /** ISO timestamp */
  at: string;
}

export type WellnessMilestoneId =
  | 'first_shift'
  | 'calm_breather'
  | 'note_reader'
  | 'bedtime_keeper'
  | 'morning_check'
  | 'relax_ritual'
  | 'decor_cozy'
  | 'steady_barista'
  | 'innkeeper_first_floor'
  | 'room_service_scholar'
  | 'sanctuary_architect'
  | 'five_star_inn';

export interface MilestoneProgress {
  id: WellnessMilestoneId;
  category: 'wellness' | 'hotel';
  title: string;
  description: string;
  current: number;
  target: number;
  rewardBeans: number;
  completed: boolean;
  claimed: boolean;
}

export type {
  BrewResult,
  ShiftPhase,
  ShiftState,
} from '@/features/cafe';
export type {
  LegacyAnchorSlotId,
  AnchorSlotId,
  DecorCategory,
  AnchorSlot,
  GridCoord,
  GridRotation,
  BuildRotationMode,
  PlacedGridDecor,
  DecorItemId,
  DecorItem,
} from '@/features/decor';

export const MOOD_WEATHER_META: Record<
  MoodWeather,
  { label: string; emoji: string; accentHex: string; softBgHex: string; score: number }
> = {
  sunny: {
    label: 'Sunny',
    emoji: '☀️',
    accentHex: '#D99429',
    softBgHex: '#FEF5DC',
    score: 95,
  },
  breezy: {
    label: 'Breezy',
    emoji: '🌤️',
    accentHex: '#5E8E6A',
    softBgHex: '#EAF5EC',
    score: 80,
  },
  cloudy: {
    label: 'Cloudy',
    emoji: '☁️',
    accentHex: '#7A838E',
    softBgHex: '#F0F2F5',
    score: 60,
  },
  rainy: {
    label: 'Rainy',
    emoji: '🌧️',
    accentHex: '#5A7CA3',
    softBgHex: '#EBF2FA',
    score: 38,
  },
  stormy: {
    label: 'Stormy',
    emoji: '⛈️',
    accentHex: '#8E586B',
    softBgHex: '#F9ECF0',
    score: 18,
  },
};

export const CARE_HABIT_META: Record<
  CareHabitId,
  { label: string; emoji: string }
> = {
  hydrated: { label: 'Hydrated', emoji: '💧' },
  ate_meal: { label: 'Ate a meal', emoji: '🥣' },
  moved: { label: 'Moved body', emoji: '🚶' },
  screen_break: { label: 'Screen break', emoji: '🌿' },
  outside: { label: 'Went outside', emoji: '🌤️' },
};
