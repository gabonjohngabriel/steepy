import type { DrinkBaseId, VisitorId } from '@/shared/types';

export type { DrinkBaseId };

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

export interface CarryingCupState {
  guestId: string;
  guestName: string;
  visitorId: VisitorId;
  recipeId: string;
  recipeName: string;
  brewResult: BrewResult;
  beansAwarded: number;
  rewardTier: 'full' | 'late' | 'relax';
}
