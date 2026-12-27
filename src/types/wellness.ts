import type { DailySleepHoursBucket, StudyQaCard } from './quiz';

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

export type DrinkBaseId =
  | 'chamomile'
  | 'matcha'
  | 'hibiscus'
  | 'ginger'
  | 'lavender'
  | 'espresso'
  | 'hojicha'
  | 'cocoa'
  | 'peppermint'
  | 'turmeric';

export type DrinkModifierId =
  | 'oat_milk'
  | 'honey'
  | 'ice'
  | 'mint'
  | 'cinnamon'
  | 'lavender_buds'
  | 'ginger_slice'
  | 'whipped_cream';

export interface DrinkRecipe {
  id: string;
  name: string;
  description: string;
  base: DrinkBaseId;
  /** Normalized [min, max] fill target in 0..1 for the tactile pour-and-steep meter */
  sweetSpotRange: [number, number];
  modifiers: DrinkModifierId[];
  accentColor: string;
  cupLiquidHex: string;
  unlockLevel: 1 | 2 | 3 | 4 | 5;
  emoji: string;
}

export type VisitorId =
  | 'hedgehog'
  | 'fox'
  | 'rabbit'
  | 'bear'
  | 'capybara'
  | 'calico_cat'
  | 'shiba'
  | 'tarsier';

export type ShiftMode = 'idle' | 'review' | 'relax';

export type CustomerPhase =
  | 'walking_in'
  | 'seated_unordered'
  | 'seated_ordered'
  | 'leaving_happy'
  | 'leaving_timeout';

export type PatienceTier = 'regular' | 'patient';

export interface VisitorProfileInfo {
  id: VisitorId;
  name: string;
  species: string;
  modelFile: string;
  accentHex: string;
  patienceTier: PatienceTier;
  bio: string;
  favoriteBase: DrinkBaseId;
  stories: readonly string[];
  delightQuotes: readonly string[];
}

export type BrewQuality = 'cozy_perfect' | 'warm_good' | 'gentle_try';

export interface VisitorOrder {
  id: string;
  visitorId: VisitorId;
  visitorName: string;
  recipeId: string;
  storyLine: string;
  /** 0..2 for the three outdoor cafe tables, or -1 for the porch brew counter */
  tableIndex: 0 | 1 | 2 | -1;
  status: 'waiting' | 'served';
  servedQuality?: BrewQuality;
}

export interface ActiveGuestOrder {
  id: string;
  visitorId: VisitorId;
  visitorName: string;
  recipeId: string;
  storyLine: string;
  /** Table index for the café tables (0..2 default, expandable with café plot) */
  tableIndex: number;
  phase: CustomerPhase;
  /** Seconds spent in the current walk/sip phase */
  phaseElapsedSec: number;
  patienceTier: PatienceTier;
  /** Seated wait time in seconds (advances only in review mode) */
  elapsedSec: number;
  /** Max patience before polite walk-out (120s regular, 180s patient) */
  maxSec: number;
  /** Cutoff for 100% Beans reward (90s regular, 120s patient) */
  fullRewardSec: number;
  beansAwarded: number;
  servedQuality?: BrewQuality;
  linkedTaskEventId?: string;
  spawnedAtMs?: number;
}

export interface ShiftSummary {
  mode: Exclude<ShiftMode, 'idle'>;
  dayNumber: number;
  cupsServed: number;
  fullBeanCups: number;
  lateBeanCups: number;
  walkOuts: number;
  beansEarned: number;
  notesRead: number;
  breathsTaken: number;
  starsEarned: 1 | 2 | 3;
  durationSec: number;
}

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

export interface BrewResult {
  quality: BrewQuality;
  beansEarned: number;
  starDelta: number;
  heartDelta: number;
  feedbackLine: string;
  baseMatched: boolean;
  steepInSweetSpot: boolean;
  modifiersMatched: boolean;
}

export type ShiftPhase = 'morning' | 'afternoon' | 'twilight';

export interface ShiftState {
  dayNumber: number;
  shiftNumber: number;
  phase: ShiftPhase;
  orders: VisitorOrder[];
  servedCount: number;
  beansEarnedThisShift: number;
  isComplete: boolean;
}

export type LegacyAnchorSlotId =
  | 'porch_hook_left'
  | 'porch_hook_right'
  | 'counter_corner'
  | 'table_center'
  | 'garden_arch'
  | 'garden_edge_left'
  | 'garden_edge_right'
  | 'path_lantern_left'
  | 'path_lantern_right'
  | 'cottage_sign'
  | 'patio_rug'
  | 'reading_nook';

export type AnchorSlotId = LegacyAnchorSlotId | (string & {});

export type DecorCategory = 'hanging' | 'tabletop' | 'ground' | 'arch';

export interface AnchorSlot {
  id: AnchorSlotId;
  label: string;
  category: DecorCategory;
  /** Physically grounded world [x, y, z] mount coordinates */
  position: [number, number, number];
  rotationY: number;
}

export interface GridCoord {
  col: number;
  row: number;
}

export type GridRotation = 0 | 1 | 2 | 3;
export type BuildRotationMode = 'snap45' | 'free';

export interface PlacedGridDecor {
  id: string;
  decorId: DecorItemId;
  col: number;
  row: number;
  rotation: GridRotation;
  /** Optional explicit angle in degrees [0, 360). Legacy saves omit this and fall back to rotation * 90. */
  rotationDeg?: number;
}

export type DecorItemId =
  | 'parol'
  | 'teapot'
  | 'poinsettia'
  | 'lantern_post'
  | 'herb_rack'
  | 'wind_chime'
  | 'flower_box'
  | 'rug'
  | 'book_stack'
  | 'tea_sign'
  | 'fairy_arch'
  | 'cat_plush'
  | 'string_lights'
  | 'hanging_fern'
  | 'sky_lantern'
  | 'wisteria_garland'
  | 'matcha_set'
  | 'candle_trio'
  | 'koi_fountain'
  | 'cafe_bench'
  | 'bonsai_pine'
  | 'moon_pergola';

export interface DecorItem {
  id: DecorItemId;
  name: string;
  description: string;
  modelFile: string;
  cost: number;
  category: DecorCategory;
  allowedSlots: readonly AnchorSlotId[];
  seasonal?: 'night';
  emoji: string;
}

export interface PlayerProfile {
  name: string;
}

export type LightingMode = 'daylight' | 'night';
export type DayCycleMode = 'auto' | 'realtime';
export type DayCyclePhase =
  | 'dawn'
  | 'morning'
  | 'afternoon'
  | 'sunset'
  | 'twilight'
  | 'night';
export type CameraFocusMode = 'roam' | 'brew' | 'build' | 'breathe' | 'tower';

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
